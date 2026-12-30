import { Alert, Button, Card, Input, Label, Tabs } from '@heroui/react';
import { Component, useCallback, useEffect, useMemo, useState } from 'react';
import type { ErrorInfo, FormEvent, ReactNode } from 'react';
import {
  addDiscussion,
  createArtifact,
  createIssue,
  fetchArtifacts,
  fetchAuthSession,
  fetchDoc,
  fetchDocs,
  fetchIssues,
  fetchTestRuns,
  loginHarness,
  logoutHarness,
  triggerVerifyRun,
  updateArtifact,
  updateIssue,
} from './api';
import { ArtifactsView } from './components/ArtifactsView';
import { CreateIssueModal } from './components/CreateIssueModal';
import { DocsView } from './components/DocsView';
import { HarnessTour, TOUR_STORAGE_KEY } from './components/HarnessTour';
import { IconButton } from './components/IconButton';
import { IssueDetailDrawer } from './components/IssueDetailDrawer';
import { JiraView } from './components/JiraView';
import { applyTheme, readStoredTheme } from './theme';
import type {
  AddDiscussionPayload,
  CreateArtifactPayload,
  CreateIssuePayload,
  DocDetail,
  DocSummary,
  HarnessArtifact,
  HarnessIssue,
  PortalTab,
  TestRun,
  UpdateArtifactPayload,
  UpdateIssuePayload,
} from './types';

function readInitialUrlState(): { tab: PortalTab; doc: string; issue: string | null } {
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get('tab');
  const tab: PortalTab =
    rawTab === 'jira' || rawTab === 'artifacts'
      ? rawTab
      : 'docs';
  const doc = params.get('doc') || 'AGENTS.md';
  const issue = params.get('issue');
  return { tab, doc, issue };
}

function syncUrlState(tab: PortalTab, doc: string, issueId: string | null) {
  const params = new URLSearchParams(window.location.search);
  params.set('tab', tab);
  if (tab === 'docs') {
    params.set('doc', doc);
  } else {
    params.delete('doc');
  }
  if (issueId) {
    params.set('issue', issueId);
  } else {
    params.delete('issue');
  }
  const nextUrl = `${window.location.pathname}?${params.toString()}`;
  window.history.replaceState(null, '', nextUrl);
}

class PortalErrorBoundary extends Component<
  { children: ReactNode },
  { errorMessage: string | null }
> {
  state = { errorMessage: null as string | null };

  static getDerivedStateFromError(error: Error) {
    return { errorMessage: error.message || 'Terjadi error saat merender tampilan.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('HarnessPortal render error:', error, info);
  }

  render() {
    if (this.state.errorMessage) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-10">
          <Alert.Root status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>Tampilan mengalami error</Alert.Title>
              <Alert.Description>{this.state.errorMessage}</Alert.Description>
              <div className="mt-3">
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    this.setState({ errorMessage: null });
                    window.location.href = '/';
                  }}
                >
                  Muat Ulang Harness
                </Button>
              </div>
            </Alert.Content>
          </Alert.Root>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function HarnessPortal() {
  const initial = useMemo(() => readInitialUrlState(), []);
  const [activeTab, setActiveTab] = useState<PortalTab>(initial.tab);
  const [selectedDocPath, setSelectedDocPath] = useState<string>(initial.doc);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(initial.issue);

  const [isDark, setIsDark] = useState<boolean>(() => readStoredTheme());

  const [docs, setDocs] = useState<DocSummary[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [docsError, setDocsError] = useState<string | null>(null);

  const [activeDoc, setActiveDoc] = useState<DocDetail | null>(null);
  const [docLoading, setDocLoading] = useState(true);
  const [docError, setDocError] = useState<string | null>(null);

  const [issues, setIssues] = useState<HarnessIssue[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [issuesError, setIssuesError] = useState<string | null>(null);

  const [artifacts, setArtifacts] = useState<HarnessArtifact[]>([]);
  const [artifactsLoading, setArtifactsLoading] = useState(true);
  const [artifactsError, setArtifactsError] = useState<string | null>(null);

  const [testRuns, setTestRuns] = useState<TestRun[]>([]);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [runningVerifyForIssueId, setRunningVerifyForIssueId] = useState<string | null>(null);

  const [authStatus, setAuthStatus] = useState<'checking' | 'authenticated' | 'unauthenticated'>(
    'checking',
  );
  const [authRequired, setAuthRequired] = useState(false);
  const [accessKeyInput, setAccessKeyInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    applyTheme(isDark);
  }, [isDark]);

  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    try {
      if (!window.localStorage.getItem(TOUR_STORAGE_KEY)) {
        setIsTourOpen(true);
      }
    } catch {
      // Ignore storage failures
    }
  }, [authStatus]);

  useEffect(() => {
    syncUrlState(activeTab, selectedDocPath, selectedIssueId);
  }, [activeTab, selectedDocPath, selectedIssueId]);

  const loadDocsList = useCallback(async () => {
    setDocsLoading(true);
    setDocsError(null);
    try {
      const list = await fetchDocs();
      setDocs(list);
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : 'Daftar dokumen belum bisa dimuat.');
    } finally {
      setDocsLoading(false);
    }
  }, []);

  const loadSingleDoc = useCallback(async (docPath: string) => {
    setDocLoading(true);
    setDocError(null);
    try {
      const detail = await fetchDoc(docPath);
      setActiveDoc(detail);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Dokumen belum bisa dibuka.');
      setActiveDoc(null);
    } finally {
      setDocLoading(false);
    }
  }, []);

  const loadIssuesData = useCallback(async () => {
    setIssuesLoading(true);
    setIssuesError(null);
    try {
      const data = await fetchIssues();
      setIssues(data.issues);
    } catch (err) {
      setIssuesError(err instanceof Error ? err.message : 'Daftar tugas belum bisa dimuat.');
    } finally {
      setIssuesLoading(false);
    }
  }, []);

  const loadArtifactsData = useCallback(async () => {
    setArtifactsLoading(true);
    setArtifactsError(null);
    try {
      const data = await fetchArtifacts();
      setArtifacts(data.artifacts);
    } catch (err) {
      setArtifactsError(err instanceof Error ? err.message : 'Daftar artifacts belum bisa dimuat.');
    } finally {
      setArtifactsLoading(false);
    }
  }, []);

  const loadTestRunsData = useCallback(async () => {
    try {
      const data = await fetchTestRuns();
      setTestRuns(data.runs);
    } catch {
      // ignore background test-run load errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchAuthSession()
      .then((session) => {
        if (!active) return;
        setAuthRequired(session.required);
        setAuthStatus(session.authenticated ? 'authenticated' : 'unauthenticated');
      })
      .catch(() => {
        if (!active) return;
        setAuthRequired(true);
        setAuthStatus('unauthenticated');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    void loadDocsList();
    void loadIssuesData();
    void loadArtifactsData();
    void loadTestRunsData();
  }, [
    authStatus,
    loadDocsList,
    loadIssuesData,
    loadArtifactsData,
    loadTestRunsData,
  ]);

  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    void loadSingleDoc(selectedDocPath);
  }, [authStatus, selectedDocPath, loadSingleDoc]);

  const handleLoginSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const session = await loginHarness(accessKeyInput);
      setAuthRequired(session.required);
      setAuthStatus(session.authenticated ? 'authenticated' : 'unauthenticated');
      setAccessKeyInput('');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Kunci akses belum cocok. Periksa kembali lalu coba lagi.',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutHarness().catch(() => {});
    setAuthStatus('unauthenticated');
  };

  const knownIssueIds = useMemo(() => new Set(issues.map((i) => i.id)), [issues]);
  const selectedIssue = useMemo(
    () => issues.find((issue) => issue.id === selectedIssueId) ?? null,
    [issues, selectedIssueId],
  );

  const handleSelectDoc = (docPath: string) => {
    setSelectedDocPath(docPath);
    setActiveTab('docs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateIssue = async (payload: CreateIssuePayload) => {
    const res = await createIssue(payload);
    setIssues(res.data.issues);
    setSelectedIssueId(res.issue.id);
  };

  const handleUpdateIssue = async (issueId: string, payload: UpdateIssuePayload) => {
    const res = await updateIssue(issueId, payload);
    setIssues(res.data.issues);
  };

  const handleAddDiscussion = async (issueId: string, payload: AddDiscussionPayload) => {
    const res = await addDiscussion(issueId, payload);
    setIssues(res.data.issues);
  };

  const handleCreateArtifact = async (payload: CreateArtifactPayload) => {
    const res = await createArtifact(payload);
    setArtifacts(res.data.artifacts);
  };

  const handleUpdateArtifact = async (artifactId: string, payload: UpdateArtifactPayload) => {
    const res = await updateArtifact(artifactId, payload);
    setArtifacts(res.data.artifacts);
  };

  const handleRunVerify = async (
    issueId: string | null,
    includeE2e = false,
    targetRepo = 'web',
  ) => {
    setRunningVerifyForIssueId(issueId);
    try {
      await triggerVerifyRun(issueId, includeE2e, targetRepo);
      await Promise.all([loadTestRunsData(), loadIssuesData()]);
    } finally {
      setRunningVerifyForIssueId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background text-foreground">
      {/* Top Workspace Header */}
      <header className="sticky top-0 z-30 border-b border-separator bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:flex-nowrap">
          <div data-tour="header-brand" className="flex items-center gap-2.5 sm:gap-3">
            <img
              src="/favicon.svg"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-lg border border-separator"
            />
            <div>
              <h1 className="text-sm font-semibold leading-none text-foreground sm:text-base">
                AI Harness
              </h1>
              <p className="mt-1 hidden text-xs text-muted xl:block">
                Docs, tasks, artifacts, dan test runs multi-repo
              </p>
            </div>
          </div>

          <div className="order-3 w-full lg:order-2 lg:w-auto">
            {/* Mobile flex-wrap navigation grid (prevents clipped/scrolled tabs on 375px) */}
            <nav
              aria-label="Menu utama Harness"
              className="flex flex-wrap gap-1.5 rounded-xl border border-separator bg-surface-secondary p-1 sm:hidden"
            >
              {(
                [
                  { id: 'docs', label: 'Panduan', count: docs.length },
                  { id: 'jira', label: 'Tugas', count: issues.length },
                  { id: 'artifacts', label: 'Prototipe', count: artifacts.length },
                ] as const
              ).map((item) => {
                const isSelected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-tour={`tab-${item.id}`}
                    onClick={() => setActiveTab(item.id)}
                    aria-current={isSelected ? 'page' : undefined}
                    className={`flex min-h-10 min-w-[100px] flex-1 items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'bg-surface text-foreground shadow-xs'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    <span className="rounded-full bg-default px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted tabular-nums">
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Desktop / Tablet HeroUI Tabs */}
            <div className="hidden sm:block">
              <Tabs.Root
                selectedKey={activeTab}
                onSelectionChange={(key) => setActiveTab(String(key) as PortalTab)}
              >
                <Tabs.ListContainer>
                  <Tabs.List aria-label="Menu utama Harness" className="gap-1 p-1">
                    <Tabs.Tab
                      id="docs"
                      data-tour="tab-docs"
                      className="h-9 w-auto shrink-0 gap-2 px-3.5 whitespace-nowrap"
                    >
                      <span>Panduan</span>
                      <span className="rounded-full bg-default px-2 py-0.5 font-mono text-[11px] leading-none text-muted tabular-nums">
                        {docs.length}
                      </span>
                      <Tabs.Indicator />
                    </Tabs.Tab>
                    <Tabs.Tab
                      id="jira"
                      data-tour="tab-jira"
                      className="h-9 w-auto shrink-0 gap-2 px-3.5 whitespace-nowrap"
                    >
                      <span>Tugas</span>
                      <span className="rounded-full bg-default px-2 py-0.5 font-mono text-[11px] leading-none text-muted tabular-nums">
                        {issues.length}
                      </span>
                      <Tabs.Indicator />
                    </Tabs.Tab>
                    <Tabs.Tab
                      id="artifacts"
                      data-tour="tab-artifacts"
                      className="h-9 w-auto shrink-0 gap-2 px-3.5 whitespace-nowrap"
                    >
                      <span>Prototipe</span>
                      <span className="rounded-full bg-default px-2 py-0.5 font-mono text-[11px] leading-none text-muted tabular-nums">
                        {artifacts.length}
                      </span>
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  </Tabs.List>
                </Tabs.ListContainer>
              </Tabs.Root>
            </div>
          </div>

          <div data-tour="header-actions" className="order-2 flex items-center gap-1 lg:order-3">
            <Button
              size="sm"
              variant="ghost"
              onPress={() => setIsTourOpen(true)}
              aria-label="Mulai tour panduan portal"
              className="h-9 min-h-9 px-2.5 text-xs font-medium text-muted hover:text-foreground"
            >
              Tour
            </Button>

            <IconButton
              icon="refresh"
              label="Segarkan data"
              onClick={() => {
                void loadDocsList();
                void loadSingleDoc(selectedDocPath);
                void loadIssuesData();
                void loadArtifactsData();
                void loadTestRunsData();
              }}
            />

            <IconButton
              icon={isDark ? 'sun' : 'moon'}
              label={isDark ? 'Gunakan mode terang' : 'Gunakan mode gelap'}
              onClick={() => setIsDark((current) => !current)}
            />

            {authRequired && authStatus === 'authenticated' && (
              <IconButton
                icon="signOut"
                label="Keluar"
                onClick={() => void handleLogout()}
              />
            )}
          </div>
        </div>
      </header>

      <main className="min-w-0 flex-1">
        <PortalErrorBoundary>
          {authStatus === 'checking' ? (
            <div
              role="status"
              aria-live="polite"
              className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-background/95 px-4 backdrop-blur-sm"
            >
              <img
                src="/favicon.svg"
                alt=""
                width={48}
                height={48}
                className="harness-logo-pulse h-12 w-12 rounded-xl border border-separator shadow-xs"
              />
              <div className="text-center">
                <p className="text-sm font-semibold text-foreground">AI Harness</p>
                <p className="mt-0.5 text-xs text-muted">Memeriksa sesi...</p>
              </div>
            </div>
          ) : authStatus === 'unauthenticated' ? (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/90 px-4 backdrop-blur-md">
              <div className="harness-overlay-enter w-full max-w-md">
                <Card.Root className="border border-separator bg-surface p-6 shadow-lg">
                  <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
                    <div className="flex items-center gap-3">
                      <img
                        src="/favicon.svg"
                        alt=""
                        width={40}
                        height={40}
                        className="h-10 w-10 shrink-0 rounded-xl border border-separator"
                      />
                      <div>
                        <h2 className="text-lg font-semibold leading-tight text-foreground">
                          Masuk ke AI Harness
                        </h2>
                        <p className="text-xs text-muted">Muhammad Imam Rozali · Boilerplate</p>
                      </div>
                    </div>

                    <p className="text-sm text-muted">
                      Portal ini dilindungi kunci akses agar dokumen internal, tugas, dan hasil tes
                      tidak terbuka untuk publik.
                    </p>

                  {authError && (
                    <Alert.Root status="danger" role="alert">
                      <Alert.Indicator />
                      <Alert.Content>
                        <Alert.Title>Akses ditolak</Alert.Title>
                        <Alert.Description>{authError}</Alert.Description>
                      </Alert.Content>
                    </Alert.Root>
                  )}

                  <div>
                    <Label
                      htmlFor="harness-access-key"
                      className="mb-1.5 block text-xs font-medium text-muted"
                    >
                      Kunci Akses (HARNESS_ACCESS_KEY)
                    </Label>
                    <Input
                      id="harness-access-key"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={accessKeyInput}
                      onChange={(e) => setAccessKeyInput(e.target.value)}
                      placeholder="Masukkan kunci akses..."
                      className="min-h-11 w-full"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    isDisabled={isSigningIn || !accessKeyInput.trim()}
                    className="min-h-11 w-full"
                  >
                    {isSigningIn ? 'Memeriksa...' : 'Masuk ke Harness'}
                  </Button>
                </form>
              </Card.Root>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'docs' && (
          <DocsView
            docs={docs}
            docsLoading={docsLoading}
            docsError={docsError}
            selectedDocPath={selectedDocPath}
            activeDoc={activeDoc}
            docLoading={docLoading}
            docError={docError}
            issues={issues}
            onSelectDoc={handleSelectDoc}
            onRetryDocs={loadDocsList}
            onRetryDoc={() => void loadSingleDoc(selectedDocPath)}
            onOpenIssue={(issueId) => setSelectedIssueId(issueId)}
          />
        )}

        {activeTab === 'jira' && (
          <JiraView
            issues={issues}
            testRuns={testRuns}
            loading={issuesLoading}
            error={issuesError}
            onRetry={loadIssuesData}
            onSelectIssue={(issueId) => setSelectedIssueId(issueId)}
            onOpenCreateModal={() => setIsCreateModalOpen(true)}
            onOpenDoc={handleSelectDoc}
          />
        )}

        {activeTab === 'artifacts' && (
          <ArtifactsView
            artifacts={artifacts}
            issues={issues}
            loading={artifactsLoading}
            error={artifactsError}
            isDark={isDark}
            onRetry={loadArtifactsData}
            onCreateArtifact={handleCreateArtifact}
            onUpdateArtifact={handleUpdateArtifact}
            onOpenIssue={(issueId) => setSelectedIssueId(issueId)}
          />
        )}
            </>
          )}
        </PortalErrorBoundary>
      </main>

      <footer className="border-t border-separator/70 bg-surface/60 px-4 py-4 text-center text-xs text-muted sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-1 sm:flex-row">
          <span>AI Harness Portal</span>
          <span>
            Author: <strong className="font-medium text-foreground">Muhammad Imam Rozali</strong> (
            <a
              href="mailto:muh.imamrozali@gmail.com"
              className="underline decoration-separator underline-offset-2 hover:text-foreground"
            >
              muh.imamrozali@gmail.com
            </a>
            )
          </span>
        </div>
      </footer>

      <IssueDetailDrawer
        issue={selectedIssue}
        testRuns={testRuns}
        knownIssueIds={knownIssueIds}
        runningVerifyForIssueId={runningVerifyForIssueId}
        onClose={() => setSelectedIssueId(null)}
        onUpdateIssue={handleUpdateIssue}
        onAddDiscussion={handleAddDiscussion}
        onRunVerifyForIssue={(issueId, includeE2e, targetRepo) =>
          handleRunVerify(issueId, includeE2e, targetRepo)
        }
        onOpenDoc={handleSelectDoc}
        onOpenIssue={(issueId) => setSelectedIssueId(issueId)}
      />

      <CreateIssueModal
        isOpen={isCreateModalOpen}
        docs={docs}
        onClose={() => setIsCreateModalOpen(false)}
        onCreateIssue={handleCreateIssue}
      />

      <HarnessTour
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
        onSelectTab={setActiveTab}
        previewUrl={(() => {
          const target = artifacts.find((a) => a.type === 'html' || a.type === 'svg');
          if (!target) return null;
          return `/api/harness/artifact-preview/${encodeURIComponent(target.file)}?theme=${
            isDark ? 'dark' : 'light'
          }&mode=canvas&tour=1`;
        })()}
      />
    </div>
  );
}
