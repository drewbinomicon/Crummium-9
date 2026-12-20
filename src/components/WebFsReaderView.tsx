import { useEffect, useState } from 'react';
import { AlertCircle, ExternalLink, FileText, Globe, RefreshCw } from 'lucide-react';
import type { RenderEngineMode, WebFsDocument } from '../types/browser';
import { getSafeExternalHref } from '../utils/url';

interface WebFsReaderViewProps {
  url: string;
  renderMode: RenderEngineMode;
  reloadNonce: number;
  onChangeMode: (mode: RenderEngineMode) => void;
  onNavigate: (url: string, newTab?: boolean) => void;
  onWebFsLoaded: (doc: WebFsDocument) => void;
}

export function WebFsReaderView({
  url,
  renderMode,
  reloadNonce,
  onChangeMode,
  onNavigate,
  onWebFsLoaded,
}: WebFsReaderViewProps) {
  const [doc, setDoc] = useState<WebFsDocument | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const safeHref = getSafeExternalHref(url);

  useEffect(() => {
    if (renderMode !== 'webfs' || !safeHref) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/webfs/fetch?url=${encodeURIComponent(safeHref)}`)
      .then(async (res) => {
        const payload = (await res.json()) as WebFsDocument & { error?: string };
        if (!res.ok) {
          throw new Error(payload.error || `HTTP ${res.status}`);
        }
        return payload;
      })
      .then((data) => {
        if (cancelled) return;
        setDoc(data);
        onWebFsLoaded(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to read page via /mnt/web');
        setDoc(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeHref, renderMode, reloadNonce]);

  if (!safeHref) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div
          className="max-w-md space-y-2 border p-5"
          style={{
            borderColor: 'var(--p9-rule)',
            backgroundColor: 'var(--p9-surface)',
          }}
        >
          <p className="text-sm font-semibold">Unsupported URL scheme</p>
          <p className="text-xs" style={{ color: 'var(--p9-ink-muted)' }}>
            Crummium only loads http, https, youtube, and built-in about destinations.
          </p>
        </div>
      </div>
    );
  }

  if (renderMode === 'chromium') {
    return (
      <div className="flex h-full flex-col">
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-1.5 text-xs"
          style={{
            borderColor: 'var(--p9-rule)',
            backgroundColor: 'var(--p9-surface)',
            color: 'var(--p9-ink-muted)',
          }}
        >
          <span className="truncate font-mono">
            Chromium Viewport · If a site blocks framing, switch to /mnt/web Reader.
          </span>
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onChangeMode('webfs')}
              className="inline-flex items-center gap-1 font-semibold whitespace-nowrap hover:underline"
              style={{ color: 'var(--p9-accent)' }}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Switch to /mnt/web Reader</span>
            </button>
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 whitespace-nowrap hover:underline"
              style={{ color: 'var(--p9-ink)' }}
            >
              <span>Open Directly</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <iframe
          key={`${safeHref}-${reloadNonce}`}
          src={safeHref}
          title={safeHref}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          referrerPolicy="no-referrer"
          className="min-h-0 w-full flex-1 border-0 bg-white"
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-1.5 text-xs"
        style={{
          borderColor: 'var(--p9-rule)',
          backgroundColor: 'var(--p9-surface)',
          color: 'var(--p9-ink-muted)',
        }}
      >
        <span className="truncate font-mono">
          /mnt/web/0/body · Plan 9 WebFS Structured Reader
        </span>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => onChangeMode('chromium')}
            className="inline-flex items-center gap-1 font-semibold whitespace-nowrap hover:underline"
            style={{ color: 'var(--p9-accent)' }}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Switch to Chromium Frame</span>
          </button>
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap hover:underline"
            style={{ color: 'var(--p9-ink)' }}
          >
            <span>Open Directly</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 lg:px-10">
        <div className="mx-auto max-w-4xl">
          {loading && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 font-mono text-xs" style={{ color: 'var(--p9-ink-muted)' }}>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>Reading {safeHref} via /mnt/web...</span>
              </div>
              <div className="space-y-2">
                <div className="h-7 w-2/3 animate-pulse" style={{ backgroundColor: 'var(--p9-surface)' }} />
                <div className="h-4 w-full animate-pulse" style={{ backgroundColor: 'var(--p9-surface)' }} />
                <div className="h-4 w-5/6 animate-pulse" style={{ backgroundColor: 'var(--p9-surface)' }} />
              </div>
            </div>
          )}

          {!loading && error && (
            <div
              className="space-y-3 border p-5"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-surface)',
              }}
            >
              <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--p9-danger)' }}>
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>WebFS could not fetch this address</span>
              </div>
              <p className="font-mono text-xs" style={{ color: 'var(--p9-ink-muted)' }}>
                {error}
              </p>
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onChangeMode('chromium')}
                  className="px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--p9-accent)',
                    color: 'var(--p9-accent-fg)',
                  }}
                >
                  Try Chromium Direct Frame
                </button>
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium hover:underline"
                  style={{ color: 'var(--p9-accent)' }}
                >
                  Open in Host Browser
                </a>
              </div>
            </div>
          )}

          {!loading && !error && doc && (
            <article className="space-y-6">
              <header
                className="space-y-2 border-b pb-4"
                style={{ borderColor: 'var(--p9-rule)' }}
              >
                <h1 className="text-2xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
                  {doc.title}
                </h1>
                {doc.description && (
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--p9-ink-muted)' }}>
                    {doc.description}
                  </p>
                )}
                <div
                  className="flex flex-wrap items-center gap-2 font-mono text-xs p9-tabular"
                  style={{ color: 'var(--p9-ink-muted)' }}
                >
                  <span>HTTP {doc.status}</span>
                  <span aria-hidden="true">·</span>
                  <span>{doc.elapsedMs} ms</span>
                  <span aria-hidden="true">·</span>
                  <span>{doc.contentType.split(';')[0]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{doc.url}</span>
                </div>
              </header>

              <div className="space-y-4">
                {doc.blocks.map((block, index) => {
                  if (block.type === 'heading') {
                    return (
                      <h2 key={index} className="pt-2 text-lg font-bold tracking-tight">
                        {block.text}
                      </h2>
                    );
                  }
                  if (block.type === 'subheading') {
                    return (
                      <h3 key={index} className="pt-1 text-base font-semibold">
                        {block.text}
                      </h3>
                    );
                  }
                  if (block.type === 'code') {
                    return (
                      <pre
                        key={index}
                        className="overflow-x-auto border p-3.5 font-mono text-xs leading-relaxed"
                        style={{
                          borderColor: 'var(--p9-rule)',
                          backgroundColor: 'var(--p9-surface)',
                        }}
                      >
                        {block.text}
                      </pre>
                    );
                  }
                  if (block.type === 'list') {
                    return (
                      <div key={index} className="flex gap-2.5 pl-2 text-sm leading-relaxed">
                        <span className="font-mono" style={{ color: 'var(--p9-accent)' }}>
                          -
                        </span>
                        <span>{block.text}</span>
                      </div>
                    );
                  }
                  return (
                    <p key={index} className="max-w-[72ch] text-[15px] leading-relaxed">
                      {block.text}
                    </p>
                  );
                })}
              </div>

              {doc.links.length > 0 && (
                <section
                  className="space-y-3 border-t pt-5"
                  style={{ borderColor: 'var(--p9-rule)' }}
                >
                  <h2 className="text-sm font-semibold">
                    Document Links ({doc.links.length})
                  </h2>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {doc.links.slice(0, 24).map((link, idx) => (
                      <button
                        key={`${link.href}-${idx}`}
                        type="button"
                        onClick={() => onNavigate(link.href)}
                        className="flex flex-col border px-3 py-2 text-left transition-colors hover:underline"
                        style={{
                          borderColor: 'var(--p9-rule)',
                          backgroundColor: 'var(--p9-surface)',
                        }}
                      >
                        <span className="truncate text-xs font-semibold">{link.text}</span>
                        <span
                          className="truncate font-mono text-[11px]"
                          style={{ color: 'var(--p9-ink-muted)' }}
                        >
                          {link.href}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
