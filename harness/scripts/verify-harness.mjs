import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_OUTPUT_CHARS = 3000;
const MAX_STORED_RUNS = 50;
const DEFAULT_REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function trimOutput(raw) {
  const cleaned = raw.trim();
  if (cleaned.length <= MAX_OUTPUT_CHARS) {
    return cleaned;
  }
  return `...(truncated)\n${cleaned.slice(-MAX_OUTPUT_CHARS)}`;
}

function runCommand(binPath, args, cwd) {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(binPath, args, {
      cwd,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let combined = '';
    child.stdout.on('data', (chunk) => {
      combined += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      combined += chunk.toString();
    });

    child.on('error', (err) => {
      resolve({
        exitCode: 1,
        durationMs: Date.now() - start,
        output: trimOutput(`${combined}\n${err.message}`),
      });
    });

    child.on('close', (code) => {
      resolve({
        exitCode: code ?? 1,
        durationMs: Date.now() - start,
        output: trimOutput(combined),
      });
    });
  });
}

async function readJsonSafe(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJsonPretty(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

async function fileExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function runWebGates(repoCwd, includeE2e) {
  const hygieneScript = path.join(DEFAULT_REPO_ROOT, 'harness', 'scripts', 'check-ai-hygiene.mjs');
  const docLinksScript = path.join(DEFAULT_REPO_ROOT, 'harness', 'scripts', 'check-doc-links.mjs');
  const agentContextScript = path.join(DEFAULT_REPO_ROOT, 'harness', 'scripts', 'check-agent-context.mjs');
  const reactLayersScript = path.join(DEFAULT_REPO_ROOT, 'harness', 'scripts', 'check-react-layers.mjs');
  const biomeBin = path.join(repoCwd, 'node_modules', '.bin', 'biome');
  const vitestBin = path.join(repoCwd, 'node_modules', '.bin', 'vitest');
  const tscBin = path.join(repoCwd, 'node_modules', '.bin', 'tsc');
  const rsbuildBin = path.join(repoCwd, 'node_modules', '.bin', 'rsbuild');
  const playwrightBin = path.join(repoCwd, 'node_modules', '.bin', 'playwright');

  const gates = [];

  let hygienePassed = true;
  if (await fileExists(hygieneScript)) {
    const hygieneRes = await runCommand(process.execPath, [hygieneScript], DEFAULT_REPO_ROOT);
    hygienePassed = hygieneRes.exitCode === 0;
    gates.push({
      name: 'hygiene',
      command: 'node harness/scripts/check-ai-hygiene.mjs',
      status: hygienePassed ? 'passed' : 'failed',
      exitCode: hygieneRes.exitCode,
      durationMs: hygieneRes.durationMs,
      output: hygieneRes.output || 'AI Hygiene & Anti-Bypass checks passed.',
    });
  }

  let docsPassed = true;
  if ((await fileExists(docLinksScript)) && (await fileExists(agentContextScript))) {
    const linksRes = await runCommand(process.execPath, [docLinksScript], DEFAULT_REPO_ROOT);
    const contextRes = await runCommand(process.execPath, [agentContextScript], DEFAULT_REPO_ROOT);
    docsPassed = linksRes.exitCode === 0 && contextRes.exitCode === 0;
    gates.push({
      name: 'docs-check',
      command: 'npm run docs:check',
      status: docsPassed ? 'passed' : 'failed',
      exitCode: docsPassed ? 0 : 1,
      durationMs: linksRes.durationMs + contextRes.durationMs,
      output: [linksRes.output, contextRes.output].filter(Boolean).join('\n'),
    });
  }

  let layersPassed = true;
  if (await fileExists(reactLayersScript)) {
    const layersRes = await runCommand(process.execPath, [reactLayersScript], DEFAULT_REPO_ROOT);
    layersPassed = layersRes.exitCode === 0;
    gates.push({
      name: 'react-layers',
      command: 'npm run check:layers',
      status: layersPassed ? 'passed' : 'failed',
      exitCode: layersRes.exitCode,
      durationMs: layersRes.durationMs,
      output: layersRes.output || 'React layer checks passed.',
    });
  }

  let lintPassed = true;
  if (await fileExists(biomeBin)) {
    const lintRes = await runCommand(biomeBin, ['check', 'src', 'e2e'], repoCwd);
    lintPassed = lintRes.exitCode === 0;
    gates.push({
      name: 'lint',
      command: 'biome check src e2e',
      status: lintPassed ? 'passed' : 'failed',
      exitCode: lintRes.exitCode,
      durationMs: lintRes.durationMs,
      output: lintRes.output || 'Biome lint & a11y checks passed.',
    });
  }

  let unitPassed = true;
  if (await fileExists(vitestBin)) {
    const unitRes = await runCommand(vitestBin, ['run'], repoCwd);
    unitPassed = unitRes.exitCode === 0;
    gates.push({
      name: 'test',
      command: 'vitest run',
      status: unitPassed ? 'passed' : 'failed',
      exitCode: unitRes.exitCode,
      durationMs: unitRes.durationMs,
      output: unitRes.output || 'Vitest unit tests passed.',
    });
  }

  const tscRes = await runCommand(tscBin, ['--noEmit'], repoCwd);
  gates.push({
    name: 'typecheck',
    command: 'tsc --noEmit',
    status: tscRes.exitCode === 0 ? 'passed' : 'failed',
    exitCode: tscRes.exitCode,
    durationMs: tscRes.durationMs,
    output: tscRes.output || 'No TypeScript errors.',
  });

  let buildRes = { exitCode: 1 };
  if (hygienePassed && docsPassed && layersPassed && lintPassed && unitPassed && tscRes.exitCode === 0) {
    buildRes = await runCommand(rsbuildBin, ['build'], repoCwd);
    gates.push({
      name: 'build',
      command: 'rsbuild build',
      status: buildRes.exitCode === 0 ? 'passed' : 'failed',
      exitCode: buildRes.exitCode,
      durationMs: buildRes.durationMs,
      output: buildRes.output,
    });
  } else {
    gates.push({
      name: 'build',
      command: 'rsbuild build',
      status: 'skipped',
      exitCode: 1,
      durationMs: 0,
      output: 'Skipped because an earlier gate failed.',
    });
  }

  if (includeE2e) {
    if (hygienePassed && lintPassed && unitPassed && tscRes.exitCode === 0 && buildRes.exitCode === 0) {
      const e2eRes = await runCommand(playwrightBin, ['test'], repoCwd);
      gates.push({
        name: 'e2e',
        command: 'playwright test',
        status: e2eRes.exitCode === 0 ? 'passed' : 'failed',
        exitCode: e2eRes.exitCode,
        durationMs: e2eRes.durationMs,
        output: e2eRes.output || 'Playwright tests passed.',
      });
    } else {
      gates.push({
        name: 'e2e',
        command: 'playwright test',
        status: 'skipped',
        exitCode: 1,
        durationMs: 0,
        output: 'Skipped because earlier gate failed.',
      });
    }
  }

  return gates;
}

async function runBackendGates(repoCwd) {
  const pkgPath = path.join(repoCwd, 'package.json');
  const goModPath = path.join(repoCwd, 'go.mod');
  const gates = [];

  if (await fileExists(pkgPath)) {
    const pkg = await readJsonSafe(pkgPath, { scripts: {} });
    const scripts = pkg.scripts || {};
    for (const scriptName of ['typecheck', 'test', 'build']) {
      if (typeof scripts[scriptName] === 'string') {
        const res = await runCommand('npm', ['run', scriptName], repoCwd);
        gates.push({
          name: scriptName,
          command: `npm run ${scriptName}`,
          status: res.exitCode === 0 ? 'passed' : 'failed',
          exitCode: res.exitCode,
          durationMs: res.durationMs,
          output: res.output || `npm run ${scriptName} finished.`,
        });
        if (res.exitCode !== 0) break;
      }
    }
  } else if (await fileExists(goModPath)) {
    const res = await runCommand('go', ['test', './...'], repoCwd);
    gates.push({
      name: 'test',
      command: 'go test ./...',
      status: res.exitCode === 0 ? 'passed' : 'failed',
      exitCode: res.exitCode,
      durationMs: res.durationMs,
      output: res.output || 'Go tests passed.',
    });
  }

  if (gates.length === 0) {
    gates.push({
      name: 'setup',
      command: 'check main/backend',
      status: 'skipped',
      exitCode: 0,
      durationMs: 0,
      output: 'Backend belum diinisialisasi di main/backend/ (tambahkan package.json atau go.mod).',
    });
  }

  return gates;
}

export async function runVerifyAndRecord({
  rootDir = DEFAULT_REPO_ROOT,
  issueId = null,
  includeE2e = false,
  targetRepo = 'web',
} = {}) {
  const startedAt = Date.now();
  const safeRepo = targetRepo === 'backend' ? 'backend' : 'web';
  const repoCwd = path.join(rootDir, 'main', safeRepo);

  const gates =
    safeRepo === 'backend'
      ? await runBackendGates(repoCwd)
      : await runWebGates(repoCwd, includeE2e);

  const hasFailure = gates.some((gate) => gate.status === 'failed');
  const allSkipped = gates.every((gate) => gate.status === 'skipped');
  const totalDurationMs = Date.now() - startedAt;
  const nowIso = new Date().toISOString();
  const runId = `run-${Date.now()}`;

  const summary = hasFailure
    ? `Verification failed at ${gates.find((g) => g.status === 'failed')?.name ?? 'unknown'} gate.`
    : allSkipped
      ? `main/${safeRepo} belum memiliki project/script untuk diuji.`
      : `All ${gates.length} gates in main/${safeRepo} passed in ${totalDurationMs}ms.`;

  const runRecord = {
    id: runId,
    timestamp: nowIso,
    repo: `main/${safeRepo}`,
    command:
      safeRepo === 'backend'
        ? 'node harness/scripts/verify-harness.mjs --repo backend'
        : includeE2e
          ? 'npm run verify:e2e'
          : 'npm run verify',
    status: hasFailure ? 'failed' : 'passed',
    durationMs: totalDurationMs,
    issueId: issueId || null,
    summary,
    gates,
  };

  const runsPath = path.join(rootDir, 'harness', 'tracker', 'test-runs.json');
  const existingRuns = await readJsonSafe(runsPath, { runs: [] });
  const nextRuns = [runRecord, ...(Array.isArray(existingRuns.runs) ? existingRuns.runs : [])].slice(
    0,
    MAX_STORED_RUNS,
  );
  await writeJsonPretty(runsPath, { runs: nextRuns });

  if (issueId) {
    const issuesPath = path.join(rootDir, 'harness', 'tracker', 'issues.json');
    const issuesData = await readJsonSafe(issuesPath, null);
    if (issuesData && Array.isArray(issuesData.issues)) {
      const target = issuesData.issues.find((item) => item.id === issueId);
      if (target) {
        const linked = Array.isArray(target.linkedTestRunIds) ? target.linkedTestRunIds : [];
        if (!linked.includes(runId)) {
          target.linkedTestRunIds = [runId, ...linked];
        }
        target.updatedAt = nowIso;
        await writeJsonPretty(issuesPath, issuesData);
      }
    }
  }

  return runRecord;
}

function parseCliArgs(argv) {
  const issueIdx = argv.indexOf('--issue');
  const issueId =
    issueIdx !== -1 && argv[issueIdx + 1]
      ? argv[issueIdx + 1].trim()
      : process.env.HARNESS_ISSUE?.trim() || null;

  const repoIdx = argv.indexOf('--repo');
  const targetRepo =
    repoIdx !== -1 && argv[repoIdx + 1]
      ? argv[repoIdx + 1].trim()
      : process.env.HARNESS_REPO?.trim() || 'web';

  const includeE2e = argv.includes('--e2e') || process.env.HARNESS_E2E === '1';
  return { issueId, includeE2e, targetRepo };
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  const { issueId, includeE2e, targetRepo } = parseCliArgs(process.argv.slice(2));
  const run = await runVerifyAndRecord({
    rootDir: DEFAULT_REPO_ROOT,
    issueId,
    includeE2e,
    targetRepo,
  });

  for (const gate of run.gates) {
    console.log(`\n[${gate.status.toUpperCase()}] ${gate.name} (${gate.command}) - ${gate.durationMs}ms`);
    if (gate.output) {
      console.log(gate.output);
    }
  }

  console.log(`\nRecorded test run ${run.id} (${run.repo}) -> harness/tracker/test-runs.json (${run.status})`);
  process.exit(run.status === 'passed' ? 0 : 1);
}
