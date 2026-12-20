import { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { NINELEGACY_SOURCE_FILES } from '../data/catalog';

interface SourceKitViewProps {
  onSnarf: (text: string) => void;
}

export function SourceKitView({ onSnarf }: SourceKitViewProps) {
  const [selectedName, setSelectedName] = useState(NINELEGACY_SOURCE_FILES[0].name);
  const [copied, setCopied] = useState(false);

  const activeFile =
    NINELEGACY_SOURCE_FILES.find((f) => f.name === selectedName) ?? NINELEGACY_SOURCE_FILES[0];

  const handleCopy = () => {
    onSnarf(activeFile.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const triggerDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadBundle = () => {
    const combined = NINELEGACY_SOURCE_FILES.map(
      (f) => `================ ${f.path} ================\n${f.content}\n`
    ).join('\n');
    triggerDownload('crummium-9legacy-kit.txt', combined);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 border-b px-6 py-4"
        style={{
          borderColor: 'var(--p9-rule)',
          backgroundColor: 'var(--p9-surface)',
        }}
      >
        <div className="space-y-1">
          <h1 className="text-lg font-bold tracking-tight">
            9legacy Native C Client &amp; Chromium Bridge Source Kit
          </h1>
          <p className="text-xs" style={{ color: 'var(--p9-ink-muted)' }}>
            Compile <code className="font-mono">crummium.c</code> on Plan 9 4e / 9legacy with{' '}
            <code className="font-mono">mk install</code> and stream Chromium video frames +{' '}
            <code className="font-mono">/dev/audio</code> PCM for YouTube playback.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadBundle}
          className="inline-flex shrink-0 items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap"
          style={{
            backgroundColor: 'var(--p9-accent)',
            color: 'var(--p9-accent-fg)',
          }}
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download All Files</span>
        </button>
      </div>

      {/* File Tree + Code Viewer Split */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
        <aside
          className="overflow-y-auto border-b md:col-span-4 md:border-r md:border-b-0 lg:col-span-3"
          style={{
            borderColor: 'var(--p9-rule)',
            backgroundColor: 'var(--p9-surface)',
          }}
        >
          <div
            className="border-b px-4 py-2 font-mono text-xs font-semibold"
            style={{
              borderColor: 'var(--p9-rule)',
              backgroundColor: 'var(--p9-tag)',
            }}
          >
            /sys/src/cmd/crummium
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--p9-rule)' }}>
            {NINELEGACY_SOURCE_FILES.map((file) => {
              const selected = file.name === activeFile.name;
              return (
                <button
                  key={file.name}
                  type="button"
                  onClick={() => setSelectedName(file.name)}
                  className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors"
                  style={{
                    backgroundColor: selected ? 'var(--p9-selection)' : 'transparent',
                  }}
                >
                  <FileCode2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: selected ? 'var(--p9-accent)' : 'var(--p9-ink-muted)' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-xs font-semibold">{file.name}</div>
                    <div
                      className="mt-0.5 truncate font-mono text-[11px]"
                      style={{ color: 'var(--p9-ink-muted)' }}
                    >
                      {file.path}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col md:col-span-8 lg:col-span-9">
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
            style={{
              borderColor: 'var(--p9-rule)',
              backgroundColor: 'var(--p9-tag)',
            }}
          >
            <div className="min-w-0">
              <div className="truncate font-mono text-xs font-semibold">{activeFile.path}</div>
              <div
                className="truncate text-xs"
                style={{ color: 'var(--p9-ink-muted)' }}
              >
                {activeFile.summary}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                  color: 'var(--p9-ink)',
                }}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Snarfed' : 'Snarf / Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerDownload(activeFile.name, activeFile.content)}
                className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                style={{
                  borderColor: 'var(--p9-rule)',
                  backgroundColor: 'var(--p9-canvas)',
                  color: 'var(--p9-ink)',
                }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto p-5">
            <pre
              className="font-mono text-xs leading-relaxed"
              style={{ color: 'var(--p9-ink)' }}
            >
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
