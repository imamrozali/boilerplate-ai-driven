#!/usr/bin/env node
/**
 * Keep agent-facing documentation aligned and within concise line budgets.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const BUDGETS = {
  'AGENTS.md': 180,
  'CLAUDE.md': 45,
  'GEMINI.md': 45,
  '.github/copilot-instructions.md': 45,
  'harness/plans/ACTIVE.md': 90,
};

async function main() {
  const failures = [];

  for (const [relPath, maxLines] of Object.entries(BUDGETS)) {
    const absPath = path.join(REPO_ROOT, relPath);
    let content;
    try {
      content = await fs.readFile(absPath, 'utf8');
    } catch {
      failures.push(`MISSING: ${relPath}`);
      continue;
    }

    const lineCount = content.split(/\r?\n/).length;
    if (lineCount > maxLines) {
      failures.push(`OVER_BUDGET: ${relPath} has ${lineCount} lines (max ${maxLines}).`);
    }
  }

  if (failures.length > 0) {
    console.error('Agent context check failed:');
    for (const f of failures) {
      console.error(`  - ${f}`);
    }
    process.exit(1);
  }

  console.log(`Agent context check passed (${Object.keys(BUDGETS).length} files within budget).`);
}

await main();
