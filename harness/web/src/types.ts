export type PortalTab = 'docs' | 'jira' | 'artifacts' | 'tests';

export type ArtifactType = 'html' | 'svg' | 'mermaid' | 'markdown' | 'code';
export type ArtifactStatus = 'draft' | 'in_review' | 'approved' | 'archived';

export type IssueType = 'task' | 'spec' | 'bug' | 'decision';
export type IssueStatus = 'backlog' | 'ready' | 'in_progress' | 'in_review' | 'done' | 'blocked';
export type IssuePriority = 'high' | 'medium' | 'low';
export type IssueRepo = 'web' | 'backend' | 'harness';
export type DiscussionRole = 'human' | 'ai';
export type DiscussionKind = 'comment' | 'decision' | 'question';

export interface WorkspaceRepo {
  id: string;
  name: string;
  path: string;
  kind: 'node' | 'go' | 'python' | 'rust' | 'placeholder';
  initialized: boolean;
}

export interface DocHeading {
  id: string;
  text: string;
  level: number;
}

export interface DocSummary {
  path: string;
  title: string;
  section: string;
  excerpt: string;
  updatedAt: string;
  frontmatter: Record<string, string>;
}

export interface DocDetail {
  path: string;
  title: string;
  section: string;
  frontmatter: Record<string, string>;
  content: string;
  headings: DocHeading[];
  updatedAt: string;
}

export interface IssueDiscussion {
  id: string;
  author: string;
  role: DiscussionRole;
  kind: DiscussionKind;
  body: string;
  createdAt: string;
}

export interface HarnessIssue {
  id: string;
  title: string;
  description: string;
  type: IssueType;
  status: IssueStatus;
  priority: IssuePriority;
  repo?: IssueRepo;
  assignee: string;
  docPath: string | null;
  labels: string[];
  createdAt: string;
  updatedAt: string;
  discussions: IssueDiscussion[];
  linkedTestRunIds: string[];
}

export interface IssuesData {
  projectKey: string;
  nextNumber: number;
  issues: HarnessIssue[];
}

export interface CreateIssuePayload {
  title: string;
  description: string;
  type: IssueType;
  status: IssueStatus;
  priority: IssuePriority;
  repo: IssueRepo;
  assignee: string;
  docPath: string | null;
  labels: string[];
}

export interface UpdateIssuePayload {
  title?: string;
  description?: string;
  type?: IssueType;
  status?: IssueStatus;
  priority?: IssuePriority;
  repo?: IssueRepo;
  assignee?: string;
  docPath?: string | null;
  labels?: string[];
  linkedTestRunIds?: string[];
}

export interface AddDiscussionPayload {
  author: string;
  role: DiscussionRole;
  kind: DiscussionKind;
  body: string;
}

export interface TestGateResult {
  name: string;
  command: string;
  status: 'passed' | 'failed' | 'skipped';
  exitCode: number;
  durationMs: number;
  output: string;
}

export interface TestRun {
  id: string;
  timestamp: string;
  repo?: string;
  command: string;
  status: 'passed' | 'failed';
  durationMs: number;
  issueId: string | null;
  summary: string;
  gates: TestGateResult[];
}

export interface TestRunsData {
  runs: TestRun[];
}

export interface HarnessArtifact {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: ArtifactType;
  status?: ArtifactStatus;
  file: string;
  repo?: IssueRepo;
  author: string;
  version: number;
  issueId: string | null;
  createdAt?: string;
  updatedAt: string;
}

export interface ArtifactsData {
  artifacts: HarnessArtifact[];
}

export interface CreateArtifactPayload {
  title: string;
  slug: string;
  description: string;
  type: ArtifactType;
  status?: ArtifactStatus;
  repo: IssueRepo;
  author: string;
  issueId: string | null;
  content?: string;
}

export interface UpdateArtifactPayload {
  title?: string;
  description?: string;
  status?: ArtifactStatus;
  repo?: IssueRepo;
  issueId?: string | null;
  author?: string;
  content?: string;
}
