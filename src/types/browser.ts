export type Plan9Theme = 'acme' | 'rio' | 'dark';

export type RenderEngineMode = 'chromium' | 'webfs';

export interface YouTubeVideo {
  videoId: string;
  title: string;
  author: string;
  duration: string;
  category: 'Plan 9 & Unix' | 'Systems & C' | 'Open Media' | 'Search';
  description?: string;
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  renderMode: RenderEngineMode;
  history: string[];
  historyIndex: number;
  reloadNonce: number;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  category: string;
}

export interface HistoryEntry {
  url: string;
  title: string;
  visitedAt: number;
}

export interface PlumbEvent {
  id: string;
  timestamp: string;
  destination: string;
  data: string;
}

export interface WebFsBlock {
  type: 'heading' | 'subheading' | 'paragraph' | 'code' | 'list';
  text: string;
}

export interface WebFsLink {
  text: string;
  href: string;
}

export interface WebFsDocument {
  url: string;
  status: number;
  statusText: string;
  contentType: string;
  elapsedMs: number;
  headers: Record<string, string>;
  title: string;
  description: string;
  blocks: WebFsBlock[];
  links: WebFsLink[];
}

export interface SourceFile {
  name: string;
  path: string;
  language: string;
  summary: string;
  content: string;
}
