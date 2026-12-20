import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MAX_FETCH_BYTES = 1_500_000;
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 8_000;
const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

interface WebFsBlock {
  type: 'heading' | 'subheading' | 'paragraph' | 'code' | 'list';
  text: string;
}

interface WebFsLink {
  text: string;
  href: string;
}

interface YouTubeSearchItem {
  videoId: string;
  title: string;
  author: string;
  duration: string;
  views: string;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((octet) => Number.parseInt(octet, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();
  if (net.isIPv4(normalized)) {
    return isPrivateOrReservedIpv4(normalized);
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIpv4(mapped);
    }
    if (
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb') ||
      normalized.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Malformed URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are permitted');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in URL are not permitted');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Blocked internal or local hostname');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Blocked private or reserved IP address');
    }
    return parsed;
  }

  let records: { address: string }[];
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error('Host could not be resolved');
  }

  if (records.length === 0) {
    throw new Error('Host resolved to no addresses');
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Host resolves to a restricted network address');
    }
  }

  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '));
}

function sanitizePublicHref(rawHref: string, baseUrl: URL): string | null {
  try {
    const resolved = new URL(rawHref, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

function extractStructuredWebFs(html: string, finalUrl: URL) {
  const withoutScripts = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '');

  const titleMatch = withoutScripts.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : finalUrl.hostname;

  const descMatch =
    withoutScripts.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ??
    withoutScripts.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  const description = descMatch ? decodeHtmlEntities(descMatch[1]) : '';

  const blocks: WebFsBlock[] = [];
  const blockRegex = /<(h1|h2|h3|h4|p|pre|li)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(withoutScripts)) !== null && blocks.length < 90) {
    const tag = match[1].toLowerCase();
    const rawContent = match[2];
    const text = tag === 'pre' ? decodeHtmlEntities(rawContent.replace(/<[^>]+>/g, '')) : stripTags(rawContent);
    if (!text || text.length < 2) continue;
    if (tag === 'h1' || tag === 'h2') {
      blocks.push({ type: 'heading', text: text.slice(0, 260) });
    } else if (tag === 'h3' || tag === 'h4') {
      blocks.push({ type: 'subheading', text: text.slice(0, 240) });
    } else if (tag === 'pre') {
      blocks.push({ type: 'code', text: text.slice(0, 900) });
    } else if (tag === 'li') {
      blocks.push({ type: 'list', text: text.slice(0, 320) });
    } else {
      blocks.push({ type: 'paragraph', text: text.slice(0, 900) });
    }
  }

  if (blocks.length === 0) {
    const fallbackText = stripTags(withoutScripts).slice(0, 2000);
    if (fallbackText) {
      blocks.push({ type: 'paragraph', text: fallbackText });
    }
  }

  const links: WebFsLink[] = [];
  const seenHrefs = new Set<string>();
  const linkRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  while ((match = linkRegex.exec(withoutScripts)) !== null && links.length < 60) {
    const href = sanitizePublicHref(match[1], finalUrl);
    const text = stripTags(match[2]).slice(0, 120);
    if (!href || !text || seenHrefs.has(href)) continue;
    seenHrefs.add(href);
    links.push({ text, href });
  }

  return { title, description, blocks, links };
}

async function safeFetchWithRedirects(initialUrl: string): Promise<{
  response: globalThis.Response;
  finalUrl: URL;
}> {
  let currentUrl = await assertSafePublicUrl(initialUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Crummium/1.0 (Plan9; 9legacy; Chromium-Bridge; +webfs)',
          Accept: 'text/html,text/plain,application/xhtml+xml;q=0.9,*/*;q=0.5',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return { response, finalUrl: currentUrl };
        }
        const nextUrl = new URL(location, currentUrl).toString();
        currentUrl = await assertSafePublicUrl(nextUrl);
        continue;
      }

      return { response, finalUrl: currentUrl };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Too many redirects');
}

async function readTextBounded(response: globalThis.Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    return '';
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        chunks.push(value.subarray(0, Math.max(0, value.byteLength - (total - maxBytes))));
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
  }
  const combined = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(combined);
}

function parseYouTubeSearchHtml(html: string): YouTubeSearchItem[] {
  const marker = 'var ytInitialData = ';
  const startIdx = html.indexOf(marker);
  if (startIdx === -1) return [];
  const jsonStart = startIdx + marker.length;
  const endIdx = html.indexOf(';</script>', jsonStart);
  if (endIdx === -1) return [];

  try {
    const rawJson = html.slice(jsonStart, endIdx);
    const data = JSON.parse(rawJson) as Record<string, unknown>;
    const results: YouTubeSearchItem[] = [];
    const seen = new Set<string>();

    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object' || results.length >= 12) return;
      if (Array.isArray(node)) {
        for (const item of node) walk(item);
        return;
      }
      const rec = node as Record<string, unknown>;
      if (rec.videoRenderer && typeof rec.videoRenderer === 'object') {
        const vr = rec.videoRenderer as Record<string, unknown>;
        const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
        if (YOUTUBE_ID_RE.test(videoId) && !seen.has(videoId)) {
          const titleObj = vr.title as { runs?: { text?: string }[] } | undefined;
          const title = titleObj?.runs?.map((r) => r.text ?? '').join('') ?? '';
          const ownerObj = vr.ownerText as { runs?: { text?: string }[] } | undefined;
          const author = ownerObj?.runs?.map((r) => r.text ?? '').join('') ?? 'YouTube';
          const lengthObj = vr.lengthText as { simpleText?: string } | undefined;
          const duration = lengthObj?.simpleText ?? '';
          const viewsObj = vr.shortViewCountText as { simpleText?: string } | undefined;
          const views = viewsObj?.simpleText ?? '';

          if (title) {
            seen.add(videoId);
            results.push({
              videoId,
              title: title.slice(0, 140),
              author: author.slice(0, 80),
              duration: duration.slice(0, 20),
              views: views.slice(0, 40),
            });
          }
        }
      }
      for (const value of Object.values(rec)) {
        walk(value);
      }
    };

    walk(data);
    return results;
  } catch {
    return [];
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Plan 9 /mnt/web WebFS structured reader proxy
  app.get('/api/webfs/fetch', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: 'Provide a valid http or https URL.' });
      return;
    }

    const startedAt = Date.now();
    try {
      const { response, finalUrl } = await safeFetchWithRedirects(rawUrl);
      const contentType = response.headers.get('content-type') ?? 'text/plain';
      const bodyText = await readTextBounded(response, MAX_FETCH_BYTES);
      const elapsedMs = Date.now() - startedAt;

      const safeHeaders: Record<string, string> = {};
      for (const key of ['content-type', 'content-length', 'server', 'cache-control', 'last-modified', 'x-frame-options']) {
        const val = response.headers.get(key);
        if (val) safeHeaders[key] = val.slice(0, 200);
      }

      if (contentType.includes('text/plain') || contentType.includes('application/json')) {
        res.json({
          url: finalUrl.toString(),
          status: response.status,
          statusText: response.statusText,
          contentType,
          elapsedMs,
          headers: safeHeaders,
          title: finalUrl.pathname === '/' ? finalUrl.hostname : finalUrl.pathname,
          description: '',
          blocks: [{ type: 'code', text: bodyText.slice(0, 12000) }],
          links: [],
        });
        return;
      }

      const parsed = extractStructuredWebFs(bodyText, finalUrl);
      res.json({
        url: finalUrl.toString(),
        status: response.status,
        statusText: response.statusText,
        contentType,
        elapsedMs,
        headers: safeHeaders,
        ...parsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch remote document';
      res.status(502).json({ error: message });
    }
  });

  // Validated YouTube oEmbed metadata lookup (strict 11-char videoId)
  app.get('/api/youtube/meta', async (req: Request, res: Response) => {
    const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    if (!YOUTUBE_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid YouTube video ID.' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const target = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`;
      const response = await fetch(target, { signal: controller.signal });
      if (!response.ok) {
        res.status(404).json({ error: 'Video metadata unavailable.' });
        return;
      }
      const data = (await response.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
      res.json({
        videoId: id,
        title: typeof data.title === 'string' ? data.title.slice(0, 180) : `YouTube Video (${id})`,
        author: typeof data.author_name === 'string' ? data.author_name.slice(0, 100) : 'YouTube',
      });
    } catch {
      res.json({
        videoId: id,
        title: `YouTube Video (${id})`,
        author: 'YouTube',
      });
    } finally {
      clearTimeout(timer);
    }
  });

  // Live YouTube search endpoint (gracefully returns [] if upstream blocks)
  app.get('/api/youtube/search', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    if (!q) {
      res.json({ query: '', items: [] });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
      const response = await fetch(searchUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      if (!response.ok) {
        res.json({ query: q, items: [] });
        return;
      }
      const html = await readTextBounded(response, 1_200_000);
      const items = parseYouTubeSearchHtml(html);
      res.json({ query: q, items });
    } catch {
      res.json({ query: q, items: [] });
    } finally {
      clearTimeout(timer);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Crummium 9legacy server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
