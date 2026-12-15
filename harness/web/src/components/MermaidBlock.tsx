import { Alert, Button } from '@heroui/react';
import { useEffect, useId, useState } from 'react';

interface MermaidBlockProps {
  code: string;
}

function readIsDark(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

export function MermaidBlock({ code }: MermaidBlockProps) {
  const reactId = useId();
  const [isDark, setIsDark] = useState<boolean>(readIsDark);
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'diagram' | 'code'>('diagram');
  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);

  const handleZoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
  const handleZoomIn = () => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
  const handleZoomReset = () => setZoom(1);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(readIsDark());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const trimmed = code.trim();

    if (!trimmed) {
      setSvg('');
      setError(null);
      return () => {
        cancelled = true;
      };
    }

    async function renderDiagram() {
      const safeId = `mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}-${Date.now()}`;
      try {
        const mermaidModule = await import('mermaid');
        const mermaid = mermaidModule.default;

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true,
          theme: isDark ? 'dark' : 'neutral',
          themeVariables: isDark
            ? {
                background: '#1b1b1b',
                primaryColor: '#2a2a2a',
                primaryTextColor: '#f5f5f5',
                primaryBorderColor: '#484848',
                lineColor: '#a3a3a3',
                secondaryColor: '#242424',
                tertiaryColor: '#1f1f1f',
              }
            : {
                background: '#ffffff',
                primaryColor: '#f5f5f5',
                primaryTextColor: '#171717',
                primaryBorderColor: '#d4d4d4',
                lineColor: '#525252',
                secondaryColor: '#fafafa',
                tertiaryColor: '#ededed',
              },
        });

        const result = await mermaid.render(safeId, trimmed);
        if (!cancelled) {
          setSvg(result.svg);
          setError(null);
        }
      } catch (err) {
        document.getElementById(safeId)?.remove();
        document.getElementById(`d${safeId}`)?.remove();
        if (!cancelled) {
          setSvg('');
          setError(err instanceof Error ? err.message : 'Gagal merender diagram Mermaid.');
        }
      }
    }

    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [code, isDark, reactId]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-lg border border-separator bg-surface-secondary">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-separator px-3 py-1.5 text-xs text-muted">
        <span className="font-mono uppercase">MERMAID</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {viewMode === 'diagram' && (
            <div
              className="inline-flex items-center rounded-md border border-separator bg-surface p-0.5"
              role="group"
              aria-label="Zoom diagram"
            >
              <Button
                size="sm"
                variant="ghost"
                isDisabled={zoom <= 0.5}
                onPress={handleZoomOut}
                aria-label="Zoom out diagram"
                className="h-6 min-h-6 min-w-6 px-1.5 text-xs"
              >
                -
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onPress={handleZoomReset}
                aria-label="Reset zoom diagram"
                className="h-6 min-h-6 px-1.5 font-mono text-[11px] tabular-nums"
              >
                {Math.round(zoom * 100)}%
              </Button>
              <Button
                size="sm"
                variant="ghost"
                isDisabled={zoom >= 2.5}
                onPress={handleZoomIn}
                aria-label="Zoom in diagram"
                className="h-6 min-h-6 min-w-6 px-1.5 text-xs"
              >
                +
              </Button>
            </div>
          )}
          <div className="inline-flex rounded-md border border-separator bg-surface p-0.5">
            <Button
              size="sm"
              variant={viewMode === 'diagram' ? 'secondary' : 'ghost'}
              onPress={() => setViewMode('diagram')}
              className="h-6 min-h-6 px-2 text-[11px]"
            >
              Diagram
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'code' ? 'secondary' : 'ghost'}
              onPress={() => setViewMode('code')}
              className="h-6 min-h-6 px-2 text-[11px]"
            >
              Code
            </Button>
          </div>
          <Button size="sm" variant="ghost" onPress={handleCopy} className="h-7 min-h-7 px-2 text-xs">
            {copied ? 'Tersalin' : 'Salin'}
          </Button>
        </div>
      </div>

      {viewMode === 'code' ? (
        <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-foreground">
          <code>{code}</code>
        </pre>
      ) : error ? (
        <div className="space-y-3 p-3.5">
          <Alert.Root status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>Diagram Mermaid gagal dirender</Alert.Title>
              <Alert.Description>{error}</Alert.Description>
            </Alert.Content>
          </Alert.Root>
          <pre className="overflow-x-auto rounded-md border border-separator bg-surface p-3 font-mono text-xs text-foreground">
            <code>{code}</code>
          </pre>
        </div>
      ) : svg ? (
        <div className="max-h-[600px] overflow-auto bg-surface p-4">
          <div
            style={{ zoom }}
            className="mx-auto w-fit min-w-full [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      ) : !code.trim() ? (
        <div className="p-4 text-xs text-muted">Diagram Mermaid masih kosong.</div>
      ) : (
        <div className="p-4 text-xs text-muted">Rendering diagram...</div>
      )}
    </div>
  );
}
