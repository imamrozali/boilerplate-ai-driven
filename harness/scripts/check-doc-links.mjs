#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'main', '.agents', '.claude', 'coverage']);
const LINK_RE = /\[[^\]]+\]\(([^)]+)\)/g;

async function collectMarkdownFiles(dir) {
  const out = [];
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }

  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await collectMarkdownFiles(fullPath)));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      out.push(fullPath);
    }
  }
  return out;
}

function stripCodeBlocks(content) {
  const lines = content.split(/\r?\n/);
  const result = [];
  let inFence = false;
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      result.push('');
      continue;
    }
    result.push(inFence ? '' : line);
  }
  return result.join('\n');
}

async function exists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const mdFiles = await collectMarkdownFiles(REPO_ROOT);
  const broken = [];

  for (const mdPath of mdFiles) {
    const raw = await fs.readFile(mdPath, 'utf8');
    const clean = stripCodeBlocks(raw);
    const relMd = path.relative(REPO_ROOT, mdPath).replace(/\\/g, '/');

    for (const match of clean.matchAll(LINK_RE)) {
      const rawTarget = match[1].split('#')[0].trim();
      if (
        !rawTarget ||
        rawTarget.startsWith('http://') ||
        rawTarget.startsWith('https://') ||
        rawTarget.startsWith('mailto:') ||
        rawTarget.startsWith('file://') ||
        rawTarget.startsWith('#')
      ) {
        continue;
      }

      const resolved = path.resolve(path.dirname(mdPath), rawTarget);
      if (!(await exists(resolved))) {
        broken.push({ file: relMd, target: rawTarget });
      }
    }
  }

  if (broken.length > 0) {
    console.error(`Doc link check failed (${broken.length} broken link(s)):`);
    for (const item of broken) {
      console.error(`  - ${item.file} -> ${item.target}`);
    }
    process.exit(1);
  }

  console.log(`Doc link check passed (${mdFiles.length} markdown files verified).`);
}

await main();
