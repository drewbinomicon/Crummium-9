import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark as BookmarkIcon,
  FolderTree,
  Home,
  Maximize2,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import { NinePInspector } from './components/NinePInspector';
import { SourceKitView } from './components/SourceKitView';
import { StartPageView } from './components/StartPageView';
import { WebFsReaderView } from './components/WebFsReaderView';
import { YouTubeView } from './components/YouTubeView';
import { DEFAULT_BOOKMARKS } from './data/catalog';
import type {
  Bookmark,
  BrowserTab,
  HistoryEntry,
  Plan9Theme,
  PlumbEvent,
  RenderEngineMode,
  WebFsDocument,
} from './types/browser';
import {
  extractYouTubeVideoId,
  formatTimeStamp,
  getTabTitleForUrl,
  isYouTubeDestination,
  normalizeOmniboxInput,
} from './utils/url';

const STORAGE_BOOKMARKS_KEY = 'crummium_9legacy_bookmarks_v1';
const STORAGE_HISTORY_KEY = 'crummium_9legacy_history_v1';
const STORAGE_THEME_KEY = 'crummium_9legacy_theme_v1';

function createTab(url: string, renderMode: RenderEngineMode = 'webfs'): BrowserTab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: getTabTitleForUrl(url),
    url,
    renderMode,
    history: [url],
    historyIndex: 0,
    reloadNonce: 0,
  };
}

export default function App() {
  const [theme, setTheme] = useState<Plan9Theme>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    return saved === 'acme' || saved === 'rio' || saved === 'dark' ? saved : 'acme';
  });

  const [tabs, setTabs] = useState<BrowserTab[]>(() => [
    createTab('about:9legacy', 'webfs'),
    createTab('about:youtube', 'chromium'),
  ]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);

  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BOOKMARKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Bookmark[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_BOOKMARKS;
  });

  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HistoryEntry[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [showInspector, setShowInspector] = useState(false);
  const [snarfBuffer, setSnarfBuffer] = useState('https://www.9legacy.org/');
  const [snarfFeedback, setSnarfFeedback] = useState<string | null>(null);
  const [plumbLog, setPlumbLog] = useState<PlumbEvent[]>([
    {
      id: 'plumb-init',
      timestamp: formatTimeStamp(),
      destination: '/mnt/plumb/web',
      data: 'crummium initialized for 9legacy',
    },
  ]);
  const [lastWebFsDoc, setLastWebFsDoc] = useState<WebFsDocument | null>(null);
  const [pipVideo, setPipVideo] = useState<{
    videoId: string;
    title: string;
    author: string;
  } | null>(null);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId]
  );

  const [addressInput, setAddressInput] = useState(activeTab.url);

  useEffect(() => {
    setAddressInput(activeTab.url);
  }, [activeTab.id, activeTab.url]);

  useEffect(() => {
    document.documentElement.setAttribute('data-p9-theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore quota errors
    }
  }, [bookmarks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history.slice(0, 40)));
    } catch {
      // ignore quota errors
    }
  }, [history]);

  const recordHistory = (url: string, title: string) => {
    if (url === 'about:9legacy') return;
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.url !== url);
      return [{ url, title, visitedAt: Date.now() }, ...filtered].slice(0, 40);
    });
  };

  const logPlumb = (data: string, destination = '/mnt/plumb/web') => {
    setPlumbLog((prev) =>
      [
        {
          id: `plumb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: formatTimeStamp(),
          destination,
          data,
        },
        ...prev,
      ].slice(0, 30)
    );
  };

  const handleSnarf = (text: string) => {
    setSnarfBuffer(text);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).catch(() => {
        // fallback stays in /dev/snarf
      });
    }
    setSnarfFeedback('Snarfed');
    window.setTimeout(() => setSnarfFeedback(null), 1500);
  };

  const navigate = (rawInput: string, openInNewTab = false) => {
    const normalized = normalizeOmniboxInput(rawInput);
    const title = getTabTitleForUrl(normalized);
    recordHistory(normalized, title);

    if (openInNewTab) {
      const nextTab = createTab(normalized, isYouTubeDestination(normalized) ? 'chromium' : 'webfs');
      setTabs((prev) => [...prev, nextTab]);
      setActiveTabId(nextTab.id);
      logPlumb(normalized);
      return;
    }

    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTab.id) return tab;
        const truncated = tab.history.slice(0, tab.historyIndex + 1);
        const nextHistory =
          truncated[truncated.length - 1] === normalized ? truncated : [...truncated, normalized];
        return {
          ...tab,
          url: normalized,
          title,
          history: nextHistory,
          historyIndex: nextHistory.length - 1,
        };
      })
    );
  };

  const updateActiveTabTitle = (title: string) => {
    setTabs((prev) =>
      prev.map((tab) => (tab.id === activeTab.id ? { ...tab, title } : tab))
    );
  };

  const handleBack = () => {
    if (activeTab.historyIndex <= 0) return;
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTab.id) return tab;
        const nextIdx = tab.historyIndex - 1;
        const nextUrl = tab.history[nextIdx];
        return {
          ...tab,
          url: nextUrl,
          title: getTabTitleForUrl(nextUrl),
          historyIndex: nextIdx,
        };
      })
    );
  };

  const handleForward = () => {
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTab.id) return tab;
        const nextIdx = tab.historyIndex + 1;
        const nextUrl = tab.history[nextIdx];
        return {
          ...tab,
          url: nextUrl,
          title: getTabTitleForUrl(nextUrl),
          historyIndex: nextIdx,
        };
      })
    );
  };

  const handleReload = () => {
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTab.id ? { ...tab, reloadNonce: tab.reloadNonce + 1 } : tab
      )
    );
  };

  const handleChangeRenderMode = (mode: RenderEngineMode) => {
    setTabs((prev) =>
      prev.map((tab) => (tab.id === activeTab.id ? { ...tab, renderMode: mode } : tab))
    );
  };

  const handleNewTab = () => {
    const next = createTab('about:9legacy', 'webfs');
    setTabs((prev) => [...prev, next]);
    setActiveTabId(next.id);
  };

  const handleCloseTab = (id: string) => {
    if (tabs.length === 1) {
      const replacement = createTab('about:9legacy', 'webfs');
      setTabs([replacement]);
      setActiveTabId(replacement.id);
      return;
    }
    const idx = tabs.findIndex((t) => t.id === id);
    const nextTabs = tabs.filter((t) => t.id !== id);
    setTabs(nextTabs);
    if (activeTabId === id) {
      const fallback = nextTabs[Math.max(0, idx - 1)] ?? nextTabs[0];
      setActiveTabId(fallback.id);
    }
  };

  const isBookmarked = bookmarks.some((b) => b.url === activeTab.url);

  const toggleCurrentBookmark = () => {
    if (isBookmarked) {
      setBookmarks((prev) => prev.filter((b) => b.url !== activeTab.url));
    } else {
      setBookmarks((prev) => [
        ...prev,
        {
          id: `bm-${Date.now()}`,
          title: activeTab.title || getTabTitleForUrl(activeTab.url),
          url: activeTab.url,
          category: isYouTubeDestination(activeTab.url) ? 'Media' : 'Saved',
        },
      ]);
    }
  };

  const addBookmark = (title: string, rawUrl: string) => {
    const normalized = normalizeOmniboxInput(rawUrl);
    setBookmarks((prev) => [
      ...prev,
      {
        id: `bm-${Date.now()}`,
        title,
        url: normalized,
        category: 'Saved',
      },
    ]);
  };

  const removeBookmark = (id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  };

  // Determine which viewport renders for activeTab.url
  const isStartPage = activeTab.url === 'about:9legacy';
  const isSourceKit = activeTab.url === 'about:9legacy-src';
  const isYouTube = isYouTubeDestination(activeTab.url);
  const ytInitialId = extractYouTubeVideoId(activeTab.url);
  const ytInitialQuery = activeTab.url.startsWith('about:youtube?q=')
    ? decodeURIComponent(activeTab.url.slice('about:youtube?q='.length))
    : '';

  return (
    <div className="p9-rio-desktop flex h-screen w-screen flex-col overflow-hidden p-1.5 sm:p-2.5">
      {/* Main Plan 9 Rio Framed Crummium Window */}
      <div className="p9-window-frame relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar: 3-Zone Contract — Brand / Window Tabs / Primary Action & Theme */}
        <header
          className="p9-tagbar flex items-center justify-between gap-4 px-3 py-1.5"
          style={{ backgroundColor: 'var(--p9-tag)' }}
        >
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('about:9legacy')}
            className="shrink-0 font-mono text-sm font-bold tracking-tight whitespace-nowrap"
          >
            Crummium
          </button>

          {/* Zone 2: Clean Inline Rio Tab Strip */}
          <nav
            aria-label="Browser tabs"
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
          >
            {tabs.map((tab) => {
              const isActive = tab.id === activeTab.id;
              return (
                <div
                  key={tab.id}
                  className="flex max-w-[200px] shrink-0 items-center border"
                  style={{
                    borderColor: isActive ? 'var(--p9-rio-border)' : 'var(--p9-rule)',
                    backgroundColor: isActive ? 'var(--p9-canvas)' : 'var(--p9-tag-alt)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTabId(tab.id)}
                    className="truncate px-2.5 py-1 text-xs font-medium whitespace-nowrap"
                    style={{
                      fontWeight: isActive ? 600 : 400,
                    }}
                  >
                    {tab.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCloseTab(tab.id)}
                    aria-label={`Close ${tab.title}`}
                    className="px-1.5 py-1 opacity-65 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={handleNewTab}
              title="New tab"
              aria-label="New tab"
              className="inline-flex shrink-0 items-center justify-center border px-2 py-1 text-xs font-medium whitespace-nowrap"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-canvas)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </nav>

          {/* Zone 3: Theme Selector & 9P Tree Action */}
          <div className="flex shrink-0 items-center gap-2">
            <div
              className="hidden items-center border p-0.5 sm:flex"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-canvas)',
              }}
            >
              {(['acme', 'rio', 'dark'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTheme(mode)}
                  className="px-2 py-0.5 text-[11px] font-medium capitalize whitespace-nowrap transition-colors"
                  style={{
                    backgroundColor: theme === mode ? 'var(--p9-accent)' : 'transparent',
                    color: theme === mode ? 'var(--p9-accent-fg)' : 'var(--p9-ink)',
                  }}
                >
                  {mode === 'dark' ? 'Charcoal' : mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold whitespace-nowrap"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: showInspector ? 'var(--p9-accent)' : 'var(--p9-canvas)',
                color: showInspector ? 'var(--p9-accent-fg)' : 'var(--p9-ink)',
              }}
            >
              <FolderTree className="h-3.5 w-3.5" />
              <span>9P Tree</span>
            </button>
          </div>
        </header>

        {/* Acme Command & Omnibox Bar */}
        <div
          className="flex flex-wrap items-center gap-2 border-b px-3 py-1.5"
          style={{
            borderColor: 'var(--p9-rule)',
            backgroundColor: 'var(--p9-tag-alt)',
          }}
        >
          {/* Navigation Arrows */}
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleBack}
              disabled={activeTab.historyIndex <= 0}
              aria-label="Back"
              className="border p-1.5 disabled:opacity-40"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-canvas)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleForward}
              disabled={activeTab.historyIndex >= activeTab.history.length - 1}
              aria-label="Forward"
              className="border p-1.5 disabled:opacity-40"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-canvas)',
              }}
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleReload}
              aria-label="Reload"
              className="border p-1.5"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-canvas)',
              }}
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('about:9legacy')}
              aria-label="Home"
              className="border p-1.5"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-canvas)',
              }}
            >
              <Home className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* URL / YouTube Omnibox */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(addressInput);
            }}
            className="flex min-w-[200px] flex-1 items-center gap-1"
          >
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              aria-label="Address bar"
              placeholder="https://www.9legacy.org/ or youtube.com/watch?v=..."
              className="min-w-0 flex-1 border px-2.5 py-1 font-mono text-xs"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-canvas)',
                color: 'var(--p9-ink)',
              }}
            />
            <button
              type="button"
              onClick={toggleCurrentBookmark}
              title={isBookmarked ? 'Remove bookmark' : 'Bookmark page'}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark page'}
              className="border p-1.5"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: isBookmarked ? 'var(--p9-selection)' : 'var(--p9-canvas)',
                color: isBookmarked ? 'var(--p9-accent)' : 'var(--p9-ink-muted)',
              }}
            >
              <BookmarkIcon className="h-3.5 w-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
            </button>
          </form>

          {/* Engine Switcher (for external web pages) */}
          {!isStartPage && !isSourceKit && !isYouTube && (
            <div
              className="flex shrink-0 items-center border p-0.5"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-canvas)',
              }}
            >
              <button
                type="button"
                onClick={() => handleChangeRenderMode('webfs')}
                className="px-2 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap"
                style={{
                  backgroundColor:
                    activeTab.renderMode === 'webfs' ? 'var(--p9-accent)' : 'transparent',
                  color:
                    activeTab.renderMode === 'webfs' ? 'var(--p9-accent-fg)' : 'var(--p9-ink)',
                }}
              >
                /mnt/web
              </button>
              <button
                type="button"
                onClick={() => handleChangeRenderMode('chromium')}
                className="px-2 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap"
                style={{
                  backgroundColor:
                    activeTab.renderMode === 'chromium' ? 'var(--p9-accent)' : 'transparent',
                  color:
                    activeTab.renderMode === 'chromium' ? 'var(--p9-accent-fg)' : 'var(--p9-ink)',
                }}
              >
                Chromium
              </button>
            </div>
          )}

          {/* Classic Acme Text Tag Commands */}
          <div className="hidden shrink-0 items-center gap-3 pl-1 font-mono text-xs lg:flex">
            <button
              type="button"
              onClick={() => navigate('about:youtube')}
              className="whitespace-nowrap hover:underline"
              style={{ color: isYouTube ? 'var(--p9-accent)' : 'var(--p9-ink)' }}
            >
              YouTube
            </button>
            <button
              type="button"
              onClick={() => navigate('about:9legacy-src')}
              className="whitespace-nowrap hover:underline"
              style={{ color: isSourceKit ? 'var(--p9-accent)' : 'var(--p9-ink)' }}
            >
              9legacy-Src
            </button>
            <button
              type="button"
              onClick={() => handleSnarf(activeTab.url)}
              className="whitespace-nowrap hover:underline"
            >
              {snarfFeedback || 'Snarf'}
            </button>
            <button
              type="button"
              onClick={() => navigate(activeTab.url, true)}
              className="whitespace-nowrap hover:underline"
            >
              Plumb
            </button>
          </div>
        </div>

        {/* Main Viewport + Optional 9P Split Pane */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main className="min-w-0 flex-1 overflow-hidden">
            {isStartPage && (
              <StartPageView
                bookmarks={bookmarks}
                history={history}
                onNavigate={navigate}
                onPlayVideo={(videoId) => navigate(`youtube:${videoId}`)}
                onAddBookmark={addBookmark}
                onRemoveBookmark={removeBookmark}
                onToggleInspector={() => setShowInspector((v) => !v)}
              />
            )}

            {isSourceKit && <SourceKitView onSnarf={handleSnarf} />}

            {isYouTube && (
              <YouTubeView
                initialVideoId={ytInitialId}
                initialQuery={ytInitialQuery}
                onSelectVideo={(videoId, title) => {
                  const nextUrl = `youtube:${videoId}`;
                  setTabs((prev) =>
                    prev.map((tab) =>
                      tab.id === activeTab.id
                        ? {
                            ...tab,
                            url: nextUrl,
                            title: title ? `YouTube · ${title.slice(0, 22)}` : `YouTube · ${videoId}`,
                          }
                        : tab
                    )
                  );
                  recordHistory(nextUrl, title || `YouTube · ${videoId}`);
                }}
                onOpenPiP={(video) => setPipVideo(video)}
                onSnarf={handleSnarf}
                onPlumb={(url) => navigate(url, true)}
              />
            )}

            {!isStartPage && !isSourceKit && !isYouTube && (
              <WebFsReaderView
                url={activeTab.url}
                renderMode={activeTab.renderMode}
                reloadNonce={activeTab.reloadNonce}
                onChangeMode={handleChangeRenderMode}
                onNavigate={navigate}
                onWebFsLoaded={(doc) => {
                  setLastWebFsDoc(doc);
                  if (doc.title) {
                    updateActiveTabTitle(doc.title.slice(0, 28));
                  }
                }}
              />
            )}
          </main>

          {showInspector && (
            <NinePInspector
              tabs={tabs}
              activeTab={activeTab}
              snarfBuffer={snarfBuffer}
              plumbLog={plumbLog}
              lastWebFsDoc={lastWebFsDoc}
              theme={theme}
              onNavigate={navigate}
              onChangeTheme={setTheme}
              onChangeMode={handleChangeRenderMode}
              onClose={() => setShowInspector(false)}
            />
          )}
        </div>

        {/* Floating Rio Mini YouTube Window (Picture-in-Picture across tabs) */}
        {pipVideo && (
          <div
            className="p9-window-frame fixed right-5 bottom-5 z-40 w-80 max-w-[calc(100vw-2.5rem)] shadow-lg"
            role="dialog"
            aria-label="Floating YouTube Rio Window"
          >
            <div
              className="flex items-center justify-between gap-2 border-b px-2.5 py-1.5"
              style={{
                borderColor: 'var(--p9-rule)',
                backgroundColor: 'var(--p9-tag)',
              }}
            >
              <span className="truncate font-mono text-[11px] font-semibold">
                rio · {pipVideo.title}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  title="Expand to YouTube tab"
                  aria-label="Expand to YouTube tab"
                  onClick={() => {
                    navigate(`youtube:${pipVideo.videoId}`);
                    setPipVideo(null);
                  }}
                  className="p-1 hover:opacity-75"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Close floating player"
                  aria-label="Close floating player"
                  onClick={() => setPipVideo(null)}
                  className="p-1 hover:opacity-75"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(pipVideo.videoId)}?autoplay=1&rel=0&modestbranding=1`}
                title={pipVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
