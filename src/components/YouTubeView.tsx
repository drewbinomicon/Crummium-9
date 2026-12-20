import { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  ExternalLink,
  ListPlus,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Play,
  Search,
  Volume2,
} from 'lucide-react';
import { CURATED_YOUTUBE_VIDEOS } from '../data/catalog';
import type { YouTubeVideo } from '../types/browser';
import { extractYouTubeVideoId } from '../utils/url';

interface YouTubeViewProps {
  initialVideoId: string | null;
  initialQuery?: string;
  onSelectVideo: (videoId: string, title?: string) => void;
  onOpenPiP: (video: { videoId: string; title: string; author: string }) => void;
  onSnarf: (text: string) => void;
  onPlumb: (url: string) => void;
}

const CATEGORIES = ['All', 'Plan 9 & Unix', 'Systems & C', 'Open Media'] as const;

export function YouTubeView({
  initialVideoId,
  initialQuery = '',
  onSelectVideo,
  onOpenPiP,
  onSnarf,
  onPlumb,
}: YouTubeViewProps) {
  const [activeId, setActiveId] = useState<string>(
    initialVideoId || CURATED_YOUTUBE_VIDEOS[0].videoId
  );
  const [activeMeta, setActiveMeta] = useState<{ title: string; author: string }>(() => {
    const found = CURATED_YOUTUBE_VIDEOS.find(
      (v) => v.videoId === (initialVideoId || CURATED_YOUTUBE_VIDEOS[0].videoId)
    );
    return found
      ? { title: found.title, author: found.author }
      : { title: `YouTube Video (${initialVideoId})`, author: 'YouTube' };
  });

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [searchResults, setSearchResults] = useState<YouTubeVideo[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchNote, setSearchNote] = useState<string | null>(null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [theaterMode, setTheaterMode] = useState(false);
  const [queue, setQueue] = useState<YouTubeVideo[]>(CURATED_YOUTUBE_VIDEOS.slice(1, 5));
  const [snarfNotice, setSnarfNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialVideoId && initialVideoId !== activeId) {
      setActiveId(initialVideoId);
    }
  }, [initialVideoId, activeId]);

  useEffect(() => {
    const known =
      CURATED_YOUTUBE_VIDEOS.find((v) => v.videoId === activeId) ??
      searchResults.find((v) => v.videoId === activeId) ??
      queue.find((v) => v.videoId === activeId);

    if (known) {
      setActiveMeta({ title: known.title, author: known.author });
      return;
    }

    let cancelled = false;
    fetch(`/api/youtube/meta?id=${encodeURIComponent(activeId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { title?: string; author?: string } | null) => {
        if (!cancelled && data?.title) {
          setActiveMeta({
            title: data.title,
            author: data.author || 'YouTube',
          });
        }
      })
      .catch(() => {
        // Keep default fallback title
      });

    return () => {
      cancelled = true;
    };
  }, [activeId, searchResults, queue]);

  useEffect(() => {
    if (initialQuery.trim()) {
      void runSearch(initialQuery.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const runSearch = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchNote(null);
      return;
    }

    // If user pasted a direct YouTube URL or 11-character ID, play it immediately
    const directId = extractYouTubeVideoId(trimmed);
    if (directId) {
      setActiveId(directId);
      onSelectVideo(directId);
      setSearchNote(`Loaded video ID ${directId} directly in Chromium player.`);
      return;
    }

    setSearching(true);
    setSearchNote(null);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as {
        items?: { videoId: string; title: string; author: string; duration: string }[];
      };
      const items = (data.items ?? []).map(
        (item): YouTubeVideo => ({
          videoId: item.videoId,
          title: item.title,
          author: item.author || 'YouTube',
          duration: item.duration || 'Video',
          category: 'Search',
        })
      );
      setSearchResults(items);
      if (items.length === 0) {
        setSearchNote(
          `No live YouTube results returned for "${trimmed}". Showing matching local library items or paste any YouTube URL/ID directly.`
        );
      } else {
        setSearchNote(`${items.length} results for "${trimmed}"`);
      }
    } catch {
      setSearchResults([]);
      setSearchNote('Live search temporarily unavailable. Paste any YouTube URL or ID to play directly.');
    } finally {
      setSearching(false);
    }
  };

  const displayedCatalog = useMemo(() => {
    if (searchResults.length > 0) return searchResults;
    const q = searchInput.trim().toLowerCase();
    return CURATED_YOUTUBE_VIDEOS.filter((v) => {
      const catMatch = category === 'All' || v.category === category;
      const textMatch =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.author.toLowerCase().includes(q) ||
        (v.description ?? '').toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [searchResults, searchInput, category]);

  const playVideo = (video: YouTubeVideo) => {
    setActiveId(video.videoId);
    setActiveMeta({ title: video.title, author: video.author });
    onSelectVideo(video.videoId, video.title);
  };

  const addToQueue = (video: YouTubeVideo) => {
    setQueue((prev) => (prev.some((q) => q.videoId === video.videoId) ? prev : [...prev, video]));
  };

  const handleSnarfUrl = () => {
    const watchUrl = `https://www.youtube.com/watch?v=${activeId}`;
    onSnarf(watchUrl);
    setSnarfNotice('Snarfed to /dev/snarf');
    window.setTimeout(() => setSnarfNotice(null), 1800);
  };

  const embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(activeId)}?rel=0&modestbranding=1`;
  const externalWatchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(activeId)}`;

  return (
    <div className="h-full overflow-y-auto px-5 py-5 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* YouTube Search / URL Paste Bar */}
        <div
          className="flex flex-col gap-3 border p-4 md:flex-row md:items-center"
          style={{
            borderColor: 'var(--p9-rule)',
            backgroundColor: 'var(--p9-surface)',
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(searchInput);
            }}
            className="flex min-w-0 flex-1 gap-2"
          >
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--p9-ink-muted)' }}
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search YouTube or paste any youtube.com / youtu.be link or 11-char ID..."
                aria-label="Search YouTube or enter video URL"
                className="w-full border py-2 pr-3 pl-9 font-mono text-sm"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                  color: 'var(--p9-ink)',
                }}
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="shrink-0 px-4 py-2 text-sm font-semibold whitespace-nowrap disabled:opacity-60"
              style={{
                backgroundColor: 'var(--p9-accent)',
                color: 'var(--p9-accent-fg)',
              }}
            >
              {searching ? 'Searching...' : 'Load / Search'}
            </button>
            {searchResults.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchResults([]);
                  setSearchInput('');
                  setSearchNote(null);
                }}
                className="shrink-0 border px-3 py-2 text-xs font-medium whitespace-nowrap"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                  color: 'var(--p9-ink)',
                }}
              >
                Reset
              </button>
            )}
          </form>
        </div>

        {/* Main Player + Queue Grid */}
        <div
          className={`grid grid-cols-1 gap-6 ${theaterMode ? '' : 'lg:grid-cols-12'}`}
        >
          <div className={theaterMode ? 'space-y-3' : 'space-y-3 lg:col-span-8'}>
            {/* Chromium Framed YouTube Embed */}
            <div
              className="aspect-video w-full overflow-hidden border-2 bg-black"
              style={{ borderColor: 'var(--p9-rio-border)' }}
            >
              <iframe
                key={activeId}
                src={embedSrc}
                title={activeMeta.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0"
              />
            </div>

            {/* Video Title & Plan 9 Controls */}
            <div
              className="space-y-3 border p-4"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-surface)',
              }}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0 space-y-1">
                  <h1 className="text-lg font-bold leading-snug">{activeMeta.title}</h1>
                  <div
                    className="flex flex-wrap items-center gap-2 text-xs"
                    style={{ color: 'var(--p9-ink-muted)' }}
                  >
                    <span>{activeMeta.author}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">id: {activeId}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Volume2 className="h-3.5 w-3.5" />
                      /dev/audio 44.1kHz PCM
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="flex flex-wrap items-center gap-2 border-t pt-3"
                style={{ borderColor: 'var(--p9-rule)' }}
              >
                <button
                  type="button"
                  onClick={() => setTheaterMode((v) => !v)}
                  className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                  style={{
                    borderColor: 'var(--p9-rule)',
                    backgroundColor: 'var(--p9-canvas)',
                    color: 'var(--p9-ink)',
                  }}
                >
                  {theaterMode ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span>Default View</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Theater Mode</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onOpenPiP({
                      videoId: activeId,
                      title: activeMeta.title,
                      author: activeMeta.author,
                    })
                  }
                  className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                  style={{
                    borderColor: 'var(--p9-rule)',
                    backgroundColor: 'var(--p9-tag)',
                    color: 'var(--p9-ink)',
                  }}
                >
                  <PictureInPicture2 className="h-3.5 w-3.5" />
                  <span>Float Rio Window</span>
                </button>

                <button
                  type="button"
                  onClick={handleSnarfUrl}
                  className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                  style={{
                    borderColor: 'var(--p9-rule)',
                    backgroundColor: 'var(--p9-canvas)',
                    color: 'var(--p9-ink)',
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{snarfNotice || 'Snarf URL'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPlumb(`youtube:${activeId}`)}
                  className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                  style={{
                    borderColor: 'var(--p9-rule)',
                    backgroundColor: 'var(--p9-canvas)',
                    color: 'var(--p9-ink)',
                  }}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Plumb to Tab</span>
                </button>

                <a
                  href={externalWatchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap hover:underline"
                  style={{ color: 'var(--p9-accent)' }}
                >
                  <span>Open on YouTube</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Up Next Queue Panel */}
          <aside className={theaterMode ? '' : 'lg:col-span-4'}>
            <div
              className="flex h-full flex-col border"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-surface)',
              }}
            >
              <div
                className="flex items-center justify-between border-b px-3.5 py-2.5"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-tag)',
                }}
              >
                <span className="text-xs font-semibold">Playback Queue</span>
                <span
                  className="font-mono text-xs p9-tabular"
                  style={{ color: 'var(--p9-ink-muted)' }}
                >
                  {queue.length} queued
                </span>
              </div>

              <div className="divide-y overflow-y-auto" style={{ borderColor: 'var(--p9-rule)' }}>
                {queue.map((item) => {
                  const isCurrent = item.videoId === activeId;
                  return (
                    <button
                      key={item.videoId}
                      type="button"
                      onClick={() => playVideo(item)}
                      className="flex w-full items-start gap-3 p-3 text-left transition-colors"
                      style={{
                        backgroundColor: isCurrent ? 'var(--p9-selection)' : 'transparent',
                      }}
                    >
                      <div
                        className="relative h-14 w-24 shrink-0 overflow-hidden border"
                        style={{
                          borderColor: 'var(--p9-rule)',
                          backgroundColor: 'var(--p9-canvas)',
                        }}
                      >
                        <img
                          src={`https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                        />
                        <span
                          className="absolute right-1 bottom-1 px-1 font-mono text-[10px] p9-tabular"
                          style={{ backgroundColor: 'rgba(17,24,28,0.85)', color: '#fff' }}
                        >
                          {item.duration}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="line-clamp-2 text-xs font-semibold leading-snug">
                          {item.title}
                        </div>
                        <div
                          className="mt-1 truncate text-[11px]"
                          style={{ color: 'var(--p9-ink-muted)' }}
                        >
                          {item.author}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>

        {/* Library & Search Results */}
        <section className="space-y-4">
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-b pb-2.5"
            style={{ borderColor: 'var(--p9-rule)' }}
          >
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold tracking-tight">
                {searchResults.length > 0 ? 'YouTube Search Results' : 'Plan 9 & Open Media Library'}
              </h2>
              {searchNote && (
                <p className="text-xs" style={{ color: 'var(--p9-ink-muted)' }}>
                  {searchNote}
                </p>
              )}
            </div>

            {searchResults.length === 0 && (
              <div
                className="flex items-center gap-1 border p-0.5"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-surface)',
                }}
              >
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className="px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: category === cat ? 'var(--p9-accent)' : 'transparent',
                      color: category === cat ? 'var(--p9-accent-fg)' : 'var(--p9-ink)',
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {displayedCatalog.map((video) => {
              const isPlaying = video.videoId === activeId;
              return (
                <div
                  key={video.videoId}
                  className="flex flex-col border"
                  style={{
                    borderColor: isPlaying ? 'var(--p9-accent)' : 'var(--p9-rule)',
                    backgroundColor: isPlaying ? 'var(--p9-selection)' : 'var(--p9-surface)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => playVideo(video)}
                    className="group text-left"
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
                      <span
                        className="absolute right-2 bottom-2 px-1.5 py-0.5 font-mono text-[11px] p9-tabular"
                        style={{ backgroundColor: 'rgba(17,24,28,0.85)', color: '#fff' }}
                      >
                        {video.duration}
                      </span>
                    </div>
                    <div className="p-3">
                      <div className="line-clamp-2 text-sm font-semibold leading-snug group-hover:underline">
                        {video.title}
                      </div>
                      <div
                        className="mt-1.5 truncate text-xs"
                        style={{ color: 'var(--p9-ink-muted)' }}
                      >
                        {video.author} · {video.category}
                      </div>
                    </div>
                  </button>
                  <div
                    className="mt-auto flex items-center justify-between border-t px-3 py-2"
                    style={{ borderColor: 'var(--p9-rule)' }}
                  >
                    <button
                      type="button"
                      onClick={() => playVideo(video)}
                      className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap"
                      style={{ color: 'var(--p9-accent)' }}
                    >
                      <Play className="h-3 w-3" />
                      <span>{isPlaying ? 'Playing' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addToQueue(video)}
                      className="inline-flex items-center gap-1 text-xs whitespace-nowrap hover:underline"
                      style={{ color: 'var(--p9-ink-muted)' }}
                    >
                      <ListPlus className="h-3.5 w-3.5" />
                      <span>Queue</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
