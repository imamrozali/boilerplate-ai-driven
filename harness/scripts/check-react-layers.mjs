#!/usr/bin/env node
/**
 * Verify React layer boundaries in main/web/src:
 * Reject direct fetch() calls and try/catch blocks inside UI .tsx files.
 * API calls and error handling belong in api/, services/, or hooks/.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TARGET_DIR = path.join(REPO_ROOT, 'main', 'web', 'src');
const ALLOWED_SUBDIRS = new Set(['api', 'services', 'hooks']);

async function collectTsxFiles(dir) {
  const out = [];
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (ALLOWED_SUBDIRS.has(entry.name)) continue;
      out.push(...(await collectTsxFiles(fullPath)));
    } else if (entry.isFile() && entry.name.endsWith('.tsx')) {
      if (entry.name.endsWith('.test.tsx') || entry.name.endsWith('.spec.tsx')) continue;
      out.push(fullPath);
    }
  }
  return out;
}

async function main() {
  const files = await collectTsxFiles(TARGET_DIR);
  const violations = [];

  for (const absPath of files) {
    const relPath = path.relative(REPO_ROOT, absPath).replace(/\\/g, '/');
    const content = await fs.readFile(absPath, 'utf8');
    const lines = content.split(/\r?\n/);

    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
      const lineNum = index + 1;

      if (/\bfetch\s*\(/.test(line)) {
        violations.push({
          file: relPath,
          line: lineNum,
          rule: 'NO_UI_FETCH',
          message: 'Direct fetch() in UI component is forbidden; move to api/, services/, or hooks/.',
        });
      }
      if (/\btry\s*\{/.test(line)) {
        violations.push({
          file: relPath,
          line: lineNum,
          rule: 'NO_UI_TRY_CATCH',
          message: 'Direct try/catch in UI component is forbidden; handle errors in hooks/services or ErrorBoundary.',
        });
      }
    });
  }

  if (violations.length > 0) {
    console.error(`React layer check failed (${violations.length} violation(s)):`);
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line} [${v.rule}] ${v.message}`);
    }
    process.exit(1);
  }

  console.log(`React layer check passed (${files.length} .tsx files verified).`);
}

await main();
