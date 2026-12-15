import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runVerifyAndRecord } from '../scripts/verify-harness.mjs';

const ALLOWED_DOC_EXTS = new Set(['.md', '.mdx']);
const SKIP_DIRS = new Set(['web', 'scripts', 'node_modules', 'dist', '.git']);
const DEFAULT_REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SESSION_COOKIE_NAME = 'app_harness_session';
const SESSION_TTL_SECONDS = 60 * 60 * 12;
const EPHEMERAL_FALLBACK_SECRET = randomBytes(32).toString('hex');

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.end(JSON.stringify(payload));
}

function getAuthConfig() {
  const accessKey = process.env.HARNESS_ACCESS_KEY?.trim() || '';
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const required = Boolean(accessKey) || isProd;
  const signingSecret =
    process.env.HARNESS_AUTH_SECRET?.trim() || accessKey || EPHEMERAL_FALLBACK_SECRET;
  return { accessKey, isProd, required, signingSecret };
}

function parseCookies(headerValue) {
  const cookies = {};
  if (!headerValue) return cookies;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function safeEqualStrings(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function createSessionToken(signingSecret) {
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload = String(expiresAt);
  const sig = createHmac('sha256', signingSecret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifySessionToken(token, signingSecret) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const expectedSig = createHmac('sha256', signingSecret).update(payload).digest('hex');
  return safeEqualStrings(sig, expectedSig);
}

function buildCookieHeader(value, maxAgeSeconds, req, isProd) {
  const proto = req.headers['x-forwarded-proto'];
  const isHttps = isProd || proto === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

async function readBodyJson(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8'));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return {};
  }
  return JSON.parse(raw);
}

function slugifyHeading(text) {
  return text
    .toLowerCase()
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function parseFrontmatter(raw) {
  if (!raw.startsWith('---\n') && !raw.startsWith('---\r\n')) {
    return { frontmatter: {}, content: raw };
  }
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, content: raw };
  }

  const frontmatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = line.slice(0, colonIdx).trim();
    let val = line.slice(colonIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key) {
      frontmatter[key] = val;
    }
  }

  return { frontmatter, content: match[2] };
}

function extractTitle(content, frontmatter, relPath) {
  if (frontmatter.title) {
    return frontmatter.title;
  }
  const h1Match = content.match(/^#\s+(.+)$/m);
  if (h1Match) {
    return h1Match[1].replace(/`/g, '').trim();
  }
  return path.basename(relPath);
}

function extractExcerpt(content) {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !line.startsWith('#') &&
        !line.startsWith('>') &&
        !line.startsWith('```') &&
        !line.startsWith('|') &&
        !line.startsWith('---'),
    );
  const first = lines[0] || '';
  return first.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*_]/g, '').slice(0, 140);
}

function extractHeadings(content) {
  const headings = [];
  let inCodeBlock = false;
  for (const line of content.split(/\r?\n/)) {
    if (line.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;
    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (!match) continue;
    const level = match[1].length;
    const rawText = match[2].replace(/`/g, '').trim();
    headings.push({
      id: slugifyHeading(rawText),
      text: rawText,
      level,
    });
  }
  return headings;
}

function getDocSection(relPath) {
  if (relPath === 'AGENTS.md' || relPath === 'harness/README.md') {
    return 'Overview';
  }
  if (relPath.startsWith('harness/specs/')) {
    return 'Specs';
  }
  if (relPath.startsWith('harness/plans/')) {
    return 'Plans';
  }
  if (relPath.startsWith('harness/artifacts/')) {
    return 'Artifacts';
  }
  return 'Architecture & Rules';
}

function resolveSafeDocPath(rootDir, requestedRelPath) {
  if (!requestedRelPath || typeof requestedRelPath !== 'string') {
    return null;
  }
  const normalized = requestedRelPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const absTarget = path.resolve(rootDir, normalized);
  const absHarnessDir = path.resolve(rootDir, 'harness');
  const absWebDir = path.resolve(rootDir, 'harness', 'web');
  const absScriptsDir = path.resolve(rootDir, 'harness', 'scripts');
  const absAgentsFile = path.resolve(rootDir, 'AGENTS.md');

  if (absTarget === absAgentsFile) {
    return { absPath: absTarget, relPath: 'AGENTS.md' };
  }

  if (
    absTarget === absWebDir ||
    absTarget.startsWith(`${absWebDir}${path.sep}`) ||
    absTarget === absScriptsDir ||
    absTarget.startsWith(`${absScriptsDir}${path.sep}`)
  ) {
    return null;
  }

  const relativeToHarness = path.relative(absHarnessDir, absTarget);
  if (
    relativeToHarness.startsWith('..') ||
    path.isAbsolute(relativeToHarness) ||
    !ALLOWED_DOC_EXTS.has(path.extname(absTarget).toLowerCase())
  ) {
    return null;
  }

  return {
    absPath: absTarget,
    relPath: `harness/${relativeToHarness.replace(/\\/g, '/')}`,
  };
}

const ARTIFACT_EXT_MAP = {
  html: '.html',
  svg: '.svg',
  mermaid: '.mmd',
  markdown: '.md',
  code: '.ts',
};

function resolveSafeArtifactPath(rootDir, fileName) {
  if (!fileName || typeof fileName !== 'string') {
    return null;
  }
  const decoded = decodeURIComponent(fileName).replace(/\\/g, '/');
  if (decoded.includes('/') || decoded.includes('..')) {
    return null;
  }
  const artifactsDir = path.resolve(rootDir, 'harness', 'artifacts');
  const target = path.resolve(artifactsDir, decoded);
  if (!target.startsWith(`${artifactsDir}${path.sep}`)) {
    return null;
  }
  return target;
}

function buildStarterArtifactContent(type, title) {
  const safeTitle = title.replace(/[<>&"]/g, '');
  if (type === 'html') {
    return buildStarterHtmlArtifact(title, 'Interactive HTML artifact.');
  }
  if (type === 'svg') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 180" fill="none">\n  <rect width="400" height="180" rx="12" fill="#f5f5f5" stroke="#d4d4d4" />\n  <text x="200" y="95" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#171717">${safeTitle}</text>\n</svg>\n`;
  }
  if (type === 'mermaid') {
    return `flowchart LR\n  A["${safeTitle}"] --> B["Next Step"]\n`;
  }
  if (type === 'markdown') {
    return `# ${title}\n\nTulis catatan atau laporan di sini.\n`;
  }
  return `// ${title}\nexport function example() {\n  return true;\n}\n`;
}

async function listDocFiles(rootDir) {
  const results = [];

  async function walk(dirPath) {
    let entries;
    try {
      entries = await fs.readdir(dirPath, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) {
          continue;
        }
        await walk(path.join(dirPath, entry.name));
      } else if (entry.isFile() && ALLOWED_DOC_EXTS.has(path.extname(entry.name).toLowerCase())) {
        const fullPath = path.join(dirPath, entry.name);
        const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
        results.push({ absPath: fullPath, relPath });
      }
    }
  }

  const agentsPath = path.join(rootDir, 'AGENTS.md');
  try {
    await fs.access(agentsPath);
    results.push({ absPath: agentsPath, relPath: 'AGENTS.md' });
  } catch {
    // ignore if AGENTS.md does not exist
  }

  await walk(path.join(rootDir, 'harness'));

  const docs = await Promise.all(
    results.map(async ({ absPath, relPath }) => {
      const [raw, stat] = await Promise.all([fs.readFile(absPath, 'utf8'), fs.stat(absPath)]);
      const { frontmatter, content } = parseFrontmatter(raw);
      return {
        path: relPath,
        title: extractTitle(content, frontmatter, relPath),
        section: getDocSection(relPath),
        excerpt: extractExcerpt(content),
        updatedAt: stat.mtime.toISOString(),
        frontmatter,
      };
    }),
  );

  const sectionOrder = {
    Overview: 0,
    'Architecture & Rules': 1,
    Specs: 2,
    Plans: 3,
    Artifacts: 4,
  };

  docs.sort((a, b) => {
    const secDiff = (sectionOrder[a.section] ?? 9) - (sectionOrder[b.section] ?? 9);
    if (secDiff !== 0) return secDiff;
    if (a.path === 'AGENTS.md') return -1;
    if (b.path === 'AGENTS.md') return 1;
    return a.path.localeCompare(b.path);
  });

  return docs;
}

async function listWorkspaceRepos(rootDir) {
  const mainDir = path.join(rootDir, 'main');
  let entries = [];
  try {
    entries = await fs.readdir(mainDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const repos = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const repoPath = path.join(mainDir, entry.name);
    const files = await fs.readdir(repoPath).catch(() => []);
    const hasPkg = files.includes('package.json');
    const hasGo = files.includes('go.mod');
    const hasPy = files.includes('pyproject.toml');
    const hasRust = files.includes('Cargo.toml');
    const initialized = hasPkg || hasGo || hasPy || hasRust;
    const kind = hasPkg
      ? 'node'
      : hasGo
        ? 'go'
        : hasPy
          ? 'python'
          : hasRust
            ? 'rust'
            : 'placeholder';

    repos.push({
      id: entry.name,
      name: entry.name === 'web' ? 'Web App' : entry.name === 'backend' ? 'Backend API' : entry.name,
      path: `main/${entry.name}`,
      kind,
      initialized,
    });
  }

  repos.sort((a, b) => a.id.localeCompare(b.id));
  return repos;
}

async function readTrackerJson(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeTrackerJson(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function buildStarterHtmlArtifact(title, description) {
  const safeTitle = title.replace(/[<>&"]/g, '');
  const safeDesc = description.replace(/[<>&"]/g, '') || 'Draft wireframe awal untuk ditinjau.';
  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <style>
      :root {
        --bg: #f6f6f6;
        --surface: #ffffff;
        --text: #171717;
        --muted: #525252;
        --border: #e5e5e5;
        --accent: #171717;
      }
      [data-theme="dark"] {
        --bg: #111111;
        --surface: #1b1b1b;
        --text: #f5f5f5;
        --muted: #a3a3a3;
        --border: #2e2e2e;
        --accent: #f5f5f5;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: var(--bg);
        color: var(--text);
        padding: 24px 16px;
      }
      .card {
        max-width: 820px;
        margin: 0 auto;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 24px;
      }
      .badge {
        display: inline-block;
        font-size: 12px;
        padding: 3px 10px;
        border-radius: 999px;
        border: 1px solid var(--border);
        color: var(--muted);
      }
      h1 { margin: 12px 0 8px; font-size: 24px; }
      p { margin: 0; color: var(--muted); line-height: 1.5; }
    </style>
  </head>
  <body>
    <main class="card">
      <span class="badge">[HTML ARTIFACT]</span>
      <h1>${safeTitle}</h1>
      <p>${safeDesc}</p>
    </main>
    <script>
      const params = new URLSearchParams(window.location.search);
      if (params.get('theme') === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
      }
      window.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'harness-theme') {
          document.documentElement.setAttribute(
            'data-theme',
            event.data.theme === 'dark' ? 'dark' : 'light',
          );
        }
      });
    </script>
  </body>
</html>
`;
}

export function createHarnessMiddleware(rootDir = DEFAULT_REPO_ROOT) {
  const issuesFile = path.join(rootDir, 'harness', 'tracker', 'issues.json');
  const testRunsFile = path.join(rootDir, 'harness', 'tracker', 'test-runs.json');
  const artifactsManifestFile = path.join(rootDir, 'harness', 'artifacts', 'manifest.json');

  return async (req, res, next) => {
    const rawUrl = req.url || '/';
    const parsed = new URL(rawUrl, 'http://localhost');
    const pathname = parsed.pathname.startsWith('/api/harness')
      ? parsed.pathname.slice('/api/harness'.length) || '/'
      : parsed.pathname;
    const method = (req.method || 'GET').toUpperCase();

    try {
      const auth = getAuthConfig();
      const cookies = parseCookies(req.headers.cookie);
      const isAuthenticated =
        !auth.required || verifySessionToken(cookies[SESSION_COOKIE_NAME], auth.signingSecret);

      if (method === 'GET' && pathname === '/auth/session') {
        return sendJson(res, 200, {
          required: auth.required,
          authenticated: isAuthenticated,
        });
      }

      if (method === 'POST' && pathname === '/auth/login') {
        if (!auth.required) {
          return sendJson(res, 200, { required: false, authenticated: true });
        }
        if (!auth.accessKey) {
          return sendJson(res, 503, {
            error: 'HARNESS_ACCESS_KEY belum dikonfigurasi di environment server.',
          });
        }
        const body = await readBodyJson(req);
        const submitted = typeof body.accessKey === 'string' ? body.accessKey.trim() : '';
        if (!submitted || !safeEqualStrings(submitted, auth.accessKey)) {
          return sendJson(res, 401, {
            error: 'Kunci akses tidak sesuai. Periksa kembali lalu coba lagi.',
          });
        }
        const token = createSessionToken(auth.signingSecret);
        res.setHeader(
          'Set-Cookie',
          buildCookieHeader(token, SESSION_TTL_SECONDS, req, auth.isProd),
        );
        return sendJson(res, 200, { required: true, authenticated: true });
      }

      if (method === 'POST' && pathname === '/auth/logout') {
        res.setHeader('Set-Cookie', buildCookieHeader('', 0, req, auth.isProd));
        return sendJson(res, 200, { required: auth.required, authenticated: false });
      }

      if (auth.required && !isAuthenticated) {
        return sendJson(res, 401, {
          error: 'Sesi belum terautentikasi. Silakan masuk terlebih dahulu.',
        });
      }

      if (method === 'GET' && pathname === '/repos') {
        const repos = await listWorkspaceRepos(rootDir);
        return sendJson(res, 200, { repos });
      }

      if (method === 'GET' && pathname === '/docs') {
        const docs = await listDocFiles(rootDir);
        return sendJson(res, 200, { docs });
      }

      if (method === 'GET' && pathname === '/doc') {
        const requested = parsed.searchParams.get('path') || 'AGENTS.md';
        const resolved = resolveSafeDocPath(rootDir, requested);
        if (!resolved) {
          return sendJson(res, 403, { error: 'Path dokumen tidak diizinkan.' });
        }

        try {
          const [raw, stat] = await Promise.all([
            fs.readFile(resolved.absPath, 'utf8'),
            fs.stat(resolved.absPath),
          ]);
          const { frontmatter, content } = parseFrontmatter(raw);
          return sendJson(res, 200, {
            path: resolved.relPath,
            title: extractTitle(content, frontmatter, resolved.relPath),
            section: getDocSection(resolved.relPath),
            frontmatter,
            content,
            headings: extractHeadings(content),
            updatedAt: stat.mtime.toISOString(),
          });
        } catch {
          return sendJson(res, 404, { error: `Dokumen "${resolved.relPath}" tidak ditemukan.` });
        }
      }

      if (method === 'GET' && pathname === '/issues') {
        const data = await readTrackerJson(issuesFile, {
          projectKey: 'APP',
          nextNumber: 1,
          issues: [],
        });
        return sendJson(res, 200, data);
      }

      if (method === 'POST' && pathname === '/issues') {
        const body = await readBodyJson(req);
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        if (!title) {
          return sendJson(res, 400, { error: 'Judul tugas wajib diisi.' });
        }

        const data = await readTrackerJson(issuesFile, {
          projectKey: 'APP',
          nextNumber: 1,
          issues: [],
        });
        const nextNum = typeof data.nextNumber === 'number' ? data.nextNumber : data.issues.length + 1;
        const projectKey = data.projectKey || 'EVE';
        const nowIso = new Date().toISOString();

        const newIssue = {
          id: `${projectKey}-${nextNum}`,
          title,
          description: typeof body.description === 'string' ? body.description.trim() : '',
          type: body.type || 'task',
          status: body.status || 'backlog',
          priority: body.priority || 'medium',
          repo: body.repo || 'web',
          assignee: typeof body.assignee === 'string' && body.assignee.trim() ? body.assignee.trim() : 'AI Agent',
          docPath: typeof body.docPath === 'string' && body.docPath.trim() ? body.docPath.trim() : null,
          labels: Array.isArray(body.labels)
            ? body.labels.map((item) => String(item).trim()).filter(Boolean)
            : [],
          createdAt: nowIso,
          updatedAt: nowIso,
          discussions: [],
          linkedTestRunIds: [],
        };

        data.nextNumber = nextNum + 1;
        data.issues = [newIssue, ...(Array.isArray(data.issues) ? data.issues : [])];
        await writeTrackerJson(issuesFile, data);
        return sendJson(res, 201, { issue: newIssue, data });
      }

      const issueMatch = pathname.match(/^\/issues\/([^/]+)$/);
      if (method === 'PATCH' && issueMatch) {
        const issueId = decodeURIComponent(issueMatch[1]);
        const body = await readBodyJson(req);
        const data = await readTrackerJson(issuesFile, {
          projectKey: 'APP',
          nextNumber: 1,
          issues: [],
        });
        const target = data.issues.find((item) => item.id === issueId);
        if (!target) {
          return sendJson(res, 404, { error: `Tugas "${issueId}" tidak ditemukan.` });
        }

        const allowedFields = [
          'title',
          'description',
          'type',
          'status',
          'priority',
          'repo',
          'assignee',
          'docPath',
          'labels',
          'linkedTestRunIds',
        ];
        for (const field of allowedFields) {
          if (field in body) {
            if (field === 'title') {
              const trimmed = typeof body.title === 'string' ? body.title.trim() : '';
              if (!trimmed) {
                return sendJson(res, 400, { error: 'Judul tugas tidak boleh kosong.' });
              }
              target.title = trimmed;
            } else {
              target[field] = body[field];
            }
          }
        }
        target.updatedAt = new Date().toISOString();

        await writeTrackerJson(issuesFile, data);
        return sendJson(res, 200, { issue: target, data });
      }

      const discMatch = pathname.match(/^\/issues\/([^/]+)\/discussions$/);
      if (method === 'POST' && discMatch) {
        const issueId = decodeURIComponent(discMatch[1]);
        const body = await readBodyJson(req);
        const commentText = typeof body.body === 'string' ? body.body.trim() : '';
        if (!commentText) {
          return sendJson(res, 400, { error: 'Isi catatan wajib diisi.' });
        }

        const data = await readTrackerJson(issuesFile, {
          projectKey: 'APP',
          nextNumber: 1,
          issues: [],
        });
        const target = data.issues.find((item) => item.id === issueId);
        if (!target) {
          return sendJson(res, 404, { error: `Tugas "${issueId}" tidak ditemukan.` });
        }

        const nowIso = new Date().toISOString();
        const entry = {
          id: `disc-${Date.now()}`,
          author:
            typeof body.author === 'string' && body.author.trim() ? body.author.trim() : 'Product Owner',
          role: body.role === 'ai' ? 'ai' : 'human',
          kind: body.kind === 'decision' || body.kind === 'question' ? body.kind : 'comment',
          body: commentText,
          createdAt: nowIso,
        };

        target.discussions = [...(Array.isArray(target.discussions) ? target.discussions : []), entry];
        target.updatedAt = nowIso;

        await writeTrackerJson(issuesFile, data);
        return sendJson(res, 201, { discussion: entry, issue: target, data });
      }

      if (method === 'GET' && pathname === '/test-runs') {
        const data = await readTrackerJson(testRunsFile, { runs: [] });
        return sendJson(res, 200, data);
      }

      if (method === 'POST' && pathname === '/test-runs/run') {
        const body = await readBodyJson(req);
        const issueId = typeof body.issueId === 'string' && body.issueId.trim() ? body.issueId.trim() : null;
        const includeE2e = Boolean(body.includeE2e);
        const targetRepo = typeof body.targetRepo === 'string' ? body.targetRepo : 'web';
        const run = await runVerifyAndRecord({ rootDir, issueId, includeE2e, targetRepo });
        return sendJson(res, 200, { run });
      }

      if (method === 'GET' && pathname === '/artifacts') {
        const data = await readTrackerJson(artifactsManifestFile, { artifacts: [] });
        return sendJson(res, 200, data);
      }

      if (method === 'GET' && pathname === '/artifact') {
        const id = parsed.searchParams.get('id');
        if (!id) {
          return sendJson(res, 400, { error: 'Parameter id wajib diisi.' });
        }
        const data = await readTrackerJson(artifactsManifestFile, { artifacts: [] });
        const artifact = data.artifacts.find((item) => item.id === id);
        if (!artifact) {
          return sendJson(res, 404, { error: `Artifact "${id}" tidak ditemukan.` });
        }
        const targetFile = resolveSafeArtifactPath(rootDir, artifact.file);
        if (!targetFile) {
          return sendJson(res, 403, { error: 'Path artifact tidak diizinkan.' });
        }
        try {
          const content = await fs.readFile(targetFile, 'utf8');
          return sendJson(res, 200, { artifact, content });
        } catch {
          return sendJson(res, 404, { error: `File "${artifact.file}" tidak ditemukan.` });
        }
      }

      if (method === 'POST' && pathname === '/artifacts') {
        const body = await readBodyJson(req);
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const type = ['html', 'svg', 'mermaid', 'markdown', 'code'].includes(body.type)
          ? body.type
          : 'html';
        const rawSlug = typeof body.slug === 'string' && body.slug.trim() ? body.slug.trim() : title;
        const slug = rawSlug
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-+|-+$/g, '');

        if (!title) {
          return sendJson(res, 400, { error: 'Judul artifact wajib diisi.' });
        }
        if (!slug) {
          return sendJson(res, 400, { error: 'Slug artifact tidak valid.' });
        }

        const ext = ARTIFACT_EXT_MAP[type] || '.txt';
        const fileName = `${slug}${ext}`;
        const absFile = resolveSafeArtifactPath(rootDir, fileName);
        if (!absFile) {
          return sendJson(res, 403, { error: 'Nama file artifact tidak diizinkan.' });
        }

        const content =
          typeof body.content === 'string' && body.content.length > 0
            ? body.content
            : buildStarterArtifactContent(type, title);

        await fs.mkdir(path.dirname(absFile), { recursive: true });
        await fs.writeFile(absFile, content, 'utf8');

        const data = await readTrackerJson(artifactsManifestFile, { artifacts: [] });
        const nowIso = new Date().toISOString();
        const status = ['draft', 'in_review', 'approved', 'archived'].includes(body.status)
          ? body.status
          : 'draft';
        const newArtifact = {
          id: `art-${Date.now()}`,
          slug,
          title,
          description: typeof body.description === 'string' ? body.description.trim() : '',
          type,
          status,
          file: fileName,
          repo: body.repo || 'web',
          author:
            typeof body.author === 'string' && body.author.trim() ? body.author.trim() : 'AI Agent',
          version: 1,
          issueId: typeof body.issueId === 'string' && body.issueId.trim() ? body.issueId.trim() : null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        data.artifacts = [newArtifact, ...(Array.isArray(data.artifacts) ? data.artifacts : [])];
        await writeTrackerJson(artifactsManifestFile, data);
        return sendJson(res, 201, { artifact: newArtifact, content, data });
      }

      const artifactPatchMatch = pathname.match(/^\/artifacts\/([^/]+)$/);
      if (method === 'PATCH' && artifactPatchMatch) {
        const artifactId = decodeURIComponent(artifactPatchMatch[1]);
        const body = await readBodyJson(req);
        const data = await readTrackerJson(artifactsManifestFile, { artifacts: [] });
        const target = data.artifacts.find((item) => item.id === artifactId);
        if (!target) {
          return sendJson(res, 404, { error: `Artifact "${artifactId}" tidak ditemukan.` });
        }

        const allowed = ['title', 'description', 'status', 'repo', 'issueId', 'author'];
        for (const field of allowed) {
          if (field in body) {
            target[field] = body[field];
          }
        }

        let updatedContent = null;
        if (typeof body.content === 'string') {
          const targetFile = resolveSafeArtifactPath(rootDir, target.file);
          if (!targetFile) {
            return sendJson(res, 403, { error: 'Path artifact tidak diizinkan.' });
          }
          await fs.writeFile(targetFile, body.content, 'utf8');
          target.version = (typeof target.version === 'number' ? target.version : 1) + 1;
          updatedContent = body.content;
        }

        target.updatedAt = new Date().toISOString();
        await writeTrackerJson(artifactsManifestFile, data);
        return sendJson(res, 200, { artifact: target, content: updatedContent, data });
      }

      const artifactPreviewMatch = pathname.match(/^\/artifact-preview\/([^/]+)$/);
      if (method === 'GET' && artifactPreviewMatch) {
        const targetFile = resolveSafeArtifactPath(rootDir, artifactPreviewMatch[1]);
        if (!targetFile) {
          return sendJson(res, 403, { error: 'Path preview artifact tidak diizinkan.' });
        }
        const ext = path.extname(targetFile).toLowerCase();
        if (ext !== '.html' && ext !== '.svg') {
          return sendJson(res, 403, { error: 'Preview langsung hanya untuk file HTML atau SVG.' });
        }
        try {
          const content = await fs.readFile(targetFile, 'utf8');
          res.statusCode = 200;
          res.setHeader(
            'Content-Type',
            ext === '.svg' ? 'image/svg+xml; charset=utf-8' : 'text/html; charset=utf-8',
          );
          return res.end(content);
        } catch {
          return sendJson(res, 404, { error: 'File artifact tidak ditemukan.' });
        }
      }

      return next();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Internal Harness Middleware Error';
      return sendJson(res, 500, { error: message });
    }
  };
}
