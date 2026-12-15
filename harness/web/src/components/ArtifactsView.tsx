import {
  Alert,
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Label,
  ListBox,
  Modal,
  SearchField,
  Select,
  Skeleton,
  TextArea,
  TextField,
} from '@heroui/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchArtifactDetail } from '../api';
import type {
  ArtifactStatus,
  ArtifactType,
  CreateArtifactPayload,
  HarnessArtifact,
  HarnessIssue,
  IssueRepo,
  UpdateArtifactPayload,
} from '../types';
import {
  ARTIFACT_STATUSES,
  ARTIFACT_TYPE_META,
  ARTIFACT_TYPES,
  formatDateTime,
  formatExactDateTime,
  getArtifactStatusMeta,
  getArtifactTypeMeta,
  ISSUE_REPOS,
  REPO_META,
} from '../utils';
import { MdxRenderer } from './MdxRenderer';
import { MermaidBlock } from './MermaidBlock';

interface ArtifactsViewProps {
  artifacts: HarnessArtifact[];
  issues: HarnessIssue[];
  loading: boolean;
  error: string | null;
  isDark: boolean;
  onRetry: () => void;
  onCreateArtifact: (payload: CreateArtifactPayload) => Promise<void>;
  onUpdateArtifact: (artifactId: string, payload: UpdateArtifactPayload) => Promise<void>;
  onOpenIssue: (issueId: string) => void;
}

export function ArtifactsView({
  artifacts,
  issues,
  loading,
  error,
  isDark,
  onRetry,
  onCreateArtifact,
  onUpdateArtifact,
  onOpenIssue,
}: ArtifactsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<ArtifactType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ArtifactStatus | 'all'>('all');
  const [viewLayout, setViewLayout] = useState<'canvas' | 'single'>('canvas');
  const [paneMode, setPaneMode] = useState<'preview' | 'code' | 'split'>('preview');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewZoom, setPreviewZoom] = useState(1);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const handleZoomOut = () => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
  const handleZoomIn = () => setPreviewZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))));
  const handleZoomReset = () => setPreviewZoom(1);

  const [savedContent, setSavedContent] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [savingRevision, setSavingRevision] = useState(false);
  const [copied, setCopied] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<ArtifactType>('html');
  const [newRepo, setNewRepo] = useState<IssueRepo>('web');
  const [newAuthor, setNewAuthor] = useState('AI Agent');
  const [newIssueId, setNewIssueId] = useState('none');
  const [newContent, setNewContent] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const filteredArtifacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return artifacts.filter((item) => {
      const itemStatus = item.status ?? 'draft';
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (statusFilter !== 'all' && itemStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.file.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q)
      );
    });
  }, [artifacts, query, typeFilter, statusFilter]);

  const handleStatusChange = async (artifactId: string, nextStatus: ArtifactStatus) => {
    setUpdatingStatusId(artifactId);
    try {
      await onUpdateArtifact(artifactId, { status: nextStatus });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const activeArtifact = useMemo(() => {
    if (filteredArtifacts.length === 0) return null;
    return filteredArtifacts.find((a) => a.id === selectedId) ?? filteredArtifacts[0];
  }, [filteredArtifacts, selectedId]);

  useEffect(() => {
    if (!activeArtifact) {
      setSavedContent('');
      setDraftContent('');
      setLoadedKey(null);
      return;
    }

    const artifactKey = `${activeArtifact.id}:${activeArtifact.version}`;
    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    fetchArtifactDetail(activeArtifact.id)
      .then((res) => {
        if (!cancelled) {
          setSavedContent(res.content);
          setDraftContent(res.content);
          setLoadedKey(artifactKey);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(err instanceof Error ? err.message : 'Gagal memuat isi artifact.');
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeArtifact?.id, activeArtifact?.version]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'harness-theme', theme: isDark ? 'dark' : 'light' },
      '*',
    );
  }, [isDark, activeArtifact?.id, paneMode]);

  const hasUnsavedChanges = draftContent !== savedContent;

  const handleSaveRevision = async () => {
    if (!activeArtifact || !hasUnsavedChanges) return;
    setSavingRevision(true);
    try {
      await onUpdateArtifact(activeArtifact.id, { content: draftContent });
      setSavedContent(draftContent);
    } finally {
      setSavingRevision(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draftContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    if (!activeArtifact) return;
    const blob = new Blob([draftContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeArtifact.file;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = newTitle.trim();
    const cleanedSlug = (newSlug.trim() || trimmedTitle)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!trimmedTitle) {
      setFormError('Title artifact wajib diisi.');
      return;
    }
    if (!cleanedSlug) {
      setFormError('Slug tidak valid. Gunakan huruf kecil dan angka.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onCreateArtifact({
        title: trimmedTitle,
        slug: cleanedSlug,
        description: newDesc.trim(),
        type: newType,
        repo: newRepo,
        author: newAuthor.trim() || 'AI Agent',
        issueId: newIssueId === 'none' ? null : newIssueId,
        content: newContent.trim() ? newContent : undefined,
      });
      setNewTitle('');
      setNewSlug('');
      setNewDesc('');
      setNewContent('');
      setNewIssueId('none');
      setIsModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membuat artifact.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewUrl =
    activeArtifact && (activeArtifact.type === 'html' || activeArtifact.type === 'svg')
      ? `/api/harness/artifact-preview/${encodeURIComponent(activeArtifact.file)}?theme=${
          isDark ? 'dark' : 'light'
        }&v=${activeArtifact.version}`
      : null;

  const knownIssueIds = useMemo(() => new Set(issues.map((i) => i.id)), [issues]);

  const renderPreviewPane = () => {
    if (!activeArtifact) return null;
    const currentKey = `${activeArtifact.id}:${activeArtifact.version}`;
    if (detailLoading || (loadedKey !== currentKey && !detailError)) {
      return (
        <div className="space-y-3 p-4">
          <Skeleton className="h-8 w-48 rounded" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      );
    }
    if (detailError) {
      return (
        <Alert.Root status="danger" className="m-4">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{detailError}</Alert.Description>
          </Alert.Content>
        </Alert.Root>
      );
    }

    if (activeArtifact.type === 'html' || activeArtifact.type === 'svg') {
      const frameHeight = 540;
      return (
        <div className="overflow-auto rounded-xl border border-separator bg-surface-secondary p-2.5 sm:p-3">
          <div
            className={`mx-auto overflow-auto rounded-lg border border-separator bg-surface transition-all ${
              viewport === 'mobile'
                ? 'w-full max-w-[375px]'
                : viewport === 'tablet'
                  ? 'w-full max-w-[768px]'
                  : 'w-full'
            }`}
            style={{ height: `${frameHeight}px` }}
          >
            <iframe
              ref={iframeRef}
              title={`Artifact ${activeArtifact.title}`}
              srcDoc={activeArtifact.type === 'html' ? draftContent : undefined}
              src={activeArtifact.type === 'svg' && !hasUnsavedChanges ? (previewUrl ?? undefined) : undefined}
              sandbox="allow-scripts"
              className="border-0"
              style={
                previewZoom === 1
                  ? { width: '100%', height: `${frameHeight}px` }
                  : {
                      width: `${(100 / previewZoom).toFixed(2)}%`,
                      height: `${Math.round(frameHeight / previewZoom)}px`,
                      transform: `scale(${previewZoom})`,
                      transformOrigin: 'top left',
                    }
              }
            />
          </div>
        </div>
      );
    }

    if (activeArtifact.type === 'mermaid') {
      return <MermaidBlock code={draftContent} />;
    }

    if (activeArtifact.type === 'markdown') {
      return (
        <div className="max-h-[540px] overflow-auto rounded-xl border border-separator bg-surface p-4 sm:p-6">
          <div style={{ zoom: previewZoom }}>
            <MdxRenderer
              content={draftContent}
              knownIssueIds={knownIssueIds}
              onOpenIssue={onOpenIssue}
            />
          </div>
        </div>
      );
    }

    return (
      <pre className="max-h-[540px] overflow-auto rounded-xl border border-separator bg-surface-secondary p-4 font-mono text-xs leading-relaxed text-foreground">
        <code style={{ zoom: previewZoom }}>{draftContent}</code>
      </pre>
    );
  };

  const renderCodePane = () => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-separator bg-surface-secondary px-3 py-2 text-xs">
        <span className="font-mono text-muted">harness/artifacts/{activeArtifact?.file}</span>
        <div className="flex items-center gap-2">
          {hasUnsavedChanges && (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => setDraftContent(savedContent)}
              isDisabled={savingRevision}
            >
              Reset
            </Button>
          )}
          <Button
            size="sm"
            variant="primary"
            isDisabled={!hasUnsavedChanges || savingRevision}
            onPress={() => void handleSaveRevision()}
          >
            {savingRevision
              ? 'Menyimpan...'
              : `Simpan Revisi (v${(activeArtifact?.version ?? 1) + 1})`}
          </Button>
        </div>
      </div>

      <TextArea.Root
        aria-label="Editor kode artifact"
        rows={20}
        value={draftContent}
        onChange={(e) => setDraftContent(e.target.value)}
        className="w-full font-mono text-xs leading-relaxed"
      />
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-separator bg-surface p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-foreground">AI Artifacts Workspace</h2>
            <p className="mt-1 text-sm text-muted">
              Ruang kerja visual untuk HTML prototype, SVG, Mermaid ERD/Flowchart, Markdown, dan
              snippet kode dari semua agent.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:flex-nowrap lg:self-auto">
            <div
              className="inline-flex shrink-0 rounded-lg border border-separator bg-surface-secondary p-0.5"
              role="group"
              aria-label="Mode tampilan screen"
            >
              <Button
                size="sm"
                variant={viewLayout === 'canvas' ? 'secondary' : 'ghost'}
                onPress={() => setViewLayout('canvas')}
                className="whitespace-nowrap"
              >
                Semua Tampilan
              </Button>
              <Button
                size="sm"
                variant={viewLayout === 'single' ? 'secondary' : 'ghost'}
                onPress={() => setViewLayout('single')}
                className="whitespace-nowrap"
              >
                Satu Tampilan
              </Button>
            </div>

            <Button
              variant="primary"
              size="sm"
              onPress={() => setIsModalOpen(true)}
              className="min-h-10 shrink-0 whitespace-nowrap"
            >
              + Tambah Tampilan
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-separator/70 pt-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <SearchField.Root
                aria-label="Search artifacts"
                value={query}
                onChange={setQuery}
                fullWidth
                variant="secondary"
              >
                <SearchField.Group>
                  <SearchField.SearchIcon />
                  <SearchField.Input placeholder="Cari screen atau artifact..." />
                  <SearchField.ClearButton />
                </SearchField.Group>
              </SearchField.Root>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter tipe artifact"
            >
              <Button
                size="sm"
                variant={typeFilter === 'all' ? 'secondary' : 'ghost'}
                onPress={() => setTypeFilter('all')}
              >
                Semua ({artifacts.length})
              </Button>
              {ARTIFACT_TYPES.map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant={typeFilter === t ? 'secondary' : 'ghost'}
                  onPress={() => setTypeFilter(t)}
                >
                  {ARTIFACT_TYPE_META[t].label}
                </Button>
              ))}
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter status tampilan"
          >
            <span className="mr-1 text-xs font-medium text-muted">Status:</span>
            <Button
              size="sm"
              variant={statusFilter === 'all' ? 'secondary' : 'ghost'}
              onPress={() => setStatusFilter('all')}
            >
              Semua
            </Button>
            {ARTIFACT_STATUSES.map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'secondary' : 'ghost'}
                onPress={() => setStatusFilter(st)}
              >
                {getArtifactStatusMeta(st).label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="h-64 rounded-xl lg:col-span-4" />
          <Skeleton className="h-96 rounded-xl lg:col-span-8" />
        </div>
      ) : error ? (
        <Alert.Root status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Artifacts belum bisa dimuat</Alert.Title>
            <Alert.Description>{error}</Alert.Description>
            <div className="mt-2">
              <Button size="sm" variant="secondary" onPress={onRetry}>
                Coba Lagi
              </Button>
            </div>
          </Alert.Content>
        </Alert.Root>
      ) : filteredArtifacts.length === 0 ? (
        <EmptyState.Root className="rounded-xl border border-separator bg-surface p-8 text-center">
          <p className="text-base font-medium text-foreground">Belum ada artifact yang cocok</p>
          <p className="mt-1 text-sm text-muted">
            Buat artifact baru atau minta AI agent menyimpan output ke `harness/artifacts/`.
          </p>
          <div className="mt-4">
            <Button size="sm" variant="primary" onPress={() => setIsModalOpen(true)}>
              + Tambah Tampilan
            </Button>
          </div>
        </EmptyState.Root>
      ) : viewLayout === 'canvas' ? (
        <div
          className="rounded-xl border border-separator bg-surface-secondary/70 p-4 sm:p-5"
          style={{
            backgroundImage: 'radial-gradient(var(--separator) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredArtifacts.map((item) => {
              const statusMeta = getArtifactStatusMeta(item.status);
              const createdIso = item.createdAt ?? item.updatedAt;
              const thumbPreviewUrl =
                item.type === 'html' || item.type === 'svg'
                  ? `/api/harness/artifact-preview/${encodeURIComponent(item.file)}?theme=${
                      isDark ? 'dark' : 'light'
                    }&v=${item.version}`
                  : null;

              return (
                <Card.Root
                  key={item.id}
                  className="flex flex-col overflow-hidden border border-separator bg-surface shadow-xs transition-colors hover:border-accent"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-separator px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="truncate font-mono text-[11px] text-muted">{item.file}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Chip size="sm" variant="soft" color={statusMeta.color}>
                        {statusMeta.label}
                      </Chip>
                      <span className="rounded border border-separator bg-surface-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted">
                        v{item.version}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setViewLayout('single');
                    }}
                    className="group relative h-56 w-full overflow-hidden bg-surface-secondary/60 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    {thumbPreviewUrl ? (
                      <iframe
                        title={`Preview ${item.title}`}
                        src={thumbPreviewUrl}
                        sandbox="allow-scripts allow-same-origin"
                        className="pointer-events-none h-[448px] w-[200%] origin-top-left scale-50 border-0 bg-white"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
                        <Chip size="sm" variant="soft" color={getArtifactTypeMeta(item.type).color}>
                          {getArtifactTypeMeta(item.type).label}
                        </Chip>
                        <p className="line-clamp-3 max-w-xs text-xs text-muted">
                          {item.description || 'Klik untuk membuka dan mengedit tampilan ini.'}
                        </p>
                      </div>
                    )}
                    <span className="absolute right-2.5 bottom-2.5 rounded-md border border-separator bg-surface/90 px-2.5 py-1 text-xs font-medium text-foreground opacity-0 shadow-xs transition-opacity group-hover:opacity-100">
                      Buka &amp; Edit
                    </span>
                  </button>

                  <div className="flex flex-col gap-2 border-t border-separator px-3.5 py-2.5 text-[11px] text-muted">
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        Dibuat:{' '}
                        <time
                          dateTime={createdIso}
                          title={formatExactDateTime(createdIso)}
                          className="font-mono text-foreground/85 tabular-nums"
                        >
                          {formatDateTime(createdIso)}
                        </time>
                      </span>
                      <span>
                        Update:{' '}
                        <time
                          dateTime={item.updatedAt}
                          title={formatExactDateTime(item.updatedAt)}
                          className="font-mono text-foreground/85 tabular-nums"
                        >
                          {formatDateTime(item.updatedAt)}
                        </time>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <Select.Root
                        aria-label={`Ubah status ${item.title}`}
                        value={item.status ?? 'draft'}
                        isDisabled={updatingStatusId === item.id}
                        onChange={(val) => {
                          if (val) void handleStatusChange(item.id, String(val) as ArtifactStatus);
                        }}
                        variant="secondary"
                        className="w-36"
                      >
                        <Select.Trigger className="min-h-8 items-center text-xs">
                          <Select.Value className="truncate" />
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox>
                            {ARTIFACT_STATUSES.map((st) => (
                              <ListBox.Item
                                key={st}
                                id={st}
                                textValue={getArtifactStatusMeta(st).label}
                              >
                                {getArtifactStatusMeta(st).label}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                          </ListBox>
                        </Select.Popover>
                      </Select.Root>

                      <Button
                        size="sm"
                        variant="ghost"
                        onPress={() => {
                          setSelectedId(item.id);
                          setViewLayout('single');
                        }}
                      >
                        Detail
                      </Button>
                    </div>
                  </div>
                </Card.Root>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Artifact List */}
          <aside className="space-y-2.5 lg:col-span-4">
            {filteredArtifacts.map((item) => {
              const isSelected = activeArtifact?.id === item.id;
              return (
                <Card.Root
                  key={item.id}
                  className={`border bg-surface p-0 shadow-xs transition-colors ${
                    isSelected ? 'border-accent' : 'border-separator hover:border-accent/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="flex w-full flex-col gap-2 p-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Chip size="sm" variant="soft" color={getArtifactTypeMeta(item.type).color}>
                          {getArtifactTypeMeta(item.type).label}
                        </Chip>
                        <Chip
                          size="sm"
                          variant="soft"
                          color={getArtifactStatusMeta(item.status).color}
                        >
                          {getArtifactStatusMeta(item.status).label}
                        </Chip>
                      </div>
                      <span className="font-mono text-[11px] text-muted">v{item.version}</span>
                    </div>

                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    {item.description && (
                      <p className="line-clamp-2 text-xs text-muted">{item.description}</p>
                    )}

                    <div className="flex items-center justify-between pt-1 text-[11px] text-muted">
                      <span>{item.author}</span>
                      <time
                        dateTime={item.updatedAt}
                        title={formatExactDateTime(item.updatedAt)}
                        className="font-mono tabular-nums"
                      >
                        {formatDateTime(item.updatedAt)}
                      </time>
                    </div>
                  </button>
                </Card.Root>
              );
            })}
          </aside>

          {/* Artifact Canvas */}
          {activeArtifact && (
            <section className="min-w-0 lg:col-span-8">
              <Card.Root className="border border-separator bg-surface p-3.5 shadow-xs sm:p-4">
                <div className="flex flex-col gap-3 border-b border-separator pb-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-foreground">
                          {activeArtifact.title}
                        </h3>
                        <Chip
                          size="sm"
                          variant="soft"
                          color={getArtifactTypeMeta(activeArtifact.type).color}
                        >
                          {getArtifactTypeMeta(activeArtifact.type).label}
                        </Chip>
                        <span className="rounded-md border border-separator bg-surface-secondary px-2 py-0.5 font-mono text-[11px] text-muted">
                          v{activeArtifact.version}
                        </span>
                      </div>
                      {activeArtifact.description && (
                        <p className="mt-1 text-xs text-muted">{activeArtifact.description}</p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                        <span>
                          Dibuat:{' '}
                          <time
                            dateTime={activeArtifact.createdAt ?? activeArtifact.updatedAt}
                            title={formatExactDateTime(
                              activeArtifact.createdAt ?? activeArtifact.updatedAt,
                            )}
                            className="font-mono tabular-nums"
                          >
                            {formatDateTime(activeArtifact.createdAt ?? activeArtifact.updatedAt)}
                          </time>
                        </span>
                        <span>
                          Diperbarui:{' '}
                          <time
                            dateTime={activeArtifact.updatedAt}
                            title={formatExactDateTime(activeArtifact.updatedAt)}
                            className="font-mono tabular-nums"
                          >
                            {formatDateTime(activeArtifact.updatedAt)}
                          </time>
                        </span>
                      </div>
                    </div>

                    <div className="inline-flex shrink-0 rounded-lg border border-separator bg-surface-secondary p-0.5">
                      <Button
                        size="sm"
                        variant={paneMode === 'preview' ? 'secondary' : 'ghost'}
                        onPress={() => setPaneMode('preview')}
                      >
                        Preview
                      </Button>
                      <Button
                        size="sm"
                        variant={paneMode === 'code' ? 'secondary' : 'ghost'}
                        onPress={() => setPaneMode('code')}
                      >
                        Code
                      </Button>
                      <Button
                        size="sm"
                        variant={paneMode === 'split' ? 'secondary' : 'ghost'}
                        onPress={() => setPaneMode('split')}
                        className="hidden xl:inline-flex"
                      >
                        Split
                      </Button>
                    </div>
                  </div>

                  {/* Action Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Select.Root
                        aria-label="Status tampilan"
                        value={activeArtifact.status ?? 'draft'}
                        isDisabled={updatingStatusId === activeArtifact.id}
                        onChange={(val) => {
                          if (val) {
                            void handleStatusChange(
                              activeArtifact.id,
                              String(val) as ArtifactStatus,
                            );
                          }
                        }}
                        variant="secondary"
                        className="w-36"
                      >
                        <Select.Trigger className="min-h-8 items-center text-xs">
                          <Select.Value className="truncate" />
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox>
                            {ARTIFACT_STATUSES.map((st) => (
                              <ListBox.Item
                                key={st}
                                id={st}
                                textValue={getArtifactStatusMeta(st).label}
                              >
                                {getArtifactStatusMeta(st).label}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                          </ListBox>
                        </Select.Popover>
                      </Select.Root>
                      {activeArtifact.issueId && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onPress={() => onOpenIssue(activeArtifact.issueId as string)}
                        >
                          Task {activeArtifact.issueId}
                        </Button>
                      )}
                      {(activeArtifact.type === 'html' || activeArtifact.type === 'svg') &&
                        paneMode !== 'code' && (
                          <div className="inline-flex rounded-lg border border-separator bg-surface-secondary p-0.5">
                            <Button
                              size="sm"
                              variant={viewport === 'desktop' ? 'secondary' : 'ghost'}
                              onPress={() => setViewport('desktop')}
                            >
                              Desktop
                            </Button>
                            <Button
                              size="sm"
                              variant={viewport === 'tablet' ? 'secondary' : 'ghost'}
                              onPress={() => setViewport('tablet')}
                            >
                              Tablet 768px
                            </Button>
                            <Button
                              size="sm"
                              variant={viewport === 'mobile' ? 'secondary' : 'ghost'}
                              onPress={() => setViewport('mobile')}
                            >
                              Mobile 375px
                            </Button>
                          </div>
                        )}
                      {activeArtifact.type !== 'mermaid' && paneMode !== 'code' && (
                        <div
                          className="inline-flex items-center rounded-lg border border-separator bg-surface-secondary p-0.5"
                          role="group"
                          aria-label="Zoom preview"
                        >
                          <Button
                            size="sm"
                            variant="ghost"
                            isDisabled={previewZoom <= 0.5}
                            onPress={handleZoomOut}
                            aria-label="Zoom out preview"
                            className="min-w-7 px-2"
                          >
                            -
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onPress={handleZoomReset}
                            aria-label="Reset zoom preview"
                            className="px-2 font-mono text-xs tabular-nums"
                          >
                            {Math.round(previewZoom * 100)}%
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            isDisabled={previewZoom >= 2}
                            onPress={handleZoomIn}
                            aria-label="Zoom in preview"
                            className="min-w-7 px-2"
                          >
                            +
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="secondary" onPress={handleCopy}>
                        {copied ? 'Tersalin' : 'Salin'}
                      </Button>
                      <Button size="sm" variant="secondary" onPress={handleDownload}>
                        Unduh
                      </Button>
                      {previewUrl && (
                        <a
                          href={previewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center rounded-lg border border-separator bg-surface-secondary px-3 py-1.5 text-xs font-medium text-foreground hover:bg-default"
                        >
                          Open Tab
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Canvas Body */}
                <div className="pt-4">
                  {paneMode === 'preview' && renderPreviewPane()}
                  {paneMode === 'code' && renderCodePane()}
                  {paneMode === 'split' && (
                    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                      <div className="min-w-0">{renderPreviewPane()}</div>
                      <div className="min-w-0">{renderCodePane()}</div>
                    </div>
                  )}
                </div>
              </Card.Root>
            </section>
          )}
        </div>
      )}

      {/* Create Artifact Modal */}
      <Modal.Root
        isOpen={isModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setFormError(null);
            setIsModalOpen(false);
          }
        }}
      >
        <Modal.Backdrop>
          <Modal.Container size="lg" placement="center" scroll="inside">
            <Modal.Dialog>
              <form onSubmit={handleCreateSubmit}>
                <Modal.Header className="flex items-center justify-between border-b border-separator pb-3">
                  <Modal.Heading>Tambah Tampilan Baru</Modal.Heading>
                  <Modal.CloseTrigger />
                </Modal.Header>

                <Modal.Body className="space-y-4 py-4">
                  {formError && (
                    <Alert.Root status="danger">
                      <Alert.Indicator />
                      <Alert.Content>
                        <Alert.Description>{formError}</Alert.Description>
                      </Alert.Content>
                    </Alert.Root>
                  )}

                  <TextField.Root fullWidth isRequired>
                    <Label className="mb-1 block text-xs font-medium text-foreground">Title</Label>
                    <Input.Root
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Contoh: Kartu Profil Pengguna"
                    />
                  </TextField.Root>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Select.Root
                      aria-label="Artifact Type"
                      value={newType}
                      onChange={(val) => {
                        if (val) setNewType(String(val) as ArtifactType);
                      }}
                      fullWidth
                    >
                      <Label className="mb-1 block text-xs font-medium text-foreground">Type</Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {ARTIFACT_TYPES.map((t) => (
                            <ListBox.Item key={t} id={t} textValue={ARTIFACT_TYPE_META[t].label}>
                              {ARTIFACT_TYPE_META[t].label}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select.Root>

                    <Select.Root
                      aria-label="Target Repo"
                      value={newRepo}
                      onChange={(val) => {
                        if (val) setNewRepo(String(val) as IssueRepo);
                      }}
                      fullWidth
                    >
                      <Label className="mb-1 block text-xs font-medium text-foreground">Repo</Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {ISSUE_REPOS.map((r) => (
                            <ListBox.Item key={r} id={r} textValue={REPO_META[r].label}>
                              {REPO_META[r].label}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select.Root>

                    <TextField.Root fullWidth>
                      <Label className="mb-1 block text-xs font-medium text-foreground">Author</Label>
                      <Input.Root
                        value={newAuthor}
                        onChange={(e) => setNewAuthor(e.target.value)}
                        placeholder="AI Agent"
                      />
                    </TextField.Root>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <TextField.Root fullWidth>
                      <Label className="mb-1 block text-xs font-medium text-foreground">
                        Slug (opsional)
                      </Label>
                      <Input.Root
                        value={newSlug}
                        onChange={(e) => setNewSlug(e.target.value)}
                        placeholder="003-ticket-calc"
                      />
                    </TextField.Root>

                    <Select.Root
                      aria-label="Linked Task"
                      value={newIssueId}
                      onChange={(val) => {
                        if (val) setNewIssueId(String(val));
                      }}
                      fullWidth
                    >
                      <Label className="mb-1 block text-xs font-medium text-foreground">
                        Linked Task
                      </Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          <ListBox.Item id="none" textValue="None">
                            None
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                          {issues.map((issue) => (
                            <ListBox.Item
                              key={issue.id}
                              id={issue.id}
                              textValue={`${issue.id} - ${issue.title}`}
                            >
                              {issue.id} - {issue.title}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select.Root>
                  </div>

                  <TextField.Root fullWidth>
                    <Label className="mb-1 block text-xs font-medium text-foreground">
                      Description
                    </Label>
                    <Input.Root
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      placeholder="Ringkasan singkat tujuan artifact..."
                    />
                  </TextField.Root>

                  <TextField.Root fullWidth>
                    <Label className="mb-1 block text-xs font-medium text-foreground">
                      Content (opsional, kosongkan untuk starter template)
                    </Label>
                    <TextArea.Root
                      rows={5}
                      value={newContent}
                      onChange={(e) => setNewContent(e.target.value)}
                      placeholder="Paste HTML, Mermaid, SVG, Markdown, atau kode di sini..."
                      className="font-mono text-xs"
                    />
                  </TextField.Root>
                </Modal.Body>

                <Modal.Footer className="flex justify-end gap-2 border-t border-separator pt-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onPress={() => setIsModalOpen(false)}
                    isDisabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" isDisabled={submitting}>
                    {submitting ? 'Creating...' : 'Create Artifact'}
                  </Button>
                </Modal.Footer>
              </form>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </div>
  );
}
