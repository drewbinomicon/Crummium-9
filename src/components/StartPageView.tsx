import { useState } from 'react';
import { ArrowRight, Code2, ExternalLink, FolderTree, Play, Plus, Trash2 } from 'lucide-react';
import { CURATED_YOUTUBE_VIDEOS, GLENDA_IMAGE_URL, WORKSTATION_BANNER_URL } from '../data/catalog';
import type { Bookmark, HistoryEntry } from '../types/browser';

interface StartPageViewProps {
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  onNavigate: (url: string, newTab?: boolean) => void;
  onPlayVideo: (videoId: string) => void;
  onAddBookmark: (title: string, url: string) => void;
  onRemoveBookmark: (id: string) => void;
  onToggleInspector: () => void;
}

export function StartPageView({
  bookmarks,
  history,
  onNavigate,
  onPlayVideo,
  onAddBookmark,
  onRemoveBookmark,
  onToggleInspector,
}: StartPageViewProps) {
  const [quickInput, setQuickInput] = useState('');
  const [glendaFailed, setGlendaFailed] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [addingBookmark, setAddingBookmark] = useState(false);
  const [newBmTitle, setNewBmTitle] = useState('');
  const [newBmUrl, setNewBmUrl] = useState('');

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    onNavigate(quickInput.trim());
    setQuickInput('');
  };

  const handleCreateBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBmTitle.trim() || !newBmUrl.trim()) return;
    onAddBookmark(newBmTitle.trim(), newBmUrl.trim());
    setNewBmTitle('');
    setNewBmUrl('');
    setAddingBookmark(false);
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-8 lg:px-10">
      <div className="mx-auto max-w-5xl space-y-10">
        {/* Hero Split — Glenda + Bell Labs Workstation */}
        <section
          className="grid grid-cols-1 gap-8 border p-6 lg:grid-cols-12 lg:items-stretch"
          style={{
            borderColor: 'var(--p9-rule)',
            backgroundColor: 'var(--p9-surface)',
          }}
        >
          <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
            <div className="flex items-start gap-5">
              <div
                className="h-20 w-20 shrink-0 overflow-hidden border"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                }}
              >
                {!glendaFailed ? (
                  <img
                    src={GLENDA_IMAGE_URL}
                    alt="Glenda, the Plan 9 space bunny mascot"
                    referrerPolicy="no-referrer"
                    onError={() => setGlendaFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-mono text-sm font-semibold">
                    9P
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-2">
                <p
                  className="font-mono text-xs"
                  style={{ color: 'var(--p9-ink-muted)' }}
                >
                  Plan 9 Fourth Edition · 9legacy · Chromium Bridge
                </p>
                <h1
                  className="text-2xl font-bold tracking-tight sm:text-3xl"
                  style={{ textWrap: 'balance' }}
                >
                  Crummium for 9legacy
                </h1>
                <p
                  className="max-w-xl text-sm leading-relaxed"
                  style={{ color: 'var(--p9-ink-muted)' }}
                >
                  A Plan 9 Acme and Rio themed browser pairing Chromium web rendering and YouTube
                  playback with 9P filesystem control, <code className="font-mono">/mnt/web</code>{' '}
                  reader mode, and a ready-to-compile 9legacy C client kit.
                </p>
              </div>
            </div>

            <form onSubmit={handleQuickSubmit} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="Enter URL, paste YouTube link or ID, or type 'yt plan 9'..."
                aria-label="Open URL or YouTube video"
                className="min-w-0 flex-1 border px-3.5 py-2.5 font-mono text-sm"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                  color: 'var(--p9-ink)',
                }}
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: 'var(--p9-accent)',
                  color: 'var(--p9-accent-fg)',
                }}
              >
                <span>Open</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('about:youtube')}
                className="inline-flex items-center gap-2 border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-tag)',
                  color: 'var(--p9-ink)',
                }}
              >
                <Play className="h-3.5 w-3.5" />
                <span>Launch YouTube Player</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about:9legacy-src')}
                className="inline-flex items-center gap-2 border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                  color: 'var(--p9-ink)',
                }}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>9legacy C Source &amp; mkfile</span>
              </button>
              <button
                type="button"
                onClick={onToggleInspector}
                className="inline-flex items-center gap-2 border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                  color: 'var(--p9-ink)',
                }}
              >
                <FolderTree className="h-3.5 w-3.5" />
                <span>Inspect /mnt/crummium</span>
              </button>
            </div>
          </div>

          <div
            className="overflow-hidden border lg:col-span-5"
            style={{
              borderColor: 'var(--p9-rule)',
              backgroundColor: 'var(--p9-canvas)',
            }}
          >
            {!bannerFailed ? (
              <img
                src={WORKSTATION_BANNER_URL}
                alt="Plan 9 workstation with tiled Rio windows and three-button mouse"
                referrerPolicy="no-referrer"
                onError={() => setBannerFailed(true)}
                className="h-full min-h-48 w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-48 items-center justify-center p-6 font-mono text-xs">
                Plan 9 · Rio Window System
              </div>
            )}
          </div>
        </section>

        {/* Bookmarks Section */}
        <section className="space-y-4">
          <div
            className="flex items-center justify-between border-b pb-2"
            style={{ borderColor: 'var(--p9-rule)' }}
          >
            <h2 className="text-base font-semibold tracking-tight">Pinned Bookmarks</h2>
            <button
              type="button"
              onClick={() => setAddingBookmark((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap hover:underline"
              style={{ color: 'var(--p9-accent)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{addingBookmark ? 'Cancel' : 'Add Bookmark'}</span>
            </button>
          </div>

          {addingBookmark && (
            <form
              onSubmit={handleCreateBookmark}
              className="grid grid-cols-1 gap-3 border p-4 sm:grid-cols-12"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-surface)',
              }}
            >
              <input
                type="text"
                value={newBmTitle}
                onChange={(e) => setNewBmTitle(e.target.value)}
                placeholder="Title (e.g. 9legacy Patches)"
                className="border px-3 py-2 text-sm sm:col-span-4"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                  color: 'var(--p9-ink)',
                }}
              />
              <input
                type="text"
                value={newBmUrl}
                onChange={(e) => setNewBmUrl(e.target.value)}
                placeholder="https://www.9legacy.org/9legacy/patch/"
                className="border px-3 py-2 font-mono text-sm sm:col-span-6"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                  color: 'var(--p9-ink)',
                }}
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold whitespace-nowrap sm:col-span-2"
                style={{
                  backgroundColor: 'var(--p9-accent)',
                  color: 'var(--p9-accent-fg)',
                }}
              >
                Save
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="group flex items-start justify-between gap-3 border p-3.5 transition-colors"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-surface)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onNavigate(bm.url)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-sm font-semibold group-hover:underline">
                    {bm.title}
                  </div>
                  <div
                    className="mt-1 truncate font-mono text-xs"
                    style={{ color: 'var(--p9-ink-muted)' }}
                  >
                    {bm.category} · {bm.url}
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title="Open in new tab"
                    aria-label={`Open ${bm.title} in new tab`}
                    onClick={() => onNavigate(bm.url, true)}
                    className="p-1.5 opacity-70 hover:opacity-100"
                    style={{ color: 'var(--p9-ink-muted)' }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Remove bookmark"
                    aria-label={`Remove ${bm.title}`}
                    onClick={() => onRemoveBookmark(bm.id)}
                    className="p-1.5 opacity-60 hover:opacity-100"
                    style={{ color: 'var(--p9-ink-muted)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Featured YouTube Playback Strip */}
        <section className="space-y-4">
          <div
            className="flex items-center justify-between border-b pb-2"
            style={{ borderColor: 'var(--p9-rule)' }}
          >
            <h2 className="text-base font-semibold tracking-tight">
              YouTube Ready for Playback
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('about:youtube')}
              className="text-xs font-medium whitespace-nowrap hover:underline"
              style={{ color: 'var(--p9-accent)' }}
            >
              Open Full YouTube View
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CURATED_YOUTUBE_VIDEOS.slice(0, 4).map((video) => (
              <button
                key={video.videoId}
                type="button"
                onClick={() => onPlayVideo(video.videoId)}
                className="group flex flex-col border text-left transition-colors"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-surface)',
                }}
              >
                <div
                  className="relative aspect-video w-full overflow-hidden border-b"
                  style={{
                    borderColor: 'var(--p9-rule)',
                    backgroundColor: 'var(--p9-tag)',
                  }}
                >
                  <img
                    src={`https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`}
                    alt={video.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  <div
                    className="absolute right-2 bottom-2 px-1.5 py-0.5 font-mono text-[11px] font-medium p9-tabular"
                    style={{
                      backgroundColor: 'rgba(17, 24, 28, 0.85)',
                      color: '#ffffff',
                    }}
                  >
                    {video.duration}
                  </div>
                </div>
                <div className="flex flex-1 flex-col justify-between p-3">
                  <div className="line-clamp-2 text-sm font-semibold leading-snug group-hover:underline">
                    {video.title}
                  </div>
                  <div
                    className="mt-2 truncate text-xs"
                    style={{ color: 'var(--p9-ink-muted)' }}
                  >
                    {video.author} · {video.category}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Recent History */}
        {history.length > 0 && (
          <section className="space-y-3">
            <div
              className="border-b pb-2"
              style={{ borderColor: 'var(--p9-rule)' }}
            >
              <h2 className="text-base font-semibold tracking-tight">Recent History</h2>
            </div>
            <div
              className="divide-y border"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-surface)',
              }}
            >
              {history.slice(0, 6).map((item, idx) => (
                <button
                  key={`${item.url}-${idx}`}
                  type="button"
                  onClick={() => onNavigate(item.url)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left text-sm hover:underline"
                >
                  <span className="truncate font-medium">{item.title}</span>
                  <span
                    className="shrink-0 font-mono text-xs p9-tabular"
                    style={{ color: 'var(--p9-ink-muted)' }}
                  >
                    {item.url.slice(0, 48)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Quiet License & Attribution Footer */}
        <footer
          className="flex flex-col gap-1 border-t pt-4 text-xs sm:flex-row sm:items-center sm:justify-between"
          style={{
            borderColor: 'var(--p9-rule)',
            color: 'var(--p9-ink-muted)',
          }}
        >
          <span>
            Copyright (C) 2026 Andrew D. Harris &lt;andrew2325@gmail.com&gt; using Gemini with all
            glory to God in the Highest!
          </span>
          <span className="shrink-0 font-mono">
            GPL-3.0-or-later ·{' '}
            <button
              type="button"
              onClick={() => onNavigate('about:9legacy-src')}
              className="hover:underline"
              style={{ color: 'var(--p9-accent)' }}
            >
              LICENSE
            </button>
          </span>
        </footer>
      </div>
    </div>
  );
}
