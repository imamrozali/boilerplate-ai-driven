import {
  Alert,
  Button,
  Card,
  Chip,
  Drawer,
  EmptyState,
  SearchField,
  Skeleton,
  useOverlayState,
} from '@heroui/react';
import { useMemo, useState } from 'react';
import type { DocDetail, DocSummary, HarnessIssue } from '../types';
import {
  formatDateTime,
  formatExactDateTime,
  getDocNavLabel,
  getStatusMeta,
  SECTION_LABELS,
} from '../utils';
import { MdxRenderer } from './MdxRenderer';

interface DocsViewProps {
  docs: DocSummary[];
  docsLoading: boolean;
  docsError: string | null;
  selectedDocPath: string;
  activeDoc: DocDetail | null;
  docLoading: boolean;
  docError: string | null;
  issues: HarnessIssue[];
  onSelectDoc: (docPath: string) => void;
  onRetryDocs: () => void;
  onRetryDoc: () => void;
  onOpenIssue: (issueId: string) => void;
}

const SECTION_ORDER = ['Overview', 'Architecture & Rules', 'Runbooks', 'Specs', 'Plans', 'ADR', 'Artifacts'];

export function DocsView({
  docs,
  docsLoading,
  docsError,
  selectedDocPath,
  activeDoc,
  docLoading,
  docError,
  issues,
  onSelectDoc,
  onRetryDocs,
  onRetryDoc,
  onOpenIssue,
}: DocsViewProps) {
  const [query, setQuery] = useState('');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    Overview: true,
  });
  const mobileDrawer = useOverlayState();

  const toggleSection = (section: string, currentlyOpen: boolean) => {
    setOpenSections((prev) => ({
      ...prev,
      [section]: !currentlyOpen,
    }));
  };

  const knownIssueIds = useMemo(() => new Set(issues.map((i) => i.id)), [issues]);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter(
      (doc) => {
        const navLabel = getDocNavLabel(doc.path, doc.title).toLowerCase();
        const sectionLabel = (SECTION_LABELS[doc.section] ?? doc.section).toLowerCase();
        return (
          navLabel.includes(q) ||
          doc.title.toLowerCase().includes(q) ||
          doc.path.toLowerCase().includes(q) ||
          sectionLabel.includes(q)
        );
      },
    );
  }, [docs, query]);

  const groupedDocs = useMemo(() => {
    const map = new Map<string, DocSummary[]>();
    for (const sec of SECTION_ORDER) {
      map.set(sec, []);
    }
    for (const doc of filteredDocs) {
      const list = map.get(doc.section) ?? [];
      list.push(doc);
      map.set(doc.section, list);
    }
    return Array.from(map.entries()).filter(([, items]) => items.length > 0);
  }, [filteredDocs]);

  const linkedIssues = useMemo(
    () => issues.filter((issue) => issue.docPath === selectedDocPath),
    [issues, selectedDocPath],
  );

  const renderSidebarContent = (closeOnPick: boolean) => (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div data-tour="docs-filter" className="shrink-0 p-0.5">
        <SearchField.Root
          aria-label="Cari dokumen"
          value={query}
          onChange={setQuery}
          fullWidth
          variant="secondary"
        >
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Cari panduan atau aturan..." />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField.Root>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">

      {docsLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-4 w-24 rounded" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-9 w-full rounded-lg" />
        </div>
      ) : docsError ? (
        <Alert.Root status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Daftar dokumen belum bisa dimuat</Alert.Title>
            <Alert.Description>{docsError}</Alert.Description>
            <div className="mt-2">
              <Button size="sm" variant="secondary" onPress={onRetryDocs}>
                Coba Lagi
              </Button>
            </div>
          </Alert.Content>
        </Alert.Root>
      ) : groupedDocs.length === 0 ? (
        <EmptyState.Root className="rounded-lg border border-separator bg-surface p-4 text-center">
          <p className="text-sm font-medium text-foreground">Tidak ada dokumen yang cocok</p>
          <p className="mt-1 text-xs text-muted">Coba pakai kata kunci lain.</p>
        </EmptyState.Root>
      ) : (
        <nav aria-label="Daftar Dokumen" className="space-y-2">
          {groupedDocs.map(([section, items]) => {
            const hasActiveDoc = items.some((doc) => doc.path === selectedDocPath);
            const isSearching = query.trim().length > 0;
            const isExpanded = isSearching
              ? true
              : (openSections[section] ?? (section === 'Overview' || hasActiveDoc));

            return (
              <div key={section} className="rounded-lg">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleSection(section, isExpanded)}
                  className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold tracking-wide text-muted uppercase transition-colors hover:bg-surface-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <span className="truncate">{SECTION_LABELS[section] ?? section}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-full bg-default px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted tabular-nums">
                      {items.length}
                    </span>
                    <svg
                      viewBox="0 0 16 16"
                      width="14"
                      height="14"
                      aria-hidden="true"
                      className={`transition-transform duration-150 ${isExpanded ? 'rotate-90' : ''}`}
                    >
                      <path
                        d="M6 4l4 4-4 4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </button>
                {isExpanded ? (
                  <ul className="mt-1 space-y-1">
                    {items.map((doc) => {
                      const isActive = doc.path === selectedDocPath;
                      return (
                        <li key={doc.path}>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectDoc(doc.path);
                              if (closeOnPick) mobileDrawer.close();
                            }}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex min-h-11 w-full flex-col items-start rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                              isActive
                                ? 'bg-accent-soft font-medium text-accent-soft-foreground'
                                : 'text-foreground/85 hover:bg-surface-secondary'
                            }`}
                          >
                            <span className="line-clamp-1 text-sm">
                              {getDocNavLabel(doc.path, doc.title)}
                            </span>
                            <span className="line-clamp-1 font-mono text-[11px] text-muted">
                              {doc.path}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </nav>
      )}
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
      {/* Mobile Sidebar Drawer Trigger */}
      <div className="flex min-w-0 items-center justify-between gap-3 lg:hidden">
        <Drawer.Root state={mobileDrawer}>
            <Drawer.Trigger className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-separator bg-surface px-3.5 py-2 text-sm font-medium text-foreground shadow-xs hover:bg-surface-secondary">
              Pilih Docs · {docs.length}
            </Drawer.Trigger>
            <Drawer.Backdrop>
              <Drawer.Content placement="left">
                <Drawer.Dialog className="w-80 max-w-[88vw] p-4">
                  <Drawer.Header className="flex items-center justify-between border-b border-separator pb-3">
                    <Drawer.Heading className="text-base font-semibold">
                      Docs List
                    </Drawer.Heading>
                  <Drawer.CloseTrigger />
                </Drawer.Header>
                <Drawer.Body className="pt-4">{renderSidebarContent(true)}</Drawer.Body>
              </Drawer.Dialog>
            </Drawer.Content>
          </Drawer.Backdrop>
        </Drawer.Root>

        <span className="truncate font-mono text-xs text-muted">{selectedDocPath}</span>
      </div>

      {/* Desktop Left Navigation Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col">
          {renderSidebarContent(false)}
        </div>
      </aside>

      {/* Center Document Canvas */}
      <div className="min-w-0 flex-1">
        {docLoading ? (
          <Card.Root className="border border-separator bg-surface p-6">
            <Card.Content className="space-y-4">
              <Skeleton className="h-5 w-48 rounded" />
              <Skeleton className="h-9 w-3/4 rounded" />
              <Skeleton className="h-4 w-full rounded" />
              <Skeleton className="h-4 w-5/6 rounded" />
              <Skeleton className="h-40 w-full rounded-lg" />
            </Card.Content>
          </Card.Root>
        ) : docError ? (
          <Alert.Root status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>Dokumen belum bisa dimuat</Alert.Title>
              <Alert.Description>Coba lagi sebentar lagi. ({docError})</Alert.Description>
              <div className="mt-3">
                <Button size="sm" variant="secondary" onPress={onRetryDoc}>
                  Coba Lagi
                </Button>
              </div>
            </Alert.Content>
          </Alert.Root>
        ) : activeDoc ? (
          <article className="min-w-0 overflow-hidden break-words rounded-xl border border-separator bg-surface p-4 shadow-xs sm:p-8">
            <header className="mb-6 border-b border-separator pb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>{SECTION_LABELS[activeDoc.section] ?? activeDoc.section}</span>
                <span>/</span>
                <span className="break-all font-mono text-foreground">{activeDoc.path}</span>
                <Chip size="sm" variant="soft" color="default">
                  {activeDoc.path.endsWith('.mdx') ? 'MDX' : 'Markdown'}
                </Chip>
                <time
                  dateTime={activeDoc.updatedAt}
                  title={formatExactDateTime(activeDoc.updatedAt)}
                  className="w-full font-mono tabular-nums sm:ml-auto sm:w-auto"
                >
                  Diperbarui {formatDateTime(activeDoc.updatedAt)}
                </time>
              </div>

              {Object.keys(activeDoc.frontmatter).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.entries(activeDoc.frontmatter).map(([key, val]) => (
                    <Chip key={key} size="sm" variant="soft" color="accent">
                      {key}: {val}
                    </Chip>
                  ))}
                </div>
              )}

              {linkedIssues.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-separator bg-surface-secondary px-3 py-2.5">
                  <span className="text-xs font-medium text-muted">Linked tasks:</span>
                  {linkedIssues.map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => onOpenIssue(issue.id)}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-separator bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
                    >
                      <span className="font-mono font-semibold">{issue.id}</span>
                      <span className="max-w-48 truncate">{issue.title}</span>
                      <Chip size="sm" variant="soft" color={getStatusMeta(issue.status).color}>
                        {getStatusMeta(issue.status).label}
                      </Chip>
                    </button>
                  ))}
                </div>
              )}
            </header>

            <MdxRenderer
              content={activeDoc.content}
              currentDocPath={activeDoc.path}
              knownIssueIds={knownIssueIds}
              onNavigateDoc={onSelectDoc}
              onOpenIssue={onOpenIssue}
            />
          </article>
        ) : (
          <EmptyState.Root className="rounded-xl border border-separator bg-surface p-8 text-center">
            <p className="text-base font-medium text-foreground">Pilih dokumen dulu</p>
            <p className="mt-1 text-sm text-muted">
              Klik salah satu dokumen di sebelah kiri untuk mulai membaca.
            </p>
          </EmptyState.Root>
        )}
      </div>

      {/* Desktop Right Sticky TOC */}
      <aside className="hidden w-56 shrink-0 xl:block">
        {activeDoc && activeDoc.headings.length > 0 && (
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pl-2">
            <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
              On This Page
            </p>
            <ul className="space-y-1 border-l border-separator pl-3">
              {activeDoc.headings.map((heading, idx) => (
                <li key={`${heading.id}-${idx}`}>
                  <a
                    href={`#${heading.id}`}
                    className={`block py-1 text-xs leading-snug text-muted transition-colors hover:text-foreground ${
                      heading.level === 3 ? 'pl-3' : ''
                    }`}
                  >
                    {heading.text}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
