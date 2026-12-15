import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'playwright-report', 'test-results']);

async function collectFiles(dirPath) {
  const results = [];
  let entries = [];
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await collectFiles(fullPath)));
    } else if (CODE_EXTS.has(path.extname(entry.name))) {
      results.push(fullPath);
    }
  }
  return results;
}

function addViolation(violations, relPath, lineNum, rule, detail) {
  violations.push(`${relPath}:${lineNum} [${rule}] ${detail}`);
}

async function checkRootPackageJson(violations) {
  const pkgPath = path.join(REPO_ROOT, 'package.json');
  const raw = await fs.readFile(pkgPath, 'utf8');
  const pkg = JSON.parse(raw);
  if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
    addViolation(violations, 'package.json', 1, 'NO_ROOT_DEPS', 'Root package.json must not have dependencies.');
  }
  if (pkg.devDependencies && Object.keys(pkg.devDependencies).length > 0) {
    addViolation(violations, 'package.json', 1, 'NO_ROOT_DEPS', 'Root package.json must not have devDependencies.');
  }
}

async function checkMainCode(violations) {
  const mainDir = path.join(REPO_ROOT, 'main');
  const files = await collectFiles(mainDir);

  for (const absPath of files) {
    const relPath = path.relative(REPO_ROOT, absPath).replace(/\\/g, '/');
    const isTestFile = /\.(test|spec)\.[cm]?[jt]sx?$/.test(relPath);
    const content = await fs.readFile(absPath, 'utf8');
    const lines = content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNum = i + 1;

      if (/@ts-ignore|@ts-nocheck|@ts-expect-error/.test(line)) {
        addViolation(violations, relPath, lineNum, 'NO_TS_SUPPRESSION', 'TypeScript suppression is forbidden.');
      }
      if (/:\s*any\b|\bas\s+any\b/.test(line)) {
        addViolation(violations, relPath, lineNum, 'NO_ANY', 'Explicit `any` type is forbidden.');
      }
      if (/from\s+['"][^'"]*harness\//.test(line)) {
        addViolation(violations, relPath, lineNum, 'NO_HARNESS_IMPORT', 'main/* must not import from harness/*.');
      }
      if (!isTestFile && /\bconsole\.log\s*\(/.test(line)) {
        addViolation(violations, relPath, lineNum, 'NO_CONSOLE_LOG', 'Use logger instead of console.log.');
      }
      if (/\b(TODO|FIXME|XXX)\b/.test(line) || /lorem\s+ipsum/i.test(line)) {
        addViolation(violations, relPath, lineNum, 'NO_PLACEHOLDER', 'Remove unfinished TODO/FIXME or lorem ipsum.');
      }
      if (isTestFile && /\b(test|it|describe)\.(skip|only|fixme)\s*\(/.test(line)) {
        addViolation(violations, relPath, lineNum, 'NO_TEST_SKIP', 'Skipping or isolating tests (.skip/.only/.fixme) is forbidden.');
      }
    }
  }
}

async function checkIssuesTracker(violations) {
  const issuesPath = path.join(REPO_ROOT, 'harness/tracker/issues.json');
  try {
    const raw = await fs.readFile(issuesPath, 'utf8');
    const data = JSON.parse(raw);
    for (const issue of data.issues || []) {
      if (issue.status === 'in_progress') {
        const hasOpenQuestion = (issue.discussions || []).some((d) => d.kind === 'question');
        const hasDecisionAfter = (issue.discussions || []).some((d) => d.kind === 'decision');
        if (hasOpenQuestion && !hasDecisionAfter) {
          addViolation(
            violations,
            'harness/tracker/issues.json',
            1,
            'GROOMING_UNRESOLVED_QUESTION',
            `Issue ${issue.id} is in_progress with unresolved question.`,
          );
        }
      }
      if (
        issue.status === 'done' &&
        (issue.repo === 'web' || issue.repo === 'backend') &&
        (!Array.isArray(issue.linkedTestRunIds) || issue.linkedTestRunIds.length === 0)
      ) {
        addViolation(
          violations,
          'harness/tracker/issues.json',
          1,
          'DONE_WITHOUT_PROOF',
          `Issue ${issue.id} (${issue.repo}) is done without linkedTestRunIds.`,
        );
      }
    }
  } catch (err) {
    addViolation(
      violations,
      'harness/tracker/issues.json',
      1,
      'INVALID_TRACKER_JSON',
      err instanceof Error ? err.message : 'Invalid issues.json',
    );
  }
}

async function main() {
  const violations = [];
  await checkRootPackageJson(violations);
  await checkMainCode(violations);
  await checkIssuesTracker(violations);

  if (violations.length > 0) {
    console.error('AI Hygiene & Anti-Bypass Check FAILED:\n');
    for (const v of violations) {
      console.error(`  - ${v}`);
    }
    process.exit(1);
  }

  console.log('AI Hygiene & Anti-Bypass Check passed (0 violations).');
}

main();
