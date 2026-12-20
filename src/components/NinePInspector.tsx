import { useState } from 'react';
import { Terminal, X } from 'lucide-react';
import type {
  BrowserTab,
  Plan9Theme,
  PlumbEvent,
  RenderEngineMode,
  WebFsDocument,
} from '../types/browser';

interface NinePInspectorProps {
  tabs: BrowserTab[];
  activeTab: BrowserTab;
  snarfBuffer: string;
  plumbLog: PlumbEvent[];
  lastWebFsDoc: WebFsDocument | null;
  theme: Plan9Theme;
  onNavigate: (url: string, newTab?: boolean) => void;
  onChangeTheme: (theme: Plan9Theme) => void;
  onChangeMode: (mode: RenderEngineMode) => void;
  onClose: () => void;
}

type VirtualFileKey =
  | '/mnt/crummium/tabs'
  | '/mnt/crummium/active/url'
  | '/mnt/crummium/active/ctl'
  | '/mnt/web/0/header'
  | '/dev/snarf'
  | '/mnt/plumb/web';

const VIRTUAL_FILES: VirtualFileKey[] = [
  '/mnt/crummium/tabs',
  '/mnt/crummium/active/url',
  '/mnt/crummium/active/ctl',
  '/mnt/web/0/header',
  '/dev/snarf',
  '/mnt/plumb/web',
];

export function NinePInspector({
  tabs,
  activeTab,
  snarfBuffer,
  plumbLog,
  lastWebFsDoc,
  theme,
  onNavigate,
  onChangeTheme,
  onChangeMode,
  onClose,
}: NinePInspectorProps) {
  const [selectedFile, setSelectedFile] = useState<VirtualFileKey>('/mnt/crummium/active/url');
  const [rcInput, setRcInput] = useState('');
  const [rcOutput, setRcOutput] = useState<string[]>([
    'rc (9legacy) — Crummium 9P control shell. Type "help" for commands.',
  ]);

  const readVirtualFile = (path: VirtualFileKey): string => {
    switch (path) {
      case '/mnt/crummium/tabs':
        return tabs
          .map(
            (t, idx) =>
              `${idx}\t${t.id === activeTab.id ? '*' : ' '}\t${t.renderMode}\t${t.url}`
          )
          .join('\n');
      case '/mnt/crummium/active/url':
        return activeTab.url;
      case '/mnt/crummium/active/ctl':
        return [
          `tab ${activeTab.id}`,
          `mode ${activeTab.renderMode}`,
          `theme ${theme}`,
          `history ${activeTab.historyIndex + 1}/${activeTab.history.length}`,
          'audio /dev/audio 44100hz 16bit stereo',
        ].join('\n');
      case '/mnt/web/0/header':
        if (!lastWebFsDoc) {
          return '# No /mnt/web fetch recorded yet.\n# Switch any webpage to /mnt/web Reader mode to populate headers.';
        }
        return [
          `URL: ${lastWebFsDoc.url}`,
          `Status: ${lastWebFsDoc.status} ${lastWebFsDoc.statusText}`,
          `Elapsed: ${lastWebFsDoc.elapsedMs}ms`,
          ...Object.entries(lastWebFsDoc.headers).map(([k, v]) => `${k}: ${v}`),
        ].join('\n');
      case '/dev/snarf':
        return snarfBuffer || '(empty snarf buffer)';
      case '/mnt/plumb/web':
        if (plumbLog.length === 0) return '(no plumb events yet)';
        return plumbLog
          .map((e) => `${e.timestamp}  ${e.destination}  ${e.data}`)
          .join('\n');
    }
  };

  const executeRcCommand = (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;

    const append = (lines: string[]) => {
      setRcOutput((prev) => [...prev.slice(-24), `% ${cmd}`, ...lines]);
    };

    if (cmd === 'help') {
      append([
        'lc /mnt/crummium             list mounted 9P control files',
        'cat <path>                   read a 9P file (e.g. cat /dev/snarf)',
        'plumb <url>                  open URL in a new Rio tab',
        'yt <video-id | search>       play or search YouTube',
        'theme <acme|rio|dark>        switch Plan 9 window theme',
        'mode <chromium|webfs>        switch active tab render mode',
        'echo <url> > /mnt/crummium/active/url   navigate active tab',
      ]);
      return;
    }

    if (cmd === 'clear') {
      setRcOutput([]);
      return;
    }

    if (cmd === 'lc' || cmd.startsWith('lc ') || cmd === 'ls' || cmd.startsWith('ls ')) {
      append(VIRTUAL_FILES);
      return;
    }

    if (cmd.startsWith('cat ')) {
      const target = cmd.slice(4).trim() as VirtualFileKey;
      if (VIRTUAL_FILES.includes(target)) {
        append(readVirtualFile(target).split('\n'));
      } else {
        append([`cat: ${target}: file does not exist`]);
      }
      return;
    }

    const echoMatch = cmd.match(/^echo\s+['"]?([^'">]+?)['"]?\s*>\s*\/mnt\/crummium\/active\/url$/i);
    if (echoMatch) {
      const dest = echoMatch[1].trim();
      onNavigate(dest);
      append([`navigated active tab -> ${dest}`]);
      return;
    }

    if (cmd.startsWith('plumb ')) {
      const target = cmd.slice(6).trim();
      if (target) {
        onNavigate(target, true);
        append([`plumbed -> ${target}`]);
      }
      return;
    }

    if (cmd.startsWith('yt ')) {
      const arg = cmd.slice(3).trim();
      if (arg) {
        onNavigate(`yt ${arg}`);
        append([`youtube -> ${arg}`]);
      }
      return;
    }

    if (cmd.startsWith('theme ')) {
      const next = cmd.slice(6).trim().toLowerCase();
      if (next === 'acme' || next === 'rio' || next === 'dark') {
        onChangeTheme(next);
        append([`theme set to ${next}`]);
      } else {
        append(['usage: theme acme|rio|dark']);
      }
      return;
    }

    if (cmd.startsWith('mode ')) {
      const next = cmd.slice(5).trim().toLowerCase();
      if (next === 'chromium' || next === 'webfs') {
        onChangeMode(next);
        append([`render mode set to ${next}`]);
      } else {
        append(['usage: mode chromium|webfs']);
      }
      return;
    }

    append([`rc: ${cmd.split(' ')[0]}: command not found (try "help")`]);
  };

  return (
    <aside
      className="flex h-full w-full flex-col border-l md:w-80 lg:w-96"
      style={{
        borderColor: 'var(--p9-rule)',
        backgroundColor: 'var(--p9-surface)',
      }}
    >
      {/* Pane Tag Bar */}
      <div
        className="flex items-center justify-between border-b px-3 py-2"
        style={{
          borderColor: 'var(--p9-rule)',
          backgroundColor: 'var(--p9-tag)',
        }}
      >
        <span className="font-mono text-xs font-semibold">/mnt/crummium &amp; rc</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close 9P Inspector"
          className="p-1 hover:opacity-75"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 9P Virtual File List */}
      <div
        className="border-b p-2"
        style={{ borderColor: 'var(--p9-rule)' }}
      >
        <div className="grid grid-cols-1 gap-1">
          {VIRTUAL_FILES.map((filePath) => {
            const active = selectedFile === filePath;
            return (
              <button
                key={filePath}
                type="button"
                onClick={() => setSelectedFile(filePath)}
                className="truncate px-2.5 py-1.5 text-left font-mono text-xs transition-colors"
                style={{
                  backgroundColor: active ? 'var(--p9-selection)' : 'transparent',
                  fontWeight: active ? 600 : 400,
                }}
              >
                {filePath}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected File Contents */}
      <div
        className="flex-1 overflow-auto border-b p-3"
        style={{
          borderColor: 'var(--p9-rule)',
          backgroundColor: 'var(--p9-canvas)',
        }}
      >
        <div
          className="mb-1.5 font-mono text-[11px]"
          style={{ color: 'var(--p9-ink-muted)' }}
        >
          {selectedFile}
        </div>
        <pre className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed p9-tabular">
          {readVirtualFile(selectedFile)}
        </pre>
      </div>

      {/* Interactive Plan 9 rc Shell */}
      <div className="flex h-56 flex-col">
        <div
          className="flex items-center gap-1.5 border-b px-3 py-1.5 font-mono text-[11px] font-semibold"
          style={{
            borderColor: 'var(--p9-rule)',
            backgroundColor: 'var(--p9-tag)',
          }}
        >
          <Terminal className="h-3.5 w-3.5" />
          <span>rc shell</span>
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto p-2.5 font-mono text-[11px] leading-relaxed"
          style={{ backgroundColor: 'var(--p9-canvas)' }}
        >
          {rcOutput.map((line, i) => (
            <div key={i} className="whitespace-pre-wrap break-words">
              {line}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            executeRcCommand(rcInput);
            setRcInput('');
          }}
          className="flex items-center border-t"
          style={{
            borderColor: 'var(--p9-rule)',
            backgroundColor: 'var(--p9-canvas)',
          }}
        >
          <span
            className="pl-2.5 font-mono text-xs font-semibold"
            style={{ color: 'var(--p9-accent)' }}
          >
            %
          </span>
          <input
            type="text"
            value={rcInput}
            onChange={(e) => setRcInput(e.target.value)}
            placeholder="yt dP1xVpMPn8M  or  help"
            aria-label="Plan 9 rc shell command"
            className="min-w-0 flex-1 bg-transparent px-2 py-2 font-mono text-xs focus:outline-none"
            style={{ color: 'var(--p9-ink)' }}
          />
          <button
            type="submit"
            className="shrink-0 px-3 py-2 font-mono text-xs font-semibold"
            style={{
              backgroundColor: 'var(--p9-tag)',
              color: 'var(--p9-ink)',
            }}
          >
            Run
          </button>
        </form>
      </div>
    </aside>
  );
}
