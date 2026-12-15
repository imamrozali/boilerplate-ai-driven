import {
  Alert,
  Button,
  Card,
  Chip,
  EmptyState,
  Label,
  ListBox,
  SearchField,
  Select,
  Skeleton,
} from '@heroui/react';
import { useMemo, useState } from 'react';
import type { HarnessIssue, IssueRepo, IssueStatus, IssueType, TestRun } from '../types';
import {
  getPriorityMeta,
  getRepoMeta,
  getStatusMeta,
  getTypeMeta,
  ISSUE_REPOS,
  ISSUE_STATUSES,
  ISSUE_TYPES,
  REPO_META,
  STATUS_META,
  TYPE_META,
} from '../utils';

interface JiraViewProps {
  issues: HarnessIssue[];
  testRuns: TestRun[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectIssue: (issueId: string) => void;
  onOpenCreateModal: () => void;
  onOpenDoc: (docPath: string) => void;
}

export function JiraView({
  issues,
  testRuns,
  loading,
  error,
  onRetry,
  onSelectIssue,
  onOpenCreateModal,
  onOpenDoc,
}: JiraViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<IssueType | 'all'>('all');
  const [repoFilter, setRepoFilter] = useState<IssueRepo | 'all'>('all');
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');

  const latestRunByIssue = useMemo(() => {
    const map = new Map<string, TestRun>();
    for (const run of testRuns) {
      if (run.issueId && !map.has(run.issueId)) {
        map.set(run.issueId, run);
      }
    }
    for (const issue of issues) {
      if (!map.has(issue.id) && issue.linkedTestRunIds.length > 0) {
        const matched = testRuns.find((r) => issue.linkedTestRunIds.includes(r.id));
        if (matched) {
          map.set(issue.id, matched);
        }
      }
    }
    return map;
  }, [issues, testRuns]);

  const typeCounts = useMemo(() => {
    const counts: Record<IssueType, number> = {
      task: 0,
      spec: 0,
      bug: 0,
      decision: 0,
    };
    for (const issue of issues) {
      counts[issue.type] = (counts[issue.type] ?? 0) + 1;
    }
    return counts;
  }, [issues]);

  const repoCounts = useMemo(() => {
    const counts: Record<IssueRepo, number> = {
      web: 0,
      backend: 0,
      harness: 0,
    };
    for (const issue of issues) {
      const r: IssueRepo = issue.repo ?? 'web';
      counts[r] = (counts[r] ?? 0) + 1;
    }
    return counts;
  }, [issues]);

  const filteredIssues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return issues.filter((issue) => {
      const issueRepo: IssueRepo = issue.repo ?? 'web';
      if (typeFilter !== 'all' && issue.type !== typeFilter) {
        return false;
      }
      if (repoFilter !== 'all' && issueRepo !== repoFilter) {
        return false;
      }
      if (!q) return true;
      return (
        issue.id.toLowerCase().includes(q) ||
        issue.title.toLowerCase().includes(q) ||
        issue.assignee.toLowerCase().includes(q) ||
        issueRepo.toLowerCase().includes(q) ||
        issue.labels.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [issues, query, typeFilter, repoFilter]);

  const issuesByStatus = useMemo(() => {
    const map = new Map<IssueStatus, HarnessIssue[]>();
    for (const status of ISSUE_STATUSES) {
      map.set(status, []);
    }
    for (const issue of filteredIssues) {
      const bucket = map.get(issue.status);
      if (bucket) {
        bucket.push(issue);
      }
    }
    return map;
  }, [filteredIssues]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 px-4 py-4 sm:space-y-5 sm:px-6 sm:py-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-separator bg-surface p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="w-full lg:max-w-xs">
            <SearchField.Root
              aria-label="Cari tugas"
              value={query}
              onChange={setQuery}
              fullWidth
              variant="secondary"
            >
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="Cari tugas..." />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField.Root>
          </div>

          <div className="flex items-center justify-between gap-2 lg:justify-end">
            <div className="inline-flex rounded-lg border border-separator bg-surface-secondary p-0.5">
              <Button
                size="sm"
                variant={viewMode === 'board' ? 'secondary' : 'ghost'}
                onPress={() => setViewMode('board')}
                className="min-h-9 px-3"
              >
                Board
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                onPress={() => setViewMode('list')}
                className="min-h-9 px-3"
              >
                List
              </Button>
            </div>

            <Button variant="primary" size="sm" onPress={onOpenCreateModal} className="min-h-10 px-3.5">
              + Tugas Baru
            </Button>
          </div>
        </div>

        {/* Mobile Compact Filters */}
        <div className="grid grid-cols-2 gap-2 border-t border-separator/70 pt-3 sm:hidden">
          <Select.Root
            aria-label="Filter jenis tugas"
            value={typeFilter}
            onChange={(val) => {
              if (val) setTypeFilter(String(val) as IssueType | 'all');
            }}
            fullWidth
          >
            <Label className="mb-1 block text-[11px] font-medium text-muted">Type</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id="all" textValue={`All (${issues.length})`}>
                  All ({issues.length})
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {ISSUE_TYPES.map((type) => (
                  <ListBox.Item
                    key={type}
                    id={type}
                    textValue={`${TYPE_META[type].label} (${typeCounts[type]})`}
                  >
                    {TYPE_META[type].label} ({typeCounts[type]})
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select.Root>

          <Select.Root
            aria-label="Filter repo"
            value={repoFilter}
            onChange={(val) => {
              if (val) setRepoFilter(String(val) as IssueRepo | 'all');
            }}
            fullWidth
          >
            <Label className="mb-1 block text-[11px] font-medium text-muted">Repo</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id="all" textValue={`All (${issues.length})`}>
                  All ({issues.length})
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {ISSUE_REPOS.map((repo) => (
                  <ListBox.Item
                    key={repo}
                    id={repo}
                    textValue={`${REPO_META[repo].label} (${repoCounts[repo]})`}
                  >
                    {REPO_META[repo].label} ({repoCounts[repo]})
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select.Root>
        </div>

        {/* Desktop Filter Pills */}
        <div className="hidden flex-wrap items-center justify-between gap-2 border-t border-separator/70 pt-3 sm:flex">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter jenis tugas"
          >
            <Button
              size="sm"
              variant={typeFilter === 'all' ? 'primary' : 'ghost'}
              onPress={() => setTypeFilter('all')}
              className="gap-1.5"
            >
              <span>All</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums ${
                  typeFilter === 'all'
                    ? 'bg-white/20 text-accent-foreground'
                    : 'bg-default text-muted'
                }`}
              >
                {issues.length}
              </span>
            </Button>
            {ISSUE_TYPES.map((type) => (
              <Button
                key={type}
                size="sm"
                variant={typeFilter === type ? 'primary' : 'ghost'}
                onPress={() => setTypeFilter(type)}
                className="gap-1.5"
              >
                <span>{TYPE_META[type].label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums ${
                    typeFilter === type
                      ? 'bg-white/20 text-accent-foreground'
                      : 'bg-default text-muted'
                  }`}
                >
                  {typeCounts[type]}
                </span>
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter repo">
            <span className="mr-1 text-xs text-muted">Repo:</span>
            <Button
              size="sm"
              variant={repoFilter === 'all' ? 'secondary' : 'ghost'}
              onPress={() => setRepoFilter('all')}
              className="gap-1.5"
            >
              <span>All</span>
              <span className="rounded-full bg-default px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted tabular-nums">
                {issues.length}
              </span>
            </Button>
            {ISSUE_REPOS.map((repo) => (
              <Button
                key={repo}
                size="sm"
                variant={repoFilter === repo ? 'secondary' : 'ghost'}
                onPress={() => setRepoFilter(repo)}
                className="gap-1.5"
              >
                <span>{REPO_META[repo].label}</span>
                <span className="rounded-full bg-default px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted tabular-nums">
                  {repoCounts[repo]}
                </span>
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {ISSUE_STATUSES.map((status) => (
            <div key={status} className="space-y-3 rounded-xl border border-separator bg-surface p-3">
              <Skeleton className="h-5 w-24 rounded" />
              <Skeleton className="h-28 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : error ? (
        <Alert.Root status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Daftar tugas belum bisa dimuat</Alert.Title>
            <Alert.Description>{error}</Alert.Description>
            <div className="mt-2">
              <Button size="sm" variant="secondary" onPress={onRetry}>
                Coba Lagi
              </Button>
            </div>
          </Alert.Content>
        </Alert.Root>
      ) : filteredIssues.length === 0 ? (
        <EmptyState.Root className="rounded-xl border border-separator bg-surface p-8 text-center">
          <p className="text-base font-medium text-foreground">Tidak ada tugas yang cocok</p>
          <p className="mt-1 text-sm text-muted">
            Coba kata kunci lain, hapus filter, atau buat tugas baru.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {(query || typeFilter !== 'all' || repoFilter !== 'all') && (
              <Button
                size="sm"
                variant="secondary"
                onPress={() => {
                  setQuery('');
                  setTypeFilter('all');
                  setRepoFilter('all');
                }}
              >
                Hapus Filter
              </Button>
            )}
            <Button size="sm" variant="primary" onPress={onOpenCreateModal}>
              Buat Tugas Baru
            </Button>
          </div>
        </EmptyState.Root>
      ) : viewMode === 'board' ? (
        <div className="overflow-x-auto pb-2 snap-x snap-mandatory">
          <div className="grid grid-flow-col auto-cols-[276px] gap-3 lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-6">
            {ISSUE_STATUSES.map((status) => {
              const colIssues = issuesByStatus.get(status) ?? [];
              const statusMeta = STATUS_META[status];
              return (
                <section
                  key={status}
                  aria-label={`Kolom ${statusMeta.label}`}
                  className="flex min-h-[20rem] snap-start flex-col rounded-xl border border-separator bg-surface-secondary/60 p-2.5"
                >
                  <header className="mb-2.5 flex items-center justify-between px-1">
                    <Chip size="sm" variant="soft" color={statusMeta.color}>
                      {statusMeta.label}
                    </Chip>
                    <span className="font-mono text-xs font-medium text-muted tabular-nums">
                      {colIssues.length}
                    </span>
                  </header>

                  <div className="flex flex-1 flex-col gap-2.5">
                    {colIssues.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-separator p-4 text-center text-xs text-muted">
                        Kosong
                      </div>
                    ) : (
                      colIssues.map((issue) => {
                        const latestRun = latestRunByIssue.get(issue.id);
                        const issueRepo: IssueRepo = issue.repo ?? 'web';
                        return (
                          <Card.Root
                            key={issue.id}
                            className="border border-separator bg-surface p-0 shadow-xs transition-colors hover:border-accent"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectIssue(issue.id)}
                              className="flex w-full flex-col gap-2 p-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs font-semibold text-muted">
                                  {issue.id}
                                </span>
                                <Chip
                                  size="sm"
                                  variant="soft"
                                  color={getPriorityMeta(issue.priority).color}
                                >
                                  {getPriorityMeta(issue.priority).label}
                                </Chip>
                              </div>

                              <p className="line-clamp-2 text-sm leading-snug font-medium text-foreground">
                                {issue.title}
                              </p>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <Chip size="sm" variant="soft" color={getTypeMeta(issue.type).color}>
                                  {getTypeMeta(issue.type).label}
                                </Chip>
                                <Chip size="sm" variant="soft" color={getRepoMeta(issueRepo).color}>
                                  {getRepoMeta(issueRepo).label}
                                </Chip>
                                {latestRun && (
                                  <Chip
                                    size="sm"
                                    variant="soft"
                                    color={latestRun.status === 'passed' ? 'success' : 'danger'}
                                  >
                                    {latestRun.status === 'passed' ? 'Lulus' : 'Gagal'}
                                  </Chip>
                                )}
                              </div>

                              <div className="flex items-center justify-between gap-2 border-t border-separator/70 pt-2 text-[11px] text-muted">
                                <span className="truncate">{issue.assignee}</span>
                                <span className="shrink-0 font-mono tabular-nums">
                                  {issue.discussions.length} notes
                                </span>
                              </div>
                            </button>
                          </Card.Root>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {/* Mobile List Cards */}
          <ul className="space-y-2.5 md:hidden">
            {filteredIssues.map((issue) => {
              const latestRun = latestRunByIssue.get(issue.id);
              const issueRepo: IssueRepo = issue.repo ?? 'web';
              return (
                <li key={issue.id}>
                  <Card.Root className="border border-separator bg-surface p-0 shadow-xs">
                    <button
                      type="button"
                      onClick={() => onSelectIssue(issue.id)}
                      className="flex w-full flex-col gap-2.5 p-3.5 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-accent">
                          {issue.id}
                        </span>
                        <Chip size="sm" variant="soft" color={getStatusMeta(issue.status).color}>
                          {getStatusMeta(issue.status).label}
                        </Chip>
                      </div>
                      <p className="text-sm font-medium text-foreground">{issue.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Chip size="sm" variant="soft" color={getTypeMeta(issue.type).color}>
                          {getTypeMeta(issue.type).label}
                        </Chip>
                        <Chip size="sm" variant="soft" color={getRepoMeta(issueRepo).color}>
                          {getRepoMeta(issueRepo).label}
                        </Chip>
                        <Chip size="sm" variant="soft" color={getPriorityMeta(issue.priority).color}>
                          {getPriorityMeta(issue.priority).label}
                        </Chip>
                        {latestRun && (
                          <Chip
                            size="sm"
                            variant="soft"
                            color={latestRun.status === 'passed' ? 'success' : 'danger'}
                          >
                            {latestRun.status === 'passed' ? 'Lulus' : 'Gagal'}
                          </Chip>
                        )}
                      </div>
                    </button>
                  </Card.Root>
                </li>
              );
            })}
          </ul>

          {/* Desktop List Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-separator bg-surface shadow-xs md:block">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead className="border-b border-separator bg-surface-secondary text-xs text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Key</th>
                  <th className="px-4 py-3 font-semibold">Title</th>
                  <th className="px-4 py-3 font-semibold">Repo</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Docs</th>
                  <th className="px-4 py-3 font-semibold">Notes</th>
                  <th className="px-4 py-3 font-semibold">Test</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-separator/70">
                {filteredIssues.map((issue) => {
                  const latestRun = latestRunByIssue.get(issue.id);
                  const issueRepo: IssueRepo = issue.repo ?? 'web';
                  return (
                    <tr key={issue.id} className="transition-colors hover:bg-surface-secondary/60">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-muted">
                        <button
                          type="button"
                          onClick={() => onSelectIssue(issue.id)}
                          className="text-accent hover:underline"
                        >
                          {issue.id}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onSelectIssue(issue.id)}
                          className="text-left font-medium text-foreground hover:text-accent"
                        >
                          {issue.title}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <Chip size="sm" variant="soft" color={getRepoMeta(issueRepo).color}>
                          {getRepoMeta(issueRepo).label}
                        </Chip>
                      </td>
                      <td className="px-4 py-3">
                        <Chip size="sm" variant="soft" color={getTypeMeta(issue.type).color}>
                          {getTypeMeta(issue.type).label}
                        </Chip>
                      </td>
                      <td className="px-4 py-3">
                        <Chip size="sm" variant="soft" color={getStatusMeta(issue.status).color}>
                          {getStatusMeta(issue.status).label}
                        </Chip>
                      </td>
                      <td className="px-4 py-3">
                        <Chip size="sm" variant="soft" color={getPriorityMeta(issue.priority).color}>
                          {getPriorityMeta(issue.priority).label}
                        </Chip>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {issue.docPath ? (
                          <button
                            type="button"
                            onClick={() => onOpenDoc(issue.docPath as string)}
                            className="max-w-44 truncate text-accent hover:underline"
                          >
                            {issue.docPath}
                          </button>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted tabular-nums">
                        {issue.discussions.length}
                      </td>
                      <td className="px-4 py-3">
                        {latestRun ? (
                          <Chip
                            size="sm"
                            variant="soft"
                            color={latestRun.status === 'passed' ? 'success' : 'danger'}
                          >
                            {latestRun.status === 'passed' ? 'Lulus' : 'Gagal'}
                          </Chip>
                        ) : (
                          <span className="text-xs text-muted">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
