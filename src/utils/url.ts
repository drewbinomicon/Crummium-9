const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_RE.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('youtube:')) {
    const rest = trimmed.slice('youtube:'.length).trim();
    if (YOUTUBE_ID_RE.test(rest)) return rest;
  }

  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');

    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0] ?? '';
      return YOUTUBE_ID_RE.test(candidate) ? candidate : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = url.searchParams.get('v');
      if (v && YOUTUBE_ID_RE.test(v)) return v;

      const segments = url.pathname.split('/').filter(Boolean);
      if (segments.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(segments[0])) {
        const candidate = segments[1];
        if (YOUTUBE_ID_RE.test(candidate)) return candidate;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function isYouTubeDestination(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  if (trimmed === 'about:youtube' || trimmed.startsWith('youtube:')) return true;
  if (extractYouTubeVideoId(trimmed)) return true;
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be';
  } catch {
    return false;
  }
}

export function normalizeOmniboxInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'about:9legacy';

  if (
    trimmed === 'about:9legacy' ||
    trimmed === 'about:youtube' ||
    trimmed === 'about:9legacy-src' ||
    trimmed.startsWith('youtube:')
  ) {
    return trimmed;
  }

  const ytId = extractYouTubeVideoId(trimmed);
  if (ytId) {
    return `youtube:${ytId}`;
  }

  if (trimmed.toLowerCase() === 'youtube' || trimmed.toLowerCase() === 'youtube.com' || trimmed.toLowerCase() === 'https://www.youtube.com') {
    return 'about:youtube';
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  // Domain-like input (e.g., 9legacy.org, doc.cat-v.org/plan_9)
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }

  // Treat plain text as a Wikipedia / Web search or YouTube search if prefixed with "yt "
  if (trimmed.toLowerCase().startsWith('yt ')) {
    return `about:youtube?q=${encodeURIComponent(trimmed.slice(3).trim())}`;
  }

  return `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(trimmed)}`;
}

export function getSafeExternalHref(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getTabTitleForUrl(url: string): string {
  if (url === 'about:9legacy') return '9legacy Start';
  if (url === 'about:9legacy-src') return '9legacy C Source';
  if (url === 'about:youtube' || url.startsWith('about:youtube?')) return 'YouTube · Crummium';
  if (url.startsWith('youtube:')) return `YouTube · ${url.slice(8)}`;
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return url.slice(0, 28);
  }
}

export function formatTimeStamp(date = new Date()): string {
  return date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
