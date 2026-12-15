import type {
  AddDiscussionPayload,
  ArtifactsData,
  CreateArtifactPayload,
  CreateIssuePayload,
  DocDetail,
  DocSummary,
  HarnessArtifact,
  HarnessIssue,
  IssueDiscussion,
  IssuesData,
  TestRun,
  TestRunsData,
  UpdateArtifactPayload,
  UpdateIssuePayload,
  WorkspaceRepo,
} from './types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(payload.error || `Request failed with status ${response.status}`);
  }
  return payload;
}

export interface AuthSessionState {
  required: boolean;
  authenticated: boolean;
}

export async function fetchAuthSession(): Promise<AuthSessionState> {
  return requestJson<AuthSessionState>('/api/harness/auth/session');
}

export async function loginHarness(accessKey: string): Promise<AuthSessionState> {
  return requestJson<AuthSessionState>('/api/harness/auth/login', {
    method: 'POST',
    body: JSON.stringify({ accessKey }),
  });
}

export async function logoutHarness(): Promise<AuthSessionState> {
  return requestJson<AuthSessionState>('/api/harness/auth/logout', {
    method: 'POST',
  });
}

export async function fetchRepos(): Promise<WorkspaceRepo[]> {
  const data = await requestJson<{ repos: WorkspaceRepo[] }>('/api/harness/repos');
  return data.repos;
}

export async function fetchDocs(): Promise<DocSummary[]> {
  const data = await requestJson<{ docs: DocSummary[] }>('/api/harness/docs');
  return data.docs;
}

export async function fetchDoc(docPath: string): Promise<DocDetail> {
  return requestJson<DocDetail>(`/api/harness/doc?path=${encodeURIComponent(docPath)}`);
}

export async function fetchIssues(): Promise<IssuesData> {
  return requestJson<IssuesData>('/api/harness/issues');
}

export async function createIssue(payload: CreateIssuePayload): Promise<{
  issue: HarnessIssue;
  data: IssuesData;
}> {
  return requestJson<{ issue: HarnessIssue; data: IssuesData }>('/api/harness/issues', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateIssue(
  issueId: string,
  payload: UpdateIssuePayload,
): Promise<{ issue: HarnessIssue; data: IssuesData }> {
  return requestJson<{ issue: HarnessIssue; data: IssuesData }>(
    `/api/harness/issues/${encodeURIComponent(issueId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}

export async function addDiscussion(
  issueId: string,
  payload: AddDiscussionPayload,
): Promise<{ discussion: IssueDiscussion; issue: HarnessIssue; data: IssuesData }> {
  return requestJson<{ discussion: IssueDiscussion; issue: HarnessIssue; data: IssuesData }>(
    `/api/harness/issues/${encodeURIComponent(issueId)}/discussions`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function fetchTestRuns(): Promise<TestRunsData> {
  return requestJson<TestRunsData>('/api/harness/test-runs');
}

export async function triggerVerifyRun(
  issueId?: string | null,
  includeE2e = false,
  targetRepo = 'web',
): Promise<{ run: TestRun }> {
  return requestJson<{ run: TestRun }>('/api/harness/test-runs/run', {
    method: 'POST',
    body: JSON.stringify({ issueId: issueId || null, includeE2e, targetRepo }),
  });
}

export async function fetchArtifacts(): Promise<ArtifactsData> {
  return requestJson<ArtifactsData>('/api/harness/artifacts');
}

export async function fetchArtifactDetail(artifactId: string): Promise<{
  artifact: HarnessArtifact;
  content: string;
}> {
  return requestJson<{ artifact: HarnessArtifact; content: string }>(
    `/api/harness/artifact?id=${encodeURIComponent(artifactId)}`,
  );
}

export async function createArtifact(payload: CreateArtifactPayload): Promise<{
  artifact: HarnessArtifact;
  content: string;
  data: ArtifactsData;
}> {
  return requestJson<{ artifact: HarnessArtifact; content: string; data: ArtifactsData }>(
    '/api/harness/artifacts',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function updateArtifact(
  artifactId: string,
  payload: UpdateArtifactPayload,
): Promise<{
  artifact: HarnessArtifact;
  content: string | null;
  data: ArtifactsData;
}> {
  return requestJson<{ artifact: HarnessArtifact; content: string | null; data: ArtifactsData }>(
    `/api/harness/artifacts/${encodeURIComponent(artifactId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}
