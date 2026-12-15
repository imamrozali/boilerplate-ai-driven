import {
  Alert,
  Button,
  Card,
  Chip,
  EmptyState,
  Label,
  ListBox,
  Select,
  Skeleton,
} from '@heroui/react';
import { useMemo, useState } from 'react';
import type { HarnessIssue, TestRun, WorkspaceRepo } from '../types';
import { formatDateTime, formatDuration, formatExactDateTime } from '../utils';

interface TestRunsViewProps {
  runs: TestRun[];
  issues: HarnessIssue[];
  repos: WorkspaceRepo[];
  loading: boolean;
  error: string | null;
  isRunningVerify: boolean;
  onRetry: () => void;
  onRunVerify: (issueId: string | null, includeE2e: boolean, targetRepo: string) => Promise<void>;
  onOpenIssue: (issueId: string) => void;
}

const GATE_LABELS: Record<string, string> = {
  lint: 'Lint & A11y',
  typecheck: 'Typecheck',
  build: 'Build',
  e2e: 'E2E Test',
  test: 'Tests',
  setup: 'Repo Check',
};

export function TestRunsView({
  runs,
  issues,
  repos,
  loading,
  error,
  isRunningVerify,
  onRetry,
  onRunVerify,
  onOpenIssue,
}: TestRunsViewProps) {
  const [selectedRepo, setSelectedRepo] = useState<string>('web');
  const [selectedIssueId, setSelectedIssueId] = useState<string>('none');
  const [expandedRunIds, setExpandedRunIds] = useState<Record<string, boolean>>({});
  const [runError, setRunError] = useState<string | null>(null);

  const metrics = useMemo(() => {
    if (runs.length === 0) {
      return null;
    }
    const passedCount = runs.filter((r) => r.status === 'passed').length;
    const passRate = Math.round((passedCount / runs.length) * 100);
    const latest = runs[0];
    return {
      total: runs.length,
      passRate,
      latestStatus: latest.status,
      latestDuration: formatDuration(latest.durationMs),
    };
  }, [runs]);

  const handleRunClick = async (includeE2e: boolean) => {
    setRunError(null);
    try {
      await onRunVerify(
        selectedIssueId === 'none' ? null : selectedIssueId,
        includeE2e,
        selectedRepo,
      );
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Tes belum bisa dijalankan.');
    }
  };

  const toggleRun = (runId: string) => {
    setExpandedRunIds((prev) => ({ ...prev, [runId]: !prev[runId] }));
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
      {/* Workspace Repos Overview */}
      {repos.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {repos.map((repo) => (
            <Card.Root
              key={repo.id}
              className="border border-separator bg-surface p-3.5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">{repo.name}</span>
                <Chip size="sm" variant="soft" color={repo.initialized ? 'success' : 'default'}>
                  {repo.initialized ? 'Siap' : 'Kosong'}
                </Chip>
              </div>
              <p className="mt-1 font-mono text-xs text-muted">{repo.path}</p>
            </Card.Root>
          ))}
        </div>
      )}

      {/* Control Bar */}
      <Card.Root className="border border-separator bg-surface p-4 shadow-xs sm:p-5">
        <div className="space-y-4">
          <div className="border-b border-separator/70 pb-3">
            <h2 className="text-lg font-semibold text-foreground">Hasil Tes &amp; Verifikasi</h2>
            <p className="mt-1 text-sm text-muted">
              Jalankan pemeriksaan kode, build produksi, backend tests, atau Playwright E2E
              langsung dari sini.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[12rem_minmax(0,1fr)_auto] lg:items-end">
            <div>
              <Select.Root
                aria-label="Pilih repo target"
                value={selectedRepo}
                onChange={(val) => {
                  if (val) setSelectedRepo(String(val));
                }}
                fullWidth
                variant="secondary"
              >
                <Label className="mb-1.5 block text-xs font-medium text-muted">Target Repo</Label>
                <Select.Trigger className="min-h-11 items-center">
                  <Select.Value className="truncate" />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="web" textValue="main/web">
                      main/web
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                    <ListBox.Item id="backend" textValue="main/backend">
                      main/backend
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  </ListBox>
                </Select.Popover>
              </Select.Root>
            </div>

            <div>
              <Select.Root
                aria-label="Kaitkan ke tugas"
                value={selectedIssueId}
                onChange={(val) => {
                  if (val) setSelectedIssueId(String(val));
                }}
                fullWidth
                variant="secondary"
              >
                <Label className="mb-1.5 block text-xs font-medium text-muted">
                  Kaitkan ke Tugas (Opsional)
                </Label>
                <Select.Trigger className="min-h-11 items-center">
                  <Select.Value className="truncate" />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="none" textValue="Tanpa tugas">
                      Tanpa tugas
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

            <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-1">
              <Button
                variant="secondary"
                isDisabled={isRunningVerify}
                onPress={() => void handleRunClick(false)}
                className="min-h-11 w-full whitespace-nowrap sm:w-auto"
              >
                {isRunningVerify ? 'Sedang berjalan...' : 'Cek Build'}
              </Button>
              {selectedRepo === 'web' && (
                <Button
                  variant="primary"
                  isDisabled={isRunningVerify}
                  onPress={() => void handleRunClick(true)}
                  className="min-h-11 w-full whitespace-nowrap sm:w-auto"
                >
                  {isRunningVerify ? 'Sedang berjalan...' : 'Cek Lengkap + E2E'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card.Root>

      {runError && (
        <Alert.Root status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Tes gagal dijalankan</Alert.Title>
            <Alert.Description>{runError}</Alert.Description>
          </Alert.Content>
        </Alert.Root>
      )}

      {isRunningVerify && (
        <Alert.Root status="accent">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Sedang memeriksa proyek</Alert.Title>
            <Alert.Description>
              Menjalankan pengecekan pada main/{selectedRepo}...
            </Alert.Description>
          </Alert.Content>
        </Alert.Root>
      )}

      {loading ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
          </div>
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      ) : error ? (
        <Alert.Root status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Riwayat tes belum bisa dimuat</Alert.Title>
            <Alert.Description>{error}</Alert.Description>
            <div className="mt-2">
              <Button size="sm" variant="secondary" onPress={onRetry}>
                Coba Lagi
              </Button>
            </div>
          </Alert.Content>
        </Alert.Root>
      ) : !metrics ? (
        <EmptyState.Root className="rounded-xl border border-separator bg-surface p-8 text-center">
          <p className="text-base font-medium text-foreground">Belum ada hasil tes</p>
          <p className="mt-1 text-sm text-muted">
            Klik tombol Cek Build atau Cek Build + E2E di atas untuk menjalankan tes pertama.
          </p>
        </EmptyState.Root>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card.Root className="border border-separator bg-surface p-4 shadow-xs">
              <p className="text-xs text-muted">Total Runs</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
                {metrics.total}
              </p>
            </Card.Root>
            <Card.Root className="border border-separator bg-surface p-4 shadow-xs">
              <p className="text-xs text-muted">Pass Rate</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
                {metrics.passRate}%
              </p>
            </Card.Root>
            <Card.Root className="border border-separator bg-surface p-4 shadow-xs">
              <p className="text-xs text-muted">Last Status</p>
              <div className="mt-2">
                <Chip
                  size="sm"
                  variant="soft"
                  color={metrics.latestStatus === 'passed' ? 'success' : 'danger'}
                >
                  {metrics.latestStatus === 'passed' ? 'Lulus' : 'Gagal'}
                </Chip>
              </div>
            </Card.Root>
            <Card.Root className="border border-separator bg-surface p-4 shadow-xs">
              <p className="text-xs text-muted">Last Duration</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
                {metrics.latestDuration}
              </p>
            </Card.Root>
          </div>

          <ul className="space-y-3">
            {runs.map((run) => {
              const isExpanded = Boolean(expandedRunIds[run.id]);
              return (
                <li key={run.id}>
                  <Card.Root className="border border-separator bg-surface p-4 shadow-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip
                        size="sm"
                        variant="soft"
                        color={run.status === 'passed' ? 'success' : 'danger'}
                      >
                        {run.status === 'passed' ? 'Lulus' : 'Gagal'}
                      </Chip>
                      <span className="font-mono text-sm font-semibold text-foreground">
                        {run.id}
                      </span>
                      {run.repo && (
                        <Chip size="sm" variant="soft" color="default">
                          {run.repo}
                        </Chip>
                      )}
                      <span className="font-mono text-xs text-muted tabular-nums">
                        {formatDuration(run.durationMs)}
                      </span>
                      {run.issueId && (
                        <button
                          type="button"
                          onClick={() => onOpenIssue(run.issueId as string)}
                          className="rounded border border-separator bg-accent-soft px-2 py-0.5 font-mono text-xs font-medium text-accent-soft-foreground hover:bg-accent hover:text-accent-foreground"
                        >
                          {run.issueId}
                        </button>
                      )}
                      <time
                        dateTime={run.timestamp}
                        title={formatExactDateTime(run.timestamp)}
                        className="ml-auto font-mono text-xs text-muted tabular-nums"
                      >
                        {formatDateTime(run.timestamp)}
                      </time>
                    </div>

                    <p className="mt-2 text-sm text-foreground/90">{run.summary}</p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2">
                        {run.gates.map((gate) => (
                          <Chip
                            key={gate.name}
                            size="sm"
                            variant="soft"
                            color={
                              gate.status === 'passed'
                                ? 'success'
                                : gate.status === 'failed'
                                  ? 'danger'
                                  : 'default'
                            }
                          >
                            {GATE_LABELS[gate.name] ?? gate.name} ({formatDuration(gate.durationMs)})
                          </Chip>
                        ))}
                      </div>

                      <Button size="sm" variant="secondary" onPress={() => toggleRun(run.id)}>
                        {isExpanded ? 'Sembunyikan Log' : 'Lihat Detail Log'}
                      </Button>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 space-y-3 border-t border-separator pt-3">
                        {run.gates.map((gate) => (
                          <div key={gate.name}>
                            <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                              <span className="font-semibold text-foreground">
                                $ {gate.command}
                              </span>
                              <span className="text-muted">kode keluar: {gate.exitCode}</span>
                            </div>
                            <pre className="max-h-60 overflow-auto rounded-lg border border-separator bg-surface-secondary p-3 font-mono text-xs leading-relaxed text-foreground">
                              {gate.output || '(tidak ada output)'}
                            </pre>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card.Root>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
