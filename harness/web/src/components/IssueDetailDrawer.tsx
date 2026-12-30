import {
  Alert,
  Button,
  Chip,
  Drawer,
  EmptyState,
  Input,
  Label,
  ListBox,
  Select,
  Tabs,
  TextArea,
  TextField,
} from '@heroui/react';
import { useEffect, useState } from 'react';
import type {
  AddDiscussionPayload,
  DiscussionKind,
  DiscussionRole,
  HarnessIssue,
  IssuePriority,
  IssueRepo,
  IssueStatus,
  TestRun,
  UpdateIssuePayload,
} from '../types';
import {
  formatDateTime,
  formatExactDateTime,
  formatDuration,
  getDiscussionKindMeta,
  getRepoMeta,
  getStatusMeta,
  getTypeMeta,
  ISSUE_PRIORITIES,
  ISSUE_REPOS,
  ISSUE_STATUSES,
  PRIORITY_META,
  REPO_META,
  STATUS_META,
} from '../utils';
import { MdxRenderer } from './MdxRenderer';

interface IssueDetailDrawerProps {
  issue: HarnessIssue | null;
  testRuns: TestRun[];
  knownIssueIds: Set<string>;
  runningVerifyForIssueId: string | null;
  onClose: () => void;
  onUpdateIssue: (issueId: string, payload: UpdateIssuePayload) => Promise<void>;
  onAddDiscussion: (issueId: string, payload: AddDiscussionPayload) => Promise<void>;
  onRunVerifyForIssue: (
    issueId: string,
    includeE2e: boolean,
    targetRepo: string,
  ) => Promise<void>;
  onOpenDoc: (docPath: string) => void;
  onOpenIssue: (issueId: string) => void;
}

const GATE_LABELS: Record<string, string> = {
  typecheck: 'Typecheck',
  build: 'Build',
  e2e: 'E2E Test',
  test: 'Tests',
  setup: 'Repo Check',
};

export function IssueDetailDrawer({
  issue,
  testRuns,
  knownIssueIds,
  runningVerifyForIssueId,
  onClose,
  onUpdateIssue,
  onAddDiscussion,
  onRunVerifyForIssue,
  onOpenDoc,
  onOpenIssue,
}: IssueDetailDrawerProps) {
  const [author, setAuthor] = useState('Product Owner');
  const [role, setRole] = useState<DiscussionRole>('human');
  const [kind, setKind] = useState<DiscussionKind>('comment');
  const [body, setBody] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [expandedRunIds, setExpandedRunIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActionError(null);
    setBody('');
  }, [issue?.id]);

  const linkedRuns = issue
    ? testRuns.filter(
        (run) => run.issueId === issue.id || issue.linkedTestRunIds.includes(run.id),
      )
    : [];

  const currentRepo: IssueRepo = issue?.repo ?? 'web';
  const verifyTargetRepo = currentRepo === 'backend' ? 'backend' : 'web';

  const handleStatusChange = async (value: string | number | null) => {
    if (!issue || !value) return;
    const nextStatus = String(value) as IssueStatus;
    if (nextStatus === issue.status) return;
    setActionError(null);
    try {
      await onUpdateIssue(issue.id, { status: nextStatus });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Status belum bisa diubah.');
    }
  };

  const handlePriorityChange = async (value: string | number | null) => {
    if (!issue || !value) return;
    const nextPriority = String(value) as IssuePriority;
    if (nextPriority === issue.priority) return;
    setActionError(null);
    try {
      await onUpdateIssue(issue.id, { priority: nextPriority });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Prioritas belum bisa diubah.');
    }
  };

  const handleRepoChange = async (value: string | number | null) => {
    if (!issue || !value) return;
    const nextRepo = String(value) as IssueRepo;
    if (nextRepo === currentRepo) return;
    setActionError(null);
    try {
      await onUpdateIssue(issue.id, { repo: nextRepo });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Repo belum bisa diubah.');
    }
  };

  const handleSubmitDiscussion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issue) return;
    const trimmed = body.trim();
    if (!trimmed) {
      setActionError('Tulis isi catatan terlebih dahulu.');
      return;
    }

    setSubmittingComment(true);
    setActionError(null);
    try {
      await onAddDiscussion(issue.id, {
        author: author.trim() || (role === 'ai' ? 'AI Agent' : 'Product Owner'),
        role,
        kind,
        body: trimmed,
      });
      setBody('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Catatan belum bisa disimpan.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const toggleRunDetails = (runId: string) => {
    setExpandedRunIds((prev) => ({ ...prev, [runId]: !prev[runId] }));
  };

  return (
    <Drawer.Root isOpen={issue !== null} onOpenChange={(open) => !open && onClose()}>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog className="w-full max-w-2xl p-0">
            {issue && (
              <div className="flex h-full flex-col">
                <Drawer.Header className="flex items-start justify-between gap-3 border-b border-separator px-4 py-4 sm:px-5">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-muted">{issue.id}</span>
                      <Chip size="sm" variant="soft" color={getTypeMeta(issue.type).color}>
                        {getTypeMeta(issue.type).label}
                      </Chip>
                      <Chip size="sm" variant="soft" color={getRepoMeta(currentRepo).color}>
                        {getRepoMeta(currentRepo).label}
                      </Chip>
                      <Chip size="sm" variant="soft" color={getStatusMeta(issue.status).color}>
                        {getStatusMeta(issue.status).label}
                      </Chip>
                    </div>
                    <Drawer.Heading className="text-base leading-snug font-semibold text-foreground sm:text-lg">
                      {issue.title}
                    </Drawer.Heading>
                  </div>
                  <Drawer.CloseTrigger />
                </Drawer.Header>

                <Drawer.Body className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
                  {actionError && (
                    <Alert.Root status="danger">
                      <Alert.Indicator />
                      <Alert.Content>
                        <Alert.Description>{actionError}</Alert.Description>
                      </Alert.Content>
                    </Alert.Root>
                  )}

                  {/* Metadata Controls */}
                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-separator bg-surface-secondary p-3.5 sm:grid-cols-3">
                    <Select.Root
                      aria-label="Ubah status tugas"
                      value={issue.status}
                      onChange={handleStatusChange}
                      fullWidth
                    >
                      <Label className="mb-1 block text-xs font-medium text-muted">Status</Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {ISSUE_STATUSES.map((status) => (
                            <ListBox.Item
                              key={status}
                              id={status}
                              textValue={STATUS_META[status].label}
                            >
                              {STATUS_META[status].label}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select.Root>

                    <Select.Root
                      aria-label="Ubah prioritas tugas"
                      value={issue.priority}
                      onChange={handlePriorityChange}
                      fullWidth
                    >
                      <Label className="mb-1 block text-xs font-medium text-muted">Priority</Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {ISSUE_PRIORITIES.map((priority) => (
                            <ListBox.Item
                              key={priority}
                              id={priority}
                              textValue={PRIORITY_META[priority].label}
                            >
                              {PRIORITY_META[priority].label}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select.Root>

                    <Select.Root
                      aria-label="Ubah repo tugas"
                      value={currentRepo}
                      onChange={handleRepoChange}
                      fullWidth
                    >
                      <Label className="mb-1 block text-xs font-medium text-muted">Repo</Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {ISSUE_REPOS.map((item) => (
                            <ListBox.Item key={item} id={item} textValue={REPO_META[item].label}>
                              {REPO_META[item].label}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select.Root>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted sm:col-span-3">
                      <span>
                        Assignee: <strong className="text-foreground">{issue.assignee}</strong>
                      </span>
                      <time
                        dateTime={issue.updatedAt}
                        title={formatExactDateTime(issue.updatedAt)}
                        className="font-mono tabular-nums"
                      >
                        Diperbarui {formatDateTime(issue.updatedAt)}
                      </time>
                    </div>

                    {issue.docPath && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-separator pt-2.5 sm:col-span-3">
                        <span className="min-w-0 truncate font-mono text-xs text-muted">
                          Linked doc: {issue.docPath}
                        </span>
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() => {
                            onOpenDoc(issue.docPath as string);
                            onClose();
                          }}
                        >
                          Open
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Inner Tabs */}
                  <Tabs.Root defaultSelectedKey="detail">
                    <Tabs.ListContainer>
                      <Tabs.List aria-label="Detail dan hasil tes tugas" className="gap-1.5 p-1">
                        <Tabs.Tab id="detail" className="h-9 w-auto shrink-0 gap-2 px-4 whitespace-nowrap">
                          <span>Detail & Diskusi</span>
                          <span className="rounded-full bg-default px-2 py-0.5 font-mono text-[11px] leading-none text-muted tabular-nums">
                            {issue.discussions.length}
                          </span>
                          <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="tests" className="h-9 w-auto shrink-0 gap-2 px-4 whitespace-nowrap">
                          <span>Test Runs</span>
                          <span className="rounded-full bg-default px-2 py-0.5 font-mono text-[11px] leading-none text-muted tabular-nums">
                            {linkedRuns.length}
                          </span>
                          <Tabs.Indicator />
                        </Tabs.Tab>
                      </Tabs.List>
                    </Tabs.ListContainer>

                    <Tabs.Panel id="detail" className="space-y-6 pt-4">
                      <div>
                        <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
                          Summary
                        </p>
                        {issue.description ? (
                          <div className="rounded-lg border border-separator bg-surface p-3.5">
                            <MdxRenderer
                              content={issue.description}
                              knownIssueIds={knownIssueIds}
                              onOpenIssue={onOpenIssue}
                            />
                          </div>
                        ) : (
                          <p className="text-sm text-muted">Belum ada ringkasan.</p>
                        )}
                      </div>

                      {issue.labels.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {issue.labels.map((label) => (
                            <Chip key={label} size="sm" variant="soft" color="default">
                              #{label}
                            </Chip>
                          ))}
                        </div>
                      )}

                      {/* Discussion Thread */}
                      <div className="space-y-3 border-t border-separator pt-4">
                        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
                          <span>Diskusi</span>
                          <span className="rounded-full bg-default px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted tabular-nums">
                            {issue.discussions.length}
                          </span>
                        </p>

                        {issue.discussions.length === 0 ? (
                          <EmptyState.Root className="rounded-lg border border-separator bg-surface-secondary p-4 text-center">
                            <p className="text-sm font-medium text-foreground">Belum ada catatan</p>
                            <p className="mt-1 text-xs text-muted">
                              Tulis keputusan atau pertanyaan di bawah.
                            </p>
                          </EmptyState.Root>
                        ) : (
                          <ul className="space-y-3">
                            {issue.discussions.map((item) => (
                              <li
                                key={item.id}
                                className="rounded-lg border border-separator bg-surface p-3.5"
                              >
                                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-semibold text-foreground">{item.author}</span>
                                  <Chip
                                    size="sm"
                                    variant="soft"
                                    color={item.role === 'ai' ? 'accent' : 'default'}
                                  >
                                    {item.role === 'ai' ? 'AI' : 'Tim'}
                                  </Chip>
                                  <Chip
                                    size="sm"
                                    variant="soft"
                                    color={getDiscussionKindMeta(item.kind).color}
                                  >
                                    {getDiscussionKindMeta(item.kind).label}
                                  </Chip>
                                  <time
                                    dateTime={item.createdAt}
                                    title={formatExactDateTime(item.createdAt)}
                                    className="ml-auto font-mono text-[11px] text-muted tabular-nums"
                                  >
                                    {formatDateTime(item.createdAt)}
                                  </time>
                                </div>
                                <MdxRenderer
                                  content={item.body}
                                  knownIssueIds={knownIssueIds}
                                  onOpenIssue={onOpenIssue}
                                />
                              </li>
                            ))}
                          </ul>
                        )}

                        {/* Add Comment Form */}
                        <form
                          onSubmit={handleSubmitDiscussion}
                          className="space-y-3 rounded-xl border border-separator bg-surface-secondary p-3.5"
                        >
                          <p className="text-xs font-semibold text-foreground">Tambah catatan</p>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                            <TextField.Root fullWidth>
                              <Label className="mb-1 block text-xs text-muted">Author</Label>
                              <Input.Root
                                value={author}
                                onChange={(e) => setAuthor(e.target.value)}
                                placeholder="Nama penulis"
                              />
                            </TextField.Root>

                            <Select.Root
                              aria-label="Role"
                              value={role}
                              onChange={(val) => {
                                if (val) setRole(String(val) as DiscussionRole);
                              }}
                              fullWidth
                            >
                              <Label className="mb-1 block text-xs text-muted">Role</Label>
                              <Select.Trigger>
                                <Select.Value />
                                <Select.Indicator />
                              </Select.Trigger>
                              <Select.Popover>
                                <ListBox>
                                  <ListBox.Item id="human" textValue="Team">
                                    Team
                                    <ListBox.ItemIndicator />
                                  </ListBox.Item>
                                  <ListBox.Item id="ai" textValue="AI">
                                    AI
                                    <ListBox.ItemIndicator />
                                  </ListBox.Item>
                                </ListBox>
                              </Select.Popover>
                            </Select.Root>

                            <Select.Root
                              aria-label="Type"
                              value={kind}
                              onChange={(val) => {
                                if (val) setKind(String(val) as DiscussionKind);
                              }}
                              fullWidth
                            >
                              <Label className="mb-1 block text-xs text-muted">Type</Label>
                              <Select.Trigger>
                                <Select.Value />
                                <Select.Indicator />
                              </Select.Trigger>
                              <Select.Popover>
                                <ListBox>
                                  <ListBox.Item id="comment" textValue="Comment">
                                    Comment
                                    <ListBox.ItemIndicator />
                                  </ListBox.Item>
                                  <ListBox.Item id="decision" textValue="Decision">
                                    Decision
                                    <ListBox.ItemIndicator />
                                  </ListBox.Item>
                                  <ListBox.Item id="question" textValue="Question">
                                    Question
                                    <ListBox.ItemIndicator />
                                  </ListBox.Item>
                                </ListBox>
                              </Select.Popover>
                            </Select.Root>
                          </div>

                          <TextField.Root fullWidth>
                            <Label className="mb-1 block text-xs text-muted">Message</Label>
                            <TextArea.Root
                              rows={3}
                              value={body}
                              onChange={(e) => setBody(e.target.value)}
                              placeholder="Tulis catatan, decision, atau pertanyaan di sini..."
                            />
                          </TextField.Root>

                          <div className="flex justify-end">
                            <Button
                              type="submit"
                              variant="primary"
                              size="sm"
                              isDisabled={submittingComment}
                            >
                              {submittingComment ? 'Saving...' : 'Send'}
                            </Button>
                          </div>
                        </form>
                      </div>
                    </Tabs.Panel>

                    <Tabs.Panel id="tests" className="space-y-4 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-separator bg-surface-secondary p-3.5">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            Cek main/{verifyTargetRepo} untuk {issue.id}
                          </p>
                          <p className="text-xs text-muted">
                            Jalankan pengecekan otomatis dan tautkan hasilnya ke tugas ini.
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            isDisabled={runningVerifyForIssueId !== null}
                            onPress={() => onRunVerifyForIssue(issue.id, false, verifyTargetRepo)}
                          >
                            {runningVerifyForIssueId === issue.id ? 'Running...' : 'Run Build'}
                          </Button>
                          {verifyTargetRepo === 'web' && (
                            <Button
                              variant="primary"
                              size="sm"
                              isDisabled={runningVerifyForIssueId !== null}
                              onPress={() => onRunVerifyForIssue(issue.id, true, verifyTargetRepo)}
                            >
                              {runningVerifyForIssueId === issue.id
                                ? 'Running...'
                                : 'Build + E2E'}
                            </Button>
                          )}
                        </div>
                      </div>

                      {linkedRuns.length === 0 ? (
                        <EmptyState.Root className="rounded-lg border border-separator bg-surface p-6 text-center">
                          <p className="text-sm font-medium text-foreground">
                            Belum ada hasil tes untuk tugas ini
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            Klik salah satu tombol tes di atas untuk memeriksa proyek sekarang.
                          </p>
                        </EmptyState.Root>
                      ) : (
                        <ul className="space-y-3">
                          {linkedRuns.map((run) => {
                            const isExpanded = Boolean(expandedRunIds[run.id]);
                            return (
                              <li
                                key={run.id}
                                className="rounded-lg border border-separator bg-surface p-3.5"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <Chip
                                    size="sm"
                                    variant="soft"
                                    color={run.status === 'passed' ? 'success' : 'danger'}
                                  >
                                    {run.status === 'passed' ? 'Lulus' : 'Gagal'}
                                  </Chip>
                                  <span className="font-mono text-xs font-medium text-foreground">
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
                                  <time
                                    dateTime={run.timestamp}
                                    title={formatExactDateTime(run.timestamp)}
                                    className="ml-auto font-mono text-[11px] text-muted tabular-nums"
                                  >
                                    {formatDateTime(run.timestamp)}
                                  </time>
                                </div>
                                <p className="mt-1.5 text-xs text-muted">{run.summary}</p>
                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap gap-1.5">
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
                                        {GATE_LABELS[gate.name] ?? gate.name}:{' '}
                                        {gate.status === 'passed'
                                          ? 'Lulus'
                                          : gate.status === 'failed'
                                            ? 'Gagal'
                                            : 'Dilewati'}
                                      </Chip>
                                    ))}
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onPress={() => toggleRunDetails(run.id)}
                                  >
                                    {isExpanded ? 'Tutup Log' : 'Lihat Log'}
                                  </Button>
                                </div>

                                {isExpanded && (
                                  <div className="mt-3 space-y-2 border-t border-separator pt-3">
                                    {run.gates.map((gate) => (
                                      <div key={gate.name}>
                                        <p className="mb-1 font-mono text-[11px] font-semibold text-foreground">
                                          $ {gate.command} ({formatDuration(gate.durationMs)})
                                        </p>
                                        <pre className="max-h-48 overflow-auto rounded border border-separator bg-surface-secondary p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
                                          {gate.output || '(tidak ada output)'}
                                        </pre>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </Tabs.Panel>
                  </Tabs.Root>
                </Drawer.Body>
              </div>
            )}
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer.Root>
  );
}
