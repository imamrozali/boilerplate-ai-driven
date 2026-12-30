#!/usr/bin/env node
/**
 * Deterministic code duplication gate (max 3.0% duplicated lines across main/* source files).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MAX_DUPLICATION_PERCENT = 3.0;
const WINDOW_SIZE = 6;
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.go', '.py', '.rs']);
const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', '.codegraph', 'e2e', 'coverage']);

async function collectFiles(dir, out) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      await collectFiles(path.join(dir, entry.name), out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (!SOURCE_EXTENSIONS.has(ext)) continue;
      if (/\.(test|spec|config|example)\.[^.]+$/.test(entry.name)) continue;
      out.push(path.join(dir, entry.name));
    }
  }
}

function normalizeLines(content) {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return false;
      if (line.startsWith('//') || line.startsWith('#') || line.startsWith('/*') || line.startsWith('*')) {
        return false;
      }
      if (/^[{}()[\];,]+$/.test(line)) return false;
      return true;
    });
}

async function main() {
  const files = [];
  await collectFiles(path.join(REPO_ROOT, 'main'), files);

  if (files.length === 0) {
    console.log('Duplication check passed (0 source files in main/).');
    return;
  }

  const seenWindows = new Map();
  let totalLines = 0;
  const duplicatedLineSet = new Set();
  const duplicatePairs = [];

  for (const file of files) {
    const content = await fs.readFile(file, 'utf8');
    const lines = normalizeLines(content);
    totalLines += lines.length;
    if (lines.length < WINDOW_SIZE) continue;

    for (let i = 0; i <= lines.length - WINDOW_SIZE; i += 1) {
      const key = lines.slice(i, i + WINDOW_SIZE).join('\n');
      const prev = seenWindows.get(key);
      if (prev) {
        if (duplicatePairs.length < 5) {
          duplicatePairs.push({
            a: path.relative(REPO_ROOT, prev.file),
            b: path.relative(REPO_ROOT, file),
            sample: lines[i],
          });
        }
        for (let k = 0; k < WINDOW_SIZE; k += 1) {
          duplicatedLineSet.add(`${file}:${i + k}`);
          duplicatedLineSet.add(`${prev.file}:${prev.index + k}`);
        }
      } else {
        seenWindows.set(key, { file, index: i });
      }
    }
  }

  const percent = totalLines === 0 ? 0 : (duplicatedLineSet.size / totalLines) * 100;
  const formatted = percent.toFixed(2);

  if (percent > MAX_DUPLICATION_PERCENT) {
    console.error(
      `Duplication check FAILED: ${formatted}% duplicated lines (max ${MAX_DUPLICATION_PERCENT.toFixed(1)}%).`,
    );
    for (const pair of duplicatePairs) {
      console.error(`  - ${pair.a} <-> ${pair.b} (near: ${pair.sample})`);
    }
    process.exit(1);
  }

  console.log(
    `Duplication check passed: ${formatted}% duplicated (${files.length} files, ${totalLines} lines, max ${MAX_DUPLICATION_PERCENT.toFixed(1)}%).`,
  );
}

await main();
