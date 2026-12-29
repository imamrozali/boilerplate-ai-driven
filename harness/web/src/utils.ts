import type { ChipVariants } from '@heroui/react';
import type {
  ArtifactStatus,
  ArtifactType,
  DiscussionKind,
  IssuePriority,
  IssueRepo,
  IssueStatus,
  IssueType,
} from './types';

export const ISSUE_STATUSES: IssueStatus[] = [
  'backlog',
  'ready',
  'in_progress',
  'in_review',
  'done',
  'blocked',
];

export const ISSUE_PRIORITIES: IssuePriority[] = ['high', 'medium', 'low'];
export const ISSUE_TYPES: IssueType[] = ['task', 'spec', 'bug', 'decision'];
export const ISSUE_REPOS: IssueRepo[] = ['web', 'backend', 'harness'];
export const ARTIFACT_TYPES: ArtifactType[] = ['html', 'svg', 'mermaid', 'markdown', 'code'];
export const ARTIFACT_STATUSES: ArtifactStatus[] = ['draft', 'in_review', 'approved', 'archived'];

export const SECTION_LABELS: Record<string, string> = {
  Overview: 'Mulai di Sini',
  'Architecture & Rules': 'Panduan & Standar',
  Runbooks: 'Runbooks & SOP',
  Specs: 'Spesifikasi Fitur',
  Plans: 'Rencana & Status',
  ADR: 'Keputusan Arsitektur (ADR)',
  Artifacts: 'Prototipe & Diagram',
};

export const DOC_NAV_LABELS: Record<string, string> = {
  'AGENTS.md': 'Panduan Utama AI',
  'README.md': 'Ringkasan Workspace',
  'CLAUDE.md': 'Adapter Claude Code',
  'GEMINI.md': 'Adapter Gemini CLI',
  'CONTRIBUTING.md': 'Panduan Kontribusi',
  'SECURITY.md': 'Kebijakan Keamanan',
  'harness/README.md': 'Cara Kerja Boilerplate',
  'harness/architecture.md': 'Struktur Proyek & Tech Stack',
  'harness/business-analysis.md': 'Analisis Bisnis & Produk',
  'harness/DESIGN.md': 'Arah Desain & Tampilan',
  'harness/conventions.md': 'Standar Kode, A11y & Bahasa',
  'harness/technical-writing.md': 'Panduan Penulisan & Dokumentasi',
  'harness/security.md': 'Keamanan A+ (FE & BE)',
  'harness/database.md': 'Arsitektur Database',
  'harness/devops.md': 'DevOps, CI/CD & Deploy',
  'harness/releases.md': 'Catatan Rilis & Environment',
  'harness/grooming.md': 'Cek Kesiapan Tiket (Grooming)',
  'harness/verification.md': 'Cek Kualitas & Tes',
  'harness/specs/000-product-brief.md': 'Ringkasan Produk (Brief)',
  'harness/specs/001-harness-portal.md': 'Spesifikasi Portal Harness',
  'harness/specs/TEMPLATE.md': 'Template Spesifikasi Fitur',
  'harness/plans/ACTIVE.md': 'Status & Pekerjaan Aktif',
  'harness/plans/DECISIONS.md': 'Catatan Keputusan (ADR)',
  'harness/adr/README.md': 'Panduan ADR',
  'harness/adr/0000-template.md': 'Template ADR',
  'harness/runbooks/README.md': 'Panduan Runbooks',
  'harness/artifacts/README.md': 'Panduan Prototipe & Diagram',
};

export function getDocNavLabel(path: string, fallbackTitle: string): string {
  return DOC_NAV_LABELS[path] ?? fallbackTitle;
}

export const STATUS_META: Record<
  IssueStatus,
  { label: string; color: NonNullable<ChipVariants['color']> }
> = {
  backlog: { label: 'Backlog', color: 'default' },
  ready: { label: 'Ready', color: 'accent' },
  in_progress: { label: 'In Progress', color: 'accent' },
  in_review: { label: 'In Review', color: 'warning' },
  done: { label: 'Done', color: 'success' },
  blocked: { label: 'Blocked', color: 'danger' },
};

export const PRIORITY_META: Record<
  IssuePriority,
  { label: string; color: NonNullable<ChipVariants['color']> }
> = {
  high: { label: 'High', color: 'danger' },
  medium: { label: 'Medium', color: 'warning' },
  low: { label: 'Low', color: 'default' },
};

export const TYPE_META: Record<
  IssueType,
  { label: string; color: NonNullable<ChipVariants['color']> }
> = {
  task: { label: 'Task', color: 'default' },
  spec: { label: 'Spec', color: 'accent' },
  bug: { label: 'Bug', color: 'danger' },
  decision: { label: 'Decision', color: 'warning' },
};

export const REPO_META: Record<
  IssueRepo,
  { label: string; color: NonNullable<ChipVariants['color']> }
> = {
  web: { label: 'Web', color: 'accent' },
  backend: { label: 'Backend', color: 'warning' },
  harness: { label: 'Harness', color: 'default' },
};

export const DISCUSSION_KIND_META: Record<
  DiscussionKind,
  { label: string; color: NonNullable<ChipVariants['color']> }
> = {
  comment: { label: 'Comment', color: 'default' },
  decision: { label: 'Decision', color: 'success' },
  question: { label: 'Question', color: 'warning' },
};

export const ARTIFACT_TYPE_META: Record<
  ArtifactType,
  { label: string; color: NonNullable<ChipVariants['color']> }
> = {
  html: { label: 'HTML', color: 'accent' },
  svg: { label: 'SVG', color: 'success' },
  mermaid: { label: 'Mermaid', color: 'warning' },
  markdown: { label: 'Markdown', color: 'default' },
  code: { label: 'Code', color: 'default' },
};

export const ARTIFACT_STATUS_META: Record<
  ArtifactStatus,
  { label: string; color: NonNullable<ChipVariants['color']> }
> = {
  draft: { label: 'Draft', color: 'default' },
  in_review: { label: 'In Review', color: 'warning' },
  approved: { label: 'Approved', color: 'success' },
  archived: { label: 'Archived', color: 'default' },
};

export function getArtifactStatusMeta(status?: string) {
  return ARTIFACT_STATUS_META[status as ArtifactStatus] ?? ARTIFACT_STATUS_META.draft;
}

export function getArtifactTypeMeta(type?: string) {
  return ARTIFACT_TYPE_META[type as ArtifactType] ?? ARTIFACT_TYPE_META.html;
}

export function getStatusMeta(status?: string) {
  return STATUS_META[status as IssueStatus] ?? STATUS_META.backlog;
}

export function getPriorityMeta(priority?: string) {
  return PRIORITY_META[priority as IssuePriority] ?? PRIORITY_META.medium;
}

export function getTypeMeta(type?: string) {
  return TYPE_META[type as IssueType] ?? TYPE_META.task;
}

export function getRepoMeta(repo?: string) {
  return REPO_META[repo as IssueRepo] ?? REPO_META.web;
}

export function getDiscussionKindMeta(kind?: string) {
  return DISCUSSION_KIND_META[kind as DiscussionKind] ?? DISCUSSION_KIND_META.comment;
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export function resolveRelativeDocPath(currentDocPath: string, href: string): string | null {
  const cleanHref = href.split('#')[0]?.split('?')[0]?.trim() ?? '';
  if (!cleanHref || /^(https?:|mailto:|tel:)/i.test(cleanHref)) {
    return null;
  }
  if (!/\.(md|mdx)$/i.test(cleanHref)) {
    return null;
  }

  const baseSegments = currentDocPath.split('/').slice(0, -1);
  const targetSegments = cleanHref.startsWith('/')
    ? cleanHref.slice(1).split('/')
    : [...baseSegments, ...cleanHref.split('/')];

  const resolved: string[] = [];
  for (const segment of targetSegments) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      resolved.pop();
    } else {
      resolved.push(segment);
    }
  }

  const normalized = resolved.join('/');
  if (normalized === 'AGENTS.md' || normalized.startsWith('harness/')) {
    return normalized;
  }
  return null;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  return `${(ms / 1000).toFixed(2)}s`;
}

export function formatExactDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

const RELATIVE_TIME_FORMATTER = new Intl.RelativeTimeFormat('id-ID', {
  numeric: 'auto',
});

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 45) {
    return 'Baru saja';
  }
  if (absSeconds < 3600) {
    return RELATIVE_TIME_FORMATTER.format(Math.round(diffSeconds / 60), 'minute');
  }
  if (absSeconds < 86400) {
    return RELATIVE_TIME_FORMATTER.format(Math.round(diffSeconds / 3600), 'hour');
  }
  if (absSeconds < 2592000) {
    return RELATIVE_TIME_FORMATTER.format(Math.round(diffSeconds / 86400), 'day');
  }
  if (absSeconds < 31536000) {
    return RELATIVE_TIME_FORMATTER.format(Math.round(diffSeconds / 2592000), 'month');
  }
  return RELATIVE_TIME_FORMATTER.format(Math.round(diffSeconds / 31536000), 'year');
}
