#!/usr/bin/env node
/**
 * One-command session initializer for any AI agent (Claude, Codex, Gemini, Cursor, Copilot).
 * Prints git status, brief/design draft state, active issues, and latest test run.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function safeExec(cmd) {
  try {
    return execSync(cmd, { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

async function readJson(relPath, fallback) {
  try {
    const raw = await fs.readFile(path.join(REPO_ROOT, relPath), 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function readText(relPath) {
  try {
    return await fs.readFile(path.join(REPO_ROOT, relPath), 'utf8');
  } catch {
    return '';
  }
}

async function main() {
  const branch = safeExec('git rev-parse --abbrev-ref HEAD') || 'unknown';
  const statusLines = safeExec('git status -sb').split('\n').slice(0, 12);
  const brief = await readText('harness/specs/000-product-brief.md');
  const design = await readText('harness/DESIGN.md');
  const briefDraft = /\bDRAFT\b/i.test(brief.slice(0, 400));
  const designDraft = /\bDRAFT\b/i.test(design.slice(0, 400));

  const issuesData = await readJson('harness/tracker/issues.json', { issues: [] });
  const issues = Array.isArray(issuesData.issues) ? issuesData.issues : [];
  const activeIssues = issues.filter((i) => i.status !== 'done');

  const runsData = await readJson('harness/tracker/test-runs.json', { runs: [] });
  const runs = Array.isArray(runsData.runs) ? runsData.runs : [];
  const latestRun = runs[0] ?? null;

  console.log('=== AI HARNESS ORIENTATION ===');
  console.log(`Branch: ${branch}`);
  if (statusLines.length > 0 && statusLines[0]) {
    console.log('Git Status:');
    for (const line of statusLines) console.log(`  ${line}`);
  }
  console.log(`Product Brief: ${briefDraft ? 'DRAFT (diskusi dengan user dulu!)' : 'READY'}`);
  console.log(`Design Spec:   ${designDraft ? 'DRAFT (diskusi dengan user dulu!)' : 'READY'}`);
  console.log(`Open Issues (${activeIssues.length}/${issues.length}):`);
  if (activeIssues.length === 0) {
    console.log('  (tidak ada tiket aktif)');
  } else {
    for (const issue of activeIssues.slice(0, 8)) {
      console.log(`  - [${issue.status}] ${issue.id} (${issue.repo || 'web'}): ${issue.title}`);
    }
  }
  if (latestRun) {
    console.log(
      `Latest Verify: ${latestRun.status} | ${latestRun.command || latestRun.repo || 'verify'} (${latestRun.finishedAt || latestRun.startedAt || ''})`,
    );
  } else {
    console.log('Latest Verify: (belum ada riwayat)');
  }
  console.log('Next: Baca AGENTS.md -> cek harness/plans/ACTIVE.md -> akhiri dengan npm run done:check');
}

await main();
