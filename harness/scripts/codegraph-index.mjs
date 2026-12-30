#!/usr/bin/env node
/**
 * Indexes workspace root and every repo/service under main/ with CodeGraph
 * so any AI agent can query symbol definitions and call paths immediately.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function hasCodeGraphCli() {
  try {
    execSync('codegraph --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function listMainTargets() {
  const mainDir = path.join(REPO_ROOT, 'main');
  try {
    const entries = await fs.readdir(mainDir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => path.join('main', entry.name));
  } catch {
    return [];
  }
}

async function main() {
  if (!hasCodeGraphCli()) {
    console.error('CodeGraph CLI tidak ditemukan di PATH.');
    console.error('Install terlebih dahulu agar setiap repo di main/* bisa di-index.');
    process.exit(1);
  }

  const mainTargets = await listMainTargets();
  const targets = ['.', ...mainTargets];

  for (const relTarget of targets) {
    const absTarget = path.join(REPO_ROOT, relTarget);
    const label = relTarget === '.' ? 'workspace (root)' : relTarget;
    const hasIndex = await fs
      .access(path.join(absTarget, '.codegraph'))
      .then(() => true)
      .catch(() => false);
    const cmd = hasIndex ? 'codegraph index' : 'codegraph init -y --local-only';
    process.stdout.write(`Indexing ${label}... `);
    try {
      execSync(cmd, { cwd: absTarget, stdio: 'pipe' });
      console.log('OK');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`WARN (${msg.split('\n')[0]})`);
    }
  }
}

await main();
