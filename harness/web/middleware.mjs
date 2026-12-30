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
  if (
    relPath === 'AGENTS.md' ||
    relPath === 'README.md' ||
    relPath === 'CLAUDE.md' ||
    relPath === 'GEMINI.md' ||
    relPath === 'harness/README.md'
  ) {
    return 'Overview';
  }
  if (relPath.startsWith('harness/runbooks/')) {
    return 'Runbooks';
  }
  if (relPath.startsWith('harness/specs/')) {
    return 'Specs';
  }
  if (relPath.startsWith('harness/plans/')) {
    return 'Plans';
  }
  if (relPath.startsWith('harness/adr/')) {
    return 'ADR';
  }
  if (relPath.startsWith('harness/artifacts/')) {
    return 'Artifacts';
  }
  return 'Architecture & Rules';
}

const ROOT_ALLOWED_DOCS = [
  'AGENTS.md',
  'README.md',
  'CLAUDE.md',
  'GEMINI.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
];

function resolveSafeDocPath(rootDir, requestedRelPath) {
  if (!requestedRelPath || typeof requestedRelPath !== 'string') {
    return null;
  }
  const normalized = requestedRelPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const absTarget = path.resolve(rootDir, normalized);
  const absHarnessDir = path.resolve(rootDir, 'harness');
  const absWebDir = path.resolve(rootDir, 'harness', 'web');
  const absScriptsDir = path.resolve(rootDir, 'harness', 'scripts');

  for (const name of ROOT_ALLOWED_DOCS) {
    if (absTarget === path.resolve(rootDir, name)) {
      return { absPath: absTarget, relPath: name };
    }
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

  for (const name of ROOT_ALLOWED_DOCS) {
    const docPath = path.join(rootDir, name);
    try {
      await fs.access(docPath);
      results.push({ absPath: docPath, relPath: name });
    } catch {
      // ignore if root doc does not exist
    }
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
    Runbooks: 2,
    Specs: 3,
    Plans: 4,
    ADR: 5,
    Artifacts: 6,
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
  const artifactsCanvasFile = path.join(rootDir, 'harness', 'artifacts', 'canvas-layout.json');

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

function buildPreviewViewerHtml(fileName, content, theme, screens, initialMode, initialLayout) {
  const safeName = String(fileName).replace(/[<>&"]/g, '');
  const safePayload = JSON.stringify(content).replace(/</g, '\\u003c');
  const safeScreens = JSON.stringify(screens).replace(/</g, '\\u003c');
  const safeCurrentFile = JSON.stringify(fileName).replace(/</g, '\\u003c');
  const safeLayout = JSON.stringify(initialLayout || {}).replace(/</g, '\\u003c');
  const initialTheme = theme === 'dark' ? 'dark' : 'light';
  const startMode = initialMode === 'canvas' ? 'canvas' : 'play';

  return `<!DOCTYPE html>
<html lang="en" data-theme="${initialTheme}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <title>Preview — ${safeName}</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #f7f7f8;
      --surface: #ffffff;
      --surface-2: #f4f4f5;
      --border: #e4e4e7;
      --dot: #d4d4d8;
      --text: #18181b;
      --muted: #71717a;
      --accent: #18181b;
      --accent-fg: #fafafa;
      --focus: #27272a;
      --radius: 10px;
    }
    :root[data-theme="dark"] {
      color-scheme: dark;
      --bg: #0c0c0e;
      --surface: #18181b;
      --surface-2: #222226;
      --border: #2e2e33;
      --dot: #2e2e33;
      --text: #f4f4f5;
      --muted: #a1a1aa;
      --accent: #e4e4e7;
      --accent-fg: #18181b;
      --focus: #d4d4d8;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      height: 100vh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .toolbar {
      position: relative;
      z-index: 30;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 14px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
    }
    .left-controls, .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .group {
      display: inline-flex;
      padding: 3px;
      border-radius: var(--radius);
      border: 1px solid var(--border);
      background: var(--surface-2);
      gap: 2px;
    }
    button, a.raw-link, select {
      min-height: 30px;
      padding: 0 11px;
      border: none;
      border-radius: 7px;
      background: transparent;
      color: var(--text);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      transition: background-color 150ms ease, color 150ms ease, box-shadow 150ms ease;
    }
    button:focus-visible, a.raw-link:focus-visible {
      outline: 2px solid var(--focus);
      outline-offset: 2px;
    }
    .select-wrap { position: relative; }
    .select-trigger {
      border: 1px solid var(--border);
      background: var(--surface-2);
      border-radius: var(--radius);
      min-height: 34px;
      padding: 0 10px;
      gap: 8px;
      max-width: 260px;
      justify-content: space-between;
    }
    .select-trigger-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .select-popover {
      position: absolute;
      top: calc(100% + 6px);
      left: 0;
      z-index: 50;
      min-width: 260px;
      max-width: 340px;
      max-height: 320px;
      overflow-y: auto;
      padding: 4px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--surface);
      box-shadow: 0 12px 32px rgba(0,0,0,0.16);
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .select-item {
      width: 100%;
      min-height: 34px;
      padding: 6px 10px;
      border-radius: 8px;
      justify-content: space-between;
      gap: 10px;
      text-align: left;
      background: transparent;
      color: var(--text);
    }
    .select-item:hover { background: var(--surface-2); }
    .select-item[aria-selected="true"] {
      background: var(--surface-2);
      font-weight: 600;
    }
    .select-item-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    button[aria-pressed="true"] {
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 1px 2px rgba(0,0,0,0.08);
    }
    button.btn-secondary, a.raw-link {
      border: 1px solid var(--border);
      background: var(--surface-2);
      border-radius: var(--radius);
      min-height: 34px;
    }
    .icon-btn {
      width: 34px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    button:hover:not([aria-pressed="true"]), a.raw-link:hover {
      background: var(--border);
    }
    .meta {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .hidden { display: none !important; }
    .tour-overlay {
      position: fixed;
      inset: 0;
      z-index: 90;
    }
    .tour-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(2, 6, 23, 0.56);
    }
    .tour-ring {
      position: fixed;
      pointer-events: none;
      border-radius: 10px;
      border: 2px solid var(--accent);
      box-shadow: 0 0 0 9999px rgba(2, 6, 23, 0.62);
      transition: all 0.15s ease;
    }
    .tour-card {
      position: fixed;
      width: min(380px, calc(100vw - 24px));
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 16px;
      box-shadow: 0 18px 42px rgba(0, 0, 0, 0.28);
      color: var(--text);
      z-index: 92;
      transition: all 0.15s ease;
    }
    .tour-card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .tour-badge {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.14);
      color: var(--accent);
    }
    .tour-title {
      margin: 10px 0 0;
      font-size: 14px;
      font-weight: 600;
      color: var(--text);
    }
    .tour-desc {
      margin: 6px 0 0;
      font-size: 12.5px;
      line-height: 1.5;
      color: var(--muted);
    }
    .tour-footer {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .tour-dots {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .tour-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: var(--border);
    }
    .tour-dot.is-active {
      width: 16px;
      background: var(--accent);
    }
    .tour-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    button.tour-btn-primary {
      background: var(--accent);
      color: var(--accent-fg);
      border: 1px solid var(--accent);
      border-radius: var(--radius);
      padding: 0 12px;
      min-height: 30px;
      font-weight: 600;
    }
    button.tour-btn-primary:hover {
      background: var(--accent);
      opacity: 0.9;
    }
    .tour-cursor {
      position: fixed;
      pointer-events: none;
      z-index: 93;
      transition: top 0.38s cubic-bezier(0.22, 1, 0.36, 1), left 0.38s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .tour-cursor svg {
      display: block;
      transition: transform 0.14s ease;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));
    }
    .tour-cursor.is-pressing svg {
      transform: scale(0.76);
    }
    .tour-cursor-ripple {
      position: absolute;
      top: -9px;
      left: -9px;
      width: 22px;
      height: 22px;
      border-radius: 999px;
      border: 2px solid var(--accent);
      opacity: 0;
      pointer-events: none;
    }
    .tour-cursor-ripple.is-active {
      animation: tour-click-ripple 0.52s ease-out forwards;
    }
    @keyframes tour-click-ripple {
      0% { transform: scale(0.35); opacity: 0.9; }
      100% { transform: scale(1.9); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .tour-ring, .tour-card, .tour-cursor { transition: none; }
      .tour-cursor { display: none; }
    }

    /* Play Stage */
    .stage { flex: 1; min-height: 0; padding: 16px; overflow: auto; display: flex; justify-content: center; align-items: flex-start; }
    .stage.is-full { padding: 0; overflow: hidden; }
    .frame-wrap { background: #ffffff; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; box-shadow: 0 6px 24px rgba(0,0,0,0.08); }
    .stage.is-full .frame-wrap { width: 100% !important; height: 100% !important; flex: 1; border: none; border-radius: 0; box-shadow: none; }
    .frame-wrap.is-mobile { border-radius: 28px; border-width: 2px; }
    .frame-wrap.is-tablet { border-radius: 16px; border-width: 2px; }
    iframe { display: block; border: 0; transform-origin: top left; }

    /* Figma Board Canvas */
    .canvas-stage {
      position: relative;
      flex: 1;
      overflow: hidden;
      cursor: grab;
      touch-action: none;
      user-select: none;
      background-color: var(--bg);
      background-image: radial-gradient(var(--dot) 1.15px, transparent 1.15px);
      background-size: 20px 20px;
    }
    .canvas-stage.is-panning { cursor: grabbing; }
    .canvas-board {
      position: absolute;
      left: 0;
      top: 0;
      transform-origin: 0 0;
      will-change: transform;
    }
    .artboard {
      position: absolute;
      z-index: 10;
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 360px;
    }
    .group-box {
      position: absolute;
      z-index: 1;
      border-radius: 14px;
      border: 1.5px solid rgba(113,113,122,0.35);
      background: rgba(113,113,122,0.06);
      display: flex;
      flex-direction: column;
      cursor: grab;
    }
    .group-box:active { cursor: grabbing; }
    .group-box[data-color="blue"] { border-color: rgba(59,130,246,0.45); background: rgba(59,130,246,0.07); }
    .group-box[data-color="green"] { border-color: rgba(16,185,129,0.45); background: rgba(16,185,129,0.07); }
    .group-box[data-color="amber"] { border-color: rgba(245,158,11,0.45); background: rgba(245,158,11,0.07); }
    .group-box[data-color="purple"] { border-color: rgba(168,85,247,0.45); background: rgba(168,85,247,0.07); }
    .group-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 10px;
      cursor: grab;
      border-bottom: 1px dashed rgba(113,113,122,0.25);
    }
    .group-head:active { cursor: grabbing; }
    .group-title {
      font-size: 12px;
      font-weight: 700;
      color: var(--text);
      background: transparent;
      border: none;
      padding: 2px 4px;
      border-radius: 4px;
      min-width: 80px;
      flex: 1;
    }
    .group-title:focus { outline: 1.5px solid var(--focus); background: var(--surface); }
    .group-actions { display: inline-flex; align-items: center; gap: 4px; }
    .group-btn {
      min-height: 22px;
      padding: 0 6px;
      font-size: 11px;
      border-radius: 5px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .group-btn:hover { color: var(--text); background: var(--surface-2); }
    .group-resize {
      position: absolute;
      right: 4px;
      bottom: 4px;
      width: 16px;
      height: 16px;
      cursor: nwse-resize;
      opacity: 0.55;
    }
    .group-resize:hover { opacity: 1; }
    .artboard-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 4px 8px;
      border-radius: 8px;
      background: var(--surface);
      border: 1px solid var(--border);
      cursor: grab;
      box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }
    .artboard-head:active { cursor: grabbing; }
    .artboard-title { font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .artboard-meta { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: var(--muted); flex-shrink: 0; }
    .artboard-box {
      position: relative;
      display: block;
      padding: 0;
      width: 360px;
      height: 225px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: #ffffff;
      overflow: hidden;
      box-shadow: 0 6px 20px rgba(0,0,0,0.08);
      cursor: pointer;
      transition: border-color 150ms ease, box-shadow 150ms ease;
    }
    .artboard-box:focus-visible {
      outline: 2px solid var(--focus);
      outline-offset: 2px;
    }
    .artboard-box:hover {
      border-color: var(--accent);
    }
    .artboard.is-selected .artboard-head {
      border-color: var(--accent);
      box-shadow: 0 0 0 1.5px var(--accent);
    }
    .artboard.is-selected .artboard-box {
      border-color: var(--accent);
      box-shadow: 0 0 0 2px var(--accent), 0 8px 24px rgba(0,0,0,0.12);
    }
    .artboard-box iframe { position: absolute; top: 0; left: 0; pointer-events: none; width: 1280px; height: 800px; transform: scale(0.28125); transform-origin: top left; }
    .artboard-play {
      position: absolute;
      right: 10px;
      bottom: 10px;
      padding: 5px 11px;
      border-radius: 8px;
      background: var(--accent);
      color: var(--accent-fg);
      font-size: 11px;
      font-weight: 600;
      opacity: 0;
      cursor: pointer;
      transition: opacity 150ms ease;
    }
    .artboard-box:hover .artboard-play,
    .artboard.is-selected .artboard-play { opacity: 1; }
    .group-box.is-selected {
      border-width: 2px;
      border-color: var(--accent) !important;
      box-shadow: 0 0 0 2px color-mix(in oklab, var(--accent) 28%, transparent);
    }
    .canvas-stage.is-commenting { cursor: crosshair !important; }
    .canvas-stage.is-commenting * { cursor: crosshair !important; }
    .comment-pin {
      position: absolute;
      z-index: 25;
      transform: translate(-50%, -100%);
    }
    .comment-dot {
      width: 28px;
      height: 28px;
      min-height: 28px;
      padding: 0;
      border-radius: 999px 999px 999px 4px;
      background: var(--accent);
      color: var(--accent-fg);
      border: 2px solid var(--surface);
      font-size: 11px;
      font-weight: 700;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.22);
      cursor: grab;
    }
    .comment-dot.is-resolved {
      background: #10b981;
      color: #ffffff;
    }
    .comment-popover {
      position: absolute;
      top: 0;
      left: 36px;
      width: 256px;
      padding: 10px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--surface);
      box-shadow: 0 12px 32px rgba(0,0,0,0.18);
      display: flex;
      flex-direction: column;
      gap: 8px;
      z-index: 40;
      cursor: default !important;
      user-select: text;
    }
    .comment-popover-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .comment-textarea {
      width: 100%;
      min-height: 64px;
      resize: vertical;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text);
      padding: 7px 9px;
      font-family: inherit;
      font-size: 12px;
      line-height: 1.45;
    }
    .comment-textarea:focus { outline: 2px solid var(--focus); outline-offset: 1px; }
    .comment-body {
      margin: 0;
      font-size: 12px;
      line-height: 1.5;
      color: var(--text);
      white-space: pre-wrap;
      word-break: break-word;
      padding: 4px 2px;
    }
    .comment-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .canvas-hint {
      position: absolute;
      left: 14px;
      bottom: 14px;
      z-index: 15;
      max-width: calc(100vw - 28px);
      padding: 5px 10px;
      border-radius: 8px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-size: 11px;
      color: var(--muted);
      pointer-events: none;
    }
    @media (max-width: 640px) {
      .toolbar { padding: 8px 10px; gap: 6px; }
      .left-controls, .controls { width: 100%; gap: 6px; }
      .group { max-width: 100%; overflow-x: auto; }
      .select-trigger { max-width: 165px; }
      button, a.raw-link, select { min-height: 36px; }
      .canvas-hint { display: none; }
    }
    .canvas-save-status {
      position: absolute;
      right: 14px;
      bottom: 14px;
      z-index: 15;
      padding: 5px 10px;
      border-radius: 8px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: var(--muted);
      opacity: 0.7;
      pointer-events: none;
      transition: opacity 200ms ease;
    }
    @media (prefers-reduced-motion: reduce) {
      * { transition: none !important; }
    }
  </style>
</head>
<body>
  <header class="toolbar">
    <div class="left-controls">
      <a class="raw-link" href="/?tab=artifacts" title="Kembali ke Portal">← Portal</a>
      <div class="group" role="group" aria-label="Mode">
        <button type="button" data-mode="canvas" aria-pressed="${startMode === 'canvas'}">Canvas</button>
        <button type="button" data-mode="play" aria-pressed="${startMode === 'play'}">Play</button>
      </div>
      <div id="playScreenControls" class="left-controls ${startMode === 'canvas' ? 'hidden' : ''}">
        <div class="select-wrap" id="screenSelectWrap">
          <button type="button" class="select-trigger" id="screenTrigger" aria-haspopup="listbox" aria-expanded="false">
            <span class="select-trigger-text" id="screenTriggerText">${safeName}</span>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" style="flex-shrink:0;opacity:.7">
              <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          <div class="select-popover hidden" id="screenPopover" role="listbox" aria-label="Select screen"></div>
        </div>
        <button type="button" class="btn-secondary" id="prevBtn" title="Previous screen">Prev</button>
        <span class="meta" id="screenIndex">1 / 1</span>
        <button type="button" class="btn-secondary" id="nextBtn" title="Next screen">Next</button>
      </div>
    </div>

    <div class="controls">
      <div id="playViewportControls" class="controls ${startMode === 'canvas' ? 'hidden' : ''}">
        <div class="group" role="group" aria-label="Viewport">
          <button type="button" data-vp="full" aria-pressed="true">Full</button>
          <button type="button" data-vp="desktop" aria-pressed="false">Desktop 1440px</button>
          <button type="button" data-vp="tablet" aria-pressed="false">Tablet 768px</button>
          <button type="button" data-vp="mobile" aria-pressed="false">Mobile 390px</button>
        </div>
        <span class="meta" id="scaleLabel">100%</span>
      </div>
      <div id="canvasZoomControls" class="left-controls ${startMode === 'play' ? 'hidden' : ''}">
        <div class="group" role="group" aria-label="Canvas Zoom">
          <button type="button" id="canvasZoomOut">-</button>
          <button type="button" id="canvasZoomReset" class="meta">100%</button>
          <button type="button" id="canvasZoomIn">+</button>
        </div>
        <button type="button" class="btn-secondary" id="addGroupBtn">+ Group</button>
        <button type="button" class="btn-secondary" id="commentModeBtn" aria-pressed="false">+ Comment</button>
        <button type="button" class="btn-secondary" id="canvasResetPos">Fit View</button>
      </div>
      <button type="button" class="btn-secondary" id="canvasTourBtn" title="Mulai tour Canvas & Play">Tour</button>
      <button type="button" class="btn-secondary icon-btn" id="themeBtn" aria-label="Toggle theme" title="Toggle theme"></button>
      <a class="raw-link icon-btn" id="rawLink" href="?raw=1" aria-label="Buka layar penuh (Raw)" title="Buka layar penuh (Raw)">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </a>
    </div>
  </header>

  <main class="stage is-full ${startMode === 'canvas' ? 'hidden' : ''}" id="playStage">
    <div class="frame-wrap" id="frameWrap">
      <iframe id="stageFrame" title="Preview ${safeName}" sandbox="allow-scripts"></iframe>
    </div>
  </main>

  <main class="canvas-stage ${startMode === 'play' ? 'hidden' : ''}" id="canvasStage">
    <div class="canvas-board" id="canvasBoard"></div>
    <div class="canvas-hint">Klik untuk select · Geser untuk pindah · Double-klik atau klik Play untuk Play · Ctrl/Cmd + Scroll untuk zoom</div>
    <div class="canvas-save-status" id="saveStatus">Saved</div>
  </main>

  <div id="canvasTourOverlay" class="tour-overlay hidden" role="dialog" aria-modal="true" aria-labelledby="canvasTourTitle" aria-describedby="canvasTourDesc">
    <div id="canvasTourBackdrop" class="tour-backdrop"></div>
    <div id="canvasTourRing" class="tour-ring hidden" aria-hidden="true"></div>
    <div id="canvasTourCursor" class="tour-cursor hidden" aria-hidden="true">
      <span id="canvasTourRipple" class="tour-cursor-ripple"></span>
      <svg viewBox="0 0 24 24" width="22" height="22">
        <path d="M5 3.5L18.5 11.5L12.2 13.4L9.2 19.5L5 3.5Z" fill="#0f172a" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>
    </div>
    <div id="canvasTourCard" class="tour-card">
      <div class="tour-card-top">
        <span id="canvasTourBadge" class="tour-badge">Langkah 1 / 5</span>
        <button type="button" id="canvasTourSkip" class="btn-secondary" style="min-height:26px;padding:0 8px;font-size:11px;">Lewati</button>
      </div>
      <h2 id="canvasTourTitle" class="tour-title"></h2>
      <p id="canvasTourDesc" class="tour-desc"></p>
      <div class="tour-footer">
        <div id="canvasTourDots" class="tour-dots" aria-hidden="true"></div>
        <div class="tour-actions">
          <button type="button" id="canvasTourPrev" class="btn-secondary" style="min-height:30px;padding:0 10px;">Kembali</button>
          <button type="button" id="canvasTourNext" class="tour-btn-primary">Lanjut</button>
        </div>
      </div>
    </div>
  </div>

  <script>
    (function () {
      var screens = ${safeScreens};
      var currentFile = ${safeCurrentFile};
      var currentMode = ${JSON.stringify(startMode)};
      var savedLayout = ${safeLayout};
      var currentVp = 'full';
      var canvasZoom = typeof savedLayout.zoom === 'number' ? savedLayout.zoom : 1;
      var pan = savedLayout.pan && typeof savedLayout.pan.x === 'number' ? savedLayout.pan : { x: 40, y: 40 };
      var positions = savedLayout.positions && typeof savedLayout.positions === 'object' ? savedLayout.positions : {};
      var groups = Array.isArray(savedLayout.groups) ? savedLayout.groups : [];
      var comments = Array.isArray(savedLayout.comments) ? savedLayout.comments : [];
      var GROUP_COLORS = ['neutral', 'blue', 'green', 'amber', 'purple'];
      var selectedCanvasItem = null;
      var openCommentId = null;
      var editingCommentId = null;
      var isCommentMode = false;
      var saveTimer = null;
      var contentCache = {};
      contentCache[currentFile] = ${safePayload};

      var frame = document.getElementById('stageFrame');
      var wrap = document.getElementById('frameWrap');
      var playStage = document.getElementById('playStage');
      var canvasStage = document.getElementById('canvasStage');
      var canvasBoard = document.getElementById('canvasBoard');
      var scaleLabel = document.getElementById('scaleLabel');
      var screenSelectWrap = document.getElementById('screenSelectWrap');
      var screenTrigger = document.getElementById('screenTrigger');
      var screenTriggerText = document.getElementById('screenTriggerText');
      var screenPopover = document.getElementById('screenPopover');
      var screenIndex = document.getElementById('screenIndex');
      var rawLink = document.getElementById('rawLink');
      var playScreenControls = document.getElementById('playScreenControls');
      var playViewportControls = document.getElementById('playViewportControls');
      var canvasZoomControls = document.getElementById('canvasZoomControls');
      var modeButtons = Array.prototype.slice.call(document.querySelectorAll('[data-mode]'));
      var vpButtons = Array.prototype.slice.call(document.querySelectorAll('[data-vp]'));

      if (!screens.length) {
        screens = [{ id: currentFile, title: currentFile, file: currentFile, status: 'draft', version: 1 }];
      }

      var saveStatus = document.getElementById('saveStatus');
      screens.forEach(function (s, i) {
        if (!positions[s.file]) {
          positions[s.file] = { x: (i % 3) * 400, y: Math.floor(i / 3) * 290 };
        }
      });

      function persistLayout(immediate) {
        if (saveTimer) clearTimeout(saveTimer);
        var run = function () {
          if (saveStatus) {
            saveStatus.style.opacity = '0.9';
            saveStatus.textContent = 'Saving...';
          }
          fetch('/api/harness/artifact-canvas?file=' + encodeURIComponent(currentFile), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              pan: pan,
              zoom: canvasZoom,
              positions: positions,
              groups: groups,
              comments: comments
            })
          })
            .then(function () {
              if (saveStatus) {
                saveStatus.textContent = 'Saved';
                saveStatus.style.opacity = '0.65';
              }
            })
            .catch(function () {
              if (saveStatus) {
                saveStatus.textContent = 'Save error';
                saveStatus.style.opacity = '1';
              }
            });
        };
        if (immediate) run();
        else saveTimer = setTimeout(run, 650);
      }

      function closeScreenPopover() {
        screenPopover.classList.add('hidden');
        screenTrigger.setAttribute('aria-expanded', 'false');
      }

      screens.forEach(function (s) {
        var itemBtn = document.createElement('button');
        itemBtn.type = 'button';
        itemBtn.className = 'select-item';
        itemBtn.setAttribute('role', 'option');
        itemBtn.setAttribute('data-file', s.file);
        itemBtn.setAttribute('aria-selected', String(s.file === currentFile));
        var lbl = document.createElement('span');
        lbl.className = 'select-item-label';
        lbl.textContent = s.title;
        var chk = document.createElement('span');
        chk.className = 'meta';
        chk.textContent = s.file === currentFile ? '✓' : 'v' + (s.version || 1);
        itemBtn.appendChild(lbl);
        itemBtn.appendChild(chk);
        itemBtn.addEventListener('click', function () {
          selectScreen(s.file);
          closeScreenPopover();
        });
        screenPopover.appendChild(itemBtn);
      });

      screenTrigger.addEventListener('click', function (e) {
        e.stopPropagation();
        var willOpen = screenPopover.classList.contains('hidden');
        screenPopover.classList.toggle('hidden', !willOpen);
        screenTrigger.setAttribute('aria-expanded', String(willOpen));
      });

      document.addEventListener('click', function (e) {
        if (!screenSelectWrap.contains(e.target)) closeScreenPopover();
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeScreenPopover();
      });

      function fetchScreenContent(file) {
        if (typeof contentCache[file] === 'string') {
          return Promise.resolve(contentCache[file]);
        }
        return fetch('/api/harness/artifact-preview/' + encodeURIComponent(file) + '?raw=1')
          .then(function (r) { return r.text(); })
          .then(function (txt) {
            contentCache[file] = txt;
            return txt;
          });
      }

      function updateScreenMeta() {
        var idx = screens.findIndex(function (s) { return s.file === currentFile; });
        var active = screens[idx >= 0 ? idx : 0];
        screenIndex.textContent = (idx >= 0 ? idx + 1 : 1) + ' / ' + screens.length;
        screenTriggerText.textContent = active ? active.title : currentFile;
        Array.prototype.slice.call(screenPopover.querySelectorAll('.select-item')).forEach(function (el) {
          var f = el.getAttribute('data-file');
          var isSel = f === currentFile;
          el.setAttribute('aria-selected', String(isSel));
          var s = screens.find(function (x) { return x.file === f; });
          el.lastChild.textContent = isSel ? '✓' : 'v' + ((s && s.version) || 1);
        });
        rawLink.href = '/api/harness/artifact-preview/' + encodeURIComponent(currentFile) + '?raw=1';
      }

      function selectScreen(file) {
        currentFile = file;
        updateScreenMeta();
        var url = new URL(window.location.href);
        url.pathname = '/api/harness/artifact-preview/' + encodeURIComponent(file);
        window.history.replaceState(null, '', url.toString());
        fetchScreenContent(file).then(function (html) {
          if (currentFile === file) frame.srcdoc = html;
        });
      }

      var specs = {
        desktop: { width: 1440, height: 900 },
        tablet: { width: 768, height: 900 },
        mobile: { width: 390, height: 800 }
      };

      function layoutPlay() {
        wrap.classList.remove('is-mobile', 'is-tablet');
        if (currentVp === 'full') {
          playStage.classList.add('is-full');
          frame.style.width = '100%';
          frame.style.height = '100%';
          frame.style.transform = 'none';
          wrap.style.width = '100%';
          wrap.style.height = '100%';
          scaleLabel.textContent = '100%';
          return;
        }
        playStage.classList.remove('is-full');
        if (currentVp === 'mobile') wrap.classList.add('is-mobile');
        if (currentVp === 'tablet') wrap.classList.add('is-tablet');
        var cfg = specs[currentVp];
        var avail = Math.max(280, playStage.clientWidth - 32);
        var scale = Math.min(1, avail / cfg.width);
        wrap.style.width = Math.round(cfg.width * scale) + 'px';
        wrap.style.height = Math.round(cfg.height * scale) + 'px';
        frame.style.width = cfg.width + 'px';
        frame.style.height = cfg.height + 'px';
        frame.style.transform = 'scale(' + scale.toFixed(3) + ')';
        scaleLabel.textContent = Math.round(scale * 100) + '%';
      }

      function applyBoardTransform() {
        canvasBoard.style.transform = 'translate(' + pan.x + 'px, ' + pan.y + 'px) scale(' + canvasZoom + ')';
        canvasStage.style.backgroundPosition = pan.x + 'px ' + pan.y + 'px';
        document.getElementById('canvasZoomReset').textContent = Math.round(canvasZoom * 100) + '%';
      }

      function updateCanvasSelection() {
        Array.prototype.slice.call(canvasBoard.querySelectorAll('.artboard')).forEach(function (el) {
          var isSel = selectedCanvasItem && selectedCanvasItem.type === 'screen' && selectedCanvasItem.id === el.getAttribute('data-file');
          el.classList.toggle('is-selected', Boolean(isSel));
        });
        Array.prototype.slice.call(canvasBoard.querySelectorAll('.group-box')).forEach(function (el) {
          var isSel = selectedCanvasItem && selectedCanvasItem.type === 'group' && selectedCanvasItem.id === el.getAttribute('data-group-id');
          el.classList.toggle('is-selected', Boolean(isSel));
        });
      }

      function renderGroups() {
        Array.prototype.slice.call(canvasBoard.querySelectorAll('.group-box')).forEach(function (el) {
          el.remove();
        });
        groups.forEach(function (g) {
          var box = document.createElement('div');
          box.className = 'group-box' + (selectedCanvasItem && selectedCanvasItem.type === 'group' && selectedCanvasItem.id === g.id ? ' is-selected' : '');
          box.setAttribute('data-group-id', g.id);
          box.setAttribute('data-color', g.color || 'neutral');
          box.style.left = g.x + 'px';
          box.style.top = g.y + 'px';
          box.style.width = g.width + 'px';
          box.style.height = g.height + 'px';

          var head = document.createElement('div');
          head.className = 'group-head';
          var titleInput = document.createElement('input');
          titleInput.type = 'text';
          titleInput.className = 'group-title';
          titleInput.value = g.title || 'Group';
          titleInput.setAttribute('aria-label', 'Group name');
          titleInput.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
          titleInput.addEventListener('change', function () {
            g.title = titleInput.value.trim() || 'Group';
            persistLayout(true);
          });

          var actions = document.createElement('div');
          actions.className = 'group-actions';
          var colorBtn = document.createElement('button');
          colorBtn.type = 'button';
          colorBtn.className = 'group-btn';
          colorBtn.textContent = 'Color';
          colorBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
          colorBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            var idx = GROUP_COLORS.indexOf(g.color || 'neutral');
            g.color = GROUP_COLORS[(idx + 1) % GROUP_COLORS.length];
            box.setAttribute('data-color', g.color);
            persistLayout(true);
          });

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'group-btn';
          delBtn.textContent = '×';
          delBtn.title = 'Delete group';
          delBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
          delBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            groups = groups.filter(function (item) { return item.id !== g.id; });
            renderGroups();
            persistLayout(true);
          });

          actions.appendChild(colorBtn);
          actions.appendChild(delBtn);
          head.appendChild(titleInput);
          head.appendChild(actions);

          function startGroupDrag(e, handleEl) {
            if (isCommentMode) return;
            e.stopPropagation();
            selectedCanvasItem = { type: 'group', id: g.id };
            updateCanvasSelection();
            var startX = e.clientX;
            var startY = e.clientY;
            var origX = g.x;
            var origY = g.y;
            var moved = false;
            var childOrigins = {};
            screens.forEach(function (s) {
              var p = positions[s.file];
              if (!p) return;
              var cx = p.x + 180;
              var cy = p.y + 112;
              if (cx >= g.x && cx <= g.x + g.width && cy >= g.y && cy <= g.y + g.height) {
                childOrigins[s.file] = { x: p.x, y: p.y };
              }
            });
            var commentOrigins = captureChildComments(g.x, g.y, g.x + g.width, g.y + g.height);
            handleEl.setPointerCapture(e.pointerId);
            function onMove(ev) {
              var dx = (ev.clientX - startX) / canvasZoom;
              var dy = (ev.clientY - startY) / canvasZoom;
              if (Math.abs(ev.clientX - startX) > 3 || Math.abs(ev.clientY - startY) > 3) moved = true;
              if (!moved) return;
              g.x = Math.round(origX + dx);
              g.y = Math.round(origY + dy);
              box.style.left = g.x + 'px';
              box.style.top = g.y + 'px';
              Object.keys(childOrigins).forEach(function (file) {
                positions[file] = {
                  x: Math.round(childOrigins[file].x + dx),
                  y: Math.round(childOrigins[file].y + dy),
                };
                var art = canvasBoard.querySelector('.artboard[data-file="' + CSS.escape(file) + '"]');
                if (art) {
                  art.style.left = positions[file].x + 'px';
                  art.style.top = positions[file].y + 'px';
                }
              });
              moveChildComments(commentOrigins, dx, dy);
            }
            function onUp(ev) {
              handleEl.releasePointerCapture(ev.pointerId);
              handleEl.removeEventListener('pointermove', onMove);
              handleEl.removeEventListener('pointerup', onUp);
              if (moved) persistLayout(false);
            }
            handleEl.addEventListener('pointermove', onMove);
            handleEl.addEventListener('pointerup', onUp);
          }

          head.addEventListener('pointerdown', function (e) { startGroupDrag(e, head); });
          box.addEventListener('pointerdown', function (e) {
            if (e.target === box) startGroupDrag(e, box);
          });

          var resizeHandle = document.createElement('div');
          resizeHandle.className = 'group-resize';
          resizeHandle.title = 'Resize group';
          resizeHandle.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M10 14l4-4M6 14l8-8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
          resizeHandle.addEventListener('pointerdown', function (e) {
            e.stopPropagation();
            var startX = e.clientX;
            var startY = e.clientY;
            var origW = g.width;
            var origH = g.height;
            resizeHandle.setPointerCapture(e.pointerId);
            function onMove(ev) {
              g.width = Math.max(240, Math.round(origW + (ev.clientX - startX) / canvasZoom));
              g.height = Math.max(180, Math.round(origH + (ev.clientY - startY) / canvasZoom));
              box.style.width = g.width + 'px';
              box.style.height = g.height + 'px';
            }
            function onUp(ev) {
              resizeHandle.releasePointerCapture(ev.pointerId);
              resizeHandle.removeEventListener('pointermove', onMove);
              resizeHandle.removeEventListener('pointerup', onUp);
              persistLayout(false);
            }
            resizeHandle.addEventListener('pointermove', onMove);
            resizeHandle.addEventListener('pointerup', onUp);
          });

          box.appendChild(head);
          box.appendChild(resizeHandle);
          canvasBoard.appendChild(box);
        });
      }

      function captureChildComments(minX, minY, maxX, maxY) {
        var map = {};
        comments.forEach(function (c) {
          if (c.x >= minX && c.x <= maxX && c.y >= minY && c.y <= maxY) {
            map[c.id] = { x: c.x, y: c.y };
          }
        });
        return map;
      }

      function moveChildComments(commentOrigins, dx, dy) {
        comments.forEach(function (c) {
          var orig = commentOrigins[c.id];
          if (!orig) return;
          c.x = Math.round(orig.x + dx);
          c.y = Math.round(orig.y + dy);
          var pinEl = canvasBoard.querySelector('.comment-pin[data-comment-id="' + CSS.escape(c.id) + '"]');
          if (pinEl) {
            pinEl.style.left = c.x + 'px';
            pinEl.style.top = c.y + 'px';
          }
        });
      }

      function renderComments() {
        Array.prototype.slice.call(canvasBoard.querySelectorAll('.comment-pin')).forEach(function (el) {
          el.remove();
        });
        comments.forEach(function (c, idx) {
          var pin = document.createElement('div');
          pin.className = 'comment-pin';
          pin.setAttribute('data-comment-id', c.id);
          pin.style.left = c.x + 'px';
          pin.style.top = c.y + 'px';

          var dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'comment-dot' + (c.resolved ? ' is-resolved' : '');
          dot.textContent = c.resolved ? '✓' : String(idx + 1);
          dot.title = c.text ? c.text : 'Comment #' + (idx + 1);

          dot.addEventListener('pointerdown', function (e) {
            e.stopPropagation();
            var startX = e.clientX;
            var startY = e.clientY;
            var origX = c.x;
            var origY = c.y;
            var moved = false;
            dot.setPointerCapture(e.pointerId);
            function onMove(ev) {
              var dx = ev.clientX - startX;
              var dy = ev.clientY - startY;
              if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
              if (!moved) return;
              c.x = Math.round(origX + dx / canvasZoom);
              c.y = Math.round(origY + dy / canvasZoom);
              pin.style.left = c.x + 'px';
              pin.style.top = c.y + 'px';
            }
            function onUp(ev) {
              dot.releasePointerCapture(ev.pointerId);
              dot.removeEventListener('pointermove', onMove);
              dot.removeEventListener('pointerup', onUp);
              if (moved) {
                persistLayout(false);
              } else {
                openCommentId = openCommentId === c.id ? null : c.id;
                editingCommentId = !c.text ? c.id : null;
                renderComments();
              }
            }
            dot.addEventListener('pointermove', onMove);
            dot.addEventListener('pointerup', onUp);
          });

          pin.appendChild(dot);

          if (openCommentId === c.id) {
            var pop = document.createElement('div');
            pop.className = 'comment-popover';
            pop.addEventListener('pointerdown', function (e) { e.stopPropagation(); });

            var pHead = document.createElement('div');
            pHead.className = 'comment-popover-head';
            var label = document.createElement('span');
            label.className = 'meta';
            label.textContent = 'Comment #' + (idx + 1);
            var closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'group-btn';
            closeBtn.textContent = 'Close';
            closeBtn.addEventListener('click', function () {
              openCommentId = null;
              renderComments();
            });
            pHead.appendChild(label);
            pHead.appendChild(closeBtn);

            var isEditing = !c.text || editingCommentId === c.id;
            if (isEditing) {
              var ta = document.createElement('textarea');
              ta.className = 'comment-textarea';
              ta.placeholder = 'Tulis catatan revisi atau feedback...';
              ta.value = c.text || '';
              var saveComment = function () {
                var trimmed = ta.value.trim();
                if (!trimmed) return;
                c.text = trimmed;
                dot.title = c.text;
                editingCommentId = null;
                renderComments();
                persistLayout(true);
              };
              ta.addEventListener('keydown', function (e) {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  saveComment();
                }
              });

              var editActions = document.createElement('div');
              editActions.className = 'comment-actions';
              var saveBtn = document.createElement('button');
              saveBtn.type = 'button';
              saveBtn.className = 'group-btn';
              saveBtn.textContent = 'Save';
              saveBtn.addEventListener('click', saveComment);
              editActions.appendChild(saveBtn);

              if (c.text) {
                var cancelBtn = document.createElement('button');
                cancelBtn.type = 'button';
                cancelBtn.className = 'group-btn';
                cancelBtn.textContent = 'Cancel';
                cancelBtn.addEventListener('click', function () {
                  editingCommentId = null;
                  renderComments();
                });
                editActions.appendChild(cancelBtn);
              }

              pop.appendChild(pHead);
              pop.appendChild(ta);
              pop.appendChild(editActions);
              pin.appendChild(pop);
              setTimeout(function () { ta.focus(); }, 0);
            } else {
              var bodyP = document.createElement('p');
              bodyP.className = 'comment-body';
              bodyP.textContent = c.text;

              var pActions = document.createElement('div');
              pActions.className = 'comment-actions';
              var leftActs = document.createElement('div');
              leftActs.className = 'group-actions';

              var editBtn = document.createElement('button');
              editBtn.type = 'button';
              editBtn.className = 'group-btn';
              editBtn.textContent = 'Edit';
              editBtn.addEventListener('click', function () {
                editingCommentId = c.id;
                renderComments();
              });

              var resolveBtn = document.createElement('button');
              resolveBtn.type = 'button';
              resolveBtn.className = 'group-btn';
              resolveBtn.textContent = c.resolved ? 'Reopen' : 'Resolve ✓';
              resolveBtn.addEventListener('click', function () {
                c.resolved = !c.resolved;
                renderComments();
                persistLayout(true);
              });

              var delBtn = document.createElement('button');
              delBtn.type = 'button';
              delBtn.className = 'group-btn';
              delBtn.textContent = 'Delete';
              delBtn.addEventListener('click', function () {
                comments = comments.filter(function (item) { return item.id !== c.id; });
                if (openCommentId === c.id) openCommentId = null;
                renderComments();
                persistLayout(true);
              });

              leftActs.appendChild(editBtn);
              leftActs.appendChild(resolveBtn);
              pActions.appendChild(leftActs);
              pActions.appendChild(delBtn);
              pop.appendChild(pHead);
              pop.appendChild(bodyP);
              pop.appendChild(pActions);
              pin.appendChild(pop);
            }
          }

          canvasBoard.appendChild(pin);
        });
      }

      var canvasBuilt = false;
      function renderCanvas() {
        renderGroups();
        renderComments();
        if (!canvasBuilt) {
          canvasBuilt = true;
          screens.forEach(function (s) {
            var board = document.createElement('div');
            board.className = 'artboard';
            board.setAttribute('data-file', s.file);

            var head = document.createElement('div');
            head.className = 'artboard-head';
            head.title = 'Geser untuk memindahkan screen';
            var title = document.createElement('span');
            title.className = 'artboard-title';
            title.textContent = s.title;
            var meta = document.createElement('span');
            meta.className = 'artboard-meta';
            meta.textContent = 'v' + (s.version || 1);
            head.appendChild(title);
            head.appendChild(meta);

            head.addEventListener('pointerdown', function (e) {
              if (isCommentMode) return;
              e.stopPropagation();
              selectedCanvasItem = { type: 'screen', id: s.file };
              updateCanvasSelection();
              var startX = e.clientX;
              var startY = e.clientY;
              var orig = positions[s.file];
              var screenComments = captureChildComments(orig.x, orig.y - 36, orig.x + 360, orig.y + 230);
              head.setPointerCapture(e.pointerId);
              function onMove(ev) {
                var dx = (ev.clientX - startX) / canvasZoom;
                var dy = (ev.clientY - startY) / canvasZoom;
                positions[s.file] = {
                  x: Math.round(orig.x + dx),
                  y: Math.round(orig.y + dy),
                };
                board.style.left = positions[s.file].x + 'px';
                board.style.top = positions[s.file].y + 'px';
                moveChildComments(screenComments, dx, dy);
              }
              function onUp(ev) {
                head.releasePointerCapture(ev.pointerId);
                head.removeEventListener('pointermove', onMove);
                head.removeEventListener('pointerup', onUp);
                persistLayout(false);
              }
              head.addEventListener('pointermove', onMove);
              head.addEventListener('pointerup', onUp);
            });

            var box = document.createElement('div');
            box.setAttribute('role', 'button');
            box.setAttribute('tabindex', '0');
            box.setAttribute('aria-label', 'Play ' + s.title);
            box.className = 'artboard-box' + (s.file === currentFile ? ' is-active' : '');
            box.setAttribute('data-file', s.file);
            var ifr = document.createElement('iframe');
            ifr.setAttribute('sandbox', 'allow-scripts');
            ifr.setAttribute('tabindex', '-1');
            ifr.setAttribute('scrolling', 'no');
            ifr.title = s.title;
            var playBadge = document.createElement('button');
            playBadge.type = 'button';
            playBadge.className = 'artboard-play';
            playBadge.textContent = 'Play';
            playBadge.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
            playBadge.addEventListener('click', function (e) {
              e.stopPropagation();
              selectScreen(s.file);
              setMode('play');
            });
            box.appendChild(ifr);
            box.appendChild(playBadge);

            box.addEventListener('pointerdown', function (e) {
              if (isCommentMode) return;
              e.stopPropagation();
              selectedCanvasItem = { type: 'screen', id: s.file };
              updateCanvasSelection();
              var startX = e.clientX;
              var startY = e.clientY;
              var orig = positions[s.file];
              var screenComments = captureChildComments(orig.x, orig.y - 36, orig.x + 360, orig.y + 230);
              var moved = false;
              box.setPointerCapture(e.pointerId);
              function onMove(ev) {
                var dx = ev.clientX - startX;
                var dy = ev.clientY - startY;
                if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
                if (!moved) return;
                var zdx = dx / canvasZoom;
                var zdy = dy / canvasZoom;
                positions[s.file] = {
                  x: Math.round(orig.x + zdx),
                  y: Math.round(orig.y + zdy),
                };
                board.style.left = positions[s.file].x + 'px';
                board.style.top = positions[s.file].y + 'px';
                moveChildComments(screenComments, zdx, zdy);
              }
              function onUp(ev) {
                box.releasePointerCapture(ev.pointerId);
                box.removeEventListener('pointermove', onMove);
                box.removeEventListener('pointerup', onUp);
                if (moved) persistLayout(false);
              }
              box.addEventListener('pointermove', onMove);
              box.addEventListener('pointerup', onUp);
            });
            box.addEventListener('dblclick', function (e) {
              e.stopPropagation();
              selectScreen(s.file);
              setMode('play');
            });
            box.addEventListener('keydown', function (e) {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                selectScreen(s.file);
                setMode('play');
              }
            });

            board.appendChild(head);
            board.appendChild(box);
            canvasBoard.appendChild(board);

            fetchScreenContent(s.file).then(function (html) {
              ifr.srcdoc = html;
            });
          });
        }

        Array.prototype.slice.call(canvasBoard.querySelectorAll('.artboard')).forEach(function (board) {
          var file = board.getAttribute('data-file');
          var pos = positions[file] || { x: 0, y: 0 };
          board.style.left = pos.x + 'px';
          board.style.top = pos.y + 'px';
          var box = board.querySelector('.artboard-box');
          box.classList.toggle('is-active', file === currentFile);
        });
        applyBoardTransform();
      }

      canvasStage.addEventListener('pointerdown', function (e) {
        if (isCommentMode) {
          if (e.target.closest && e.target.closest('.comment-pin')) return;
          e.stopPropagation();
          var rect = canvasStage.getBoundingClientRect();
          var cx = Math.round((e.clientX - rect.left - pan.x) / canvasZoom);
          var cy = Math.round((e.clientY - rect.top - pan.y) / canvasZoom);
          var newComment = {
            id: 'cmt-' + Date.now(),
            x: cx,
            y: cy,
            text: '',
            resolved: false,
            createdAt: new Date().toISOString()
          };
          comments.push(newComment);
          openCommentId = newComment.id;
          setCommentMode(false);
          renderComments();
          persistLayout(true);
          return;
        }
        if (e.target !== canvasStage && e.target !== canvasBoard) return;
        selectedCanvasItem = null;
        openCommentId = null;
        updateCanvasSelection();
        renderComments();
        var startX = e.clientX;
        var startY = e.clientY;
        var origPan = { x: pan.x, y: pan.y };
        canvasStage.classList.add('is-panning');
        canvasStage.setPointerCapture(e.pointerId);
        function onMove(ev) {
          pan = { x: origPan.x + (ev.clientX - startX), y: origPan.y + (ev.clientY - startY) };
          applyBoardTransform();
        }
        function onUp(ev) {
          canvasStage.classList.remove('is-panning');
          canvasStage.releasePointerCapture(ev.pointerId);
          canvasStage.removeEventListener('pointermove', onMove);
          canvasStage.removeEventListener('pointerup', onUp);
          persistLayout(false);
        }
        canvasStage.addEventListener('pointermove', onMove);
        canvasStage.addEventListener('pointerup', onUp);
      });

      canvasStage.addEventListener('wheel', function (e) {
        if (currentMode !== 'canvas') return;
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
          if (e.deltaY === 0) return;
          var rect = canvasStage.getBoundingClientRect();
          var factor = Math.exp(-e.deltaY * 0.01);
          zoomAt(canvasZoom * factor, e.clientX - rect.left, e.clientY - rect.top);
        } else {
          pan = { x: pan.x - e.deltaX, y: pan.y - e.deltaY };
          applyBoardTransform();
          persistLayout(false);
        }
      }, { passive: false });

      function zoomAt(targetZoom, anchorX, anchorY) {
        var prevZoom = canvasZoom;
        var nextZoom = Math.min(2.5, Math.max(0.25, Number(targetZoom.toFixed(3))));
        if (nextZoom === prevZoom) return;
        var cx = typeof anchorX === 'number' ? anchorX : canvasStage.clientWidth / 2;
        var cy = typeof anchorY === 'number' ? anchorY : canvasStage.clientHeight / 2;
        pan = {
          x: cx - ((cx - pan.x) / prevZoom) * nextZoom,
          y: cy - ((cy - pan.y) / prevZoom) * nextZoom,
        };
        canvasZoom = nextZoom;
        applyBoardTransform();
        persistLayout(false);
      }

      function setMode(mode) {
        currentMode = mode;
        modeButtons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
        var isCanvas = mode === 'canvas';
        playStage.classList.toggle('hidden', isCanvas);
        playScreenControls.classList.toggle('hidden', isCanvas);
        playViewportControls.classList.toggle('hidden', isCanvas);
        canvasStage.classList.toggle('hidden', !isCanvas);
        canvasZoomControls.classList.toggle('hidden', !isCanvas);
        if (isCanvas) {
          renderCanvas();
          fetch('/api/harness/artifact-canvas?file=' + encodeURIComponent(currentFile), { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (fresh) {
              if (!fresh || currentMode !== 'canvas') return;
              if (typeof fresh.zoom === 'number') canvasZoom = fresh.zoom;
              if (fresh.pan && typeof fresh.pan.x === 'number') pan = fresh.pan;
              if (fresh.positions && typeof fresh.positions === 'object') {
                Object.keys(fresh.positions).forEach(function (k) { positions[k] = fresh.positions[k]; });
              }
              if (Array.isArray(fresh.groups)) groups = fresh.groups;
              if (Array.isArray(fresh.comments)) comments = fresh.comments;
              renderCanvas();
            })
            .catch(function () {});
        } else {
          layoutPlay();
        }
      }

      modeButtons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          setMode(btn.getAttribute('data-mode') || 'play');
        });
      });

      vpButtons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          currentVp = btn.getAttribute('data-vp') || 'full';
          vpButtons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
          layoutPlay();
        });
      });

      screens.forEach(function (s, i) {
        positions[s.file] = { x: (i % 3) * 400, y: Math.floor(i / 3) * 290 };
      });

      document.getElementById('prevBtn').addEventListener('click', function () {
        var idx = screens.findIndex(function (s) { return s.file === currentFile; });
        var nextIdx = (idx - 1 + screens.length) % screens.length;
        selectScreen(screens[nextIdx].file);
      });

      document.getElementById('nextBtn').addEventListener('click', function () {
        var idx = screens.findIndex(function (s) { return s.file === currentFile; });
        var nextIdx = (idx + 1) % screens.length;
        selectScreen(screens[nextIdx].file);
      });

      document.getElementById('canvasZoomOut').addEventListener('click', function () {
        zoomAt(canvasZoom / 1.15);
      });
      document.getElementById('canvasZoomReset').addEventListener('click', function () {
        zoomAt(1);
      });
      document.getElementById('canvasZoomIn').addEventListener('click', function () {
        zoomAt(canvasZoom * 1.15);
      });
      document.addEventListener('keydown', function (e) {
        if (currentMode !== 'canvas') return;
        var tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (e.key === '=' || e.key === '+') { e.preventDefault(); zoomAt(canvasZoom * 1.15); }
        else if (e.key === '-') { e.preventDefault(); zoomAt(canvasZoom / 1.15); }
        else if (e.key === '0') { e.preventDefault(); zoomAt(1); }
      });
      var commentModeBtn = document.getElementById('commentModeBtn');
      function setCommentMode(active) {
        isCommentMode = active;
        commentModeBtn.setAttribute('aria-pressed', String(active));
        canvasStage.classList.toggle('is-commenting', active);
      }
      commentModeBtn.addEventListener('click', function () {
        setCommentMode(!isCommentMode);
      });

      document.getElementById('addGroupBtn').addEventListener('click', function () {
        var newGroup = {
          id: 'grp-' + Date.now(),
          title: 'Flow Group ' + (groups.length + 1),
          x: Math.round((80 - pan.x) / canvasZoom),
          y: Math.round((60 - pan.y) / canvasZoom),
          width: 440,
          height: 320,
          color: GROUP_COLORS[groups.length % GROUP_COLORS.length]
        };
        groups.push(newGroup);
        renderGroups();
        persistLayout(true);
      });
      function fitBoardView() {
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        screens.forEach(function (s) {
          var p = positions[s.file];
          if (!p) return;
          minX = Math.min(minX, p.x);
          minY = Math.min(minY, p.y - 32);
          maxX = Math.max(maxX, p.x + 360);
          maxY = Math.max(maxY, p.y + 235);
        });
        groups.forEach(function (g) {
          minX = Math.min(minX, g.x);
          minY = Math.min(minY, g.y);
          maxX = Math.max(maxX, g.x + g.width);
          maxY = Math.max(maxY, g.y + g.height);
        });
        if (!isFinite(minX)) {
          canvasZoom = 1;
          pan = { x: 40, y: 40 };
          applyBoardTransform();
          persistLayout(false);
          return;
        }
        var sw = Math.max(320, canvasStage.clientWidth);
        var sh = Math.max(240, canvasStage.clientHeight);
        var cw = Math.max(200, maxX - minX);
        var ch = Math.max(160, maxY - minY);
        var fitZoom = Math.min(1, Math.max(0.25, Math.min((sw - 80) / cw, (sh - 80) / ch)));
        canvasZoom = Number(fitZoom.toFixed(3));
        pan = {
          x: Math.round((sw - cw * canvasZoom) / 2 - minX * canvasZoom),
          y: Math.round((sh - ch * canvasZoom) / 2 - minY * canvasZoom),
        };
        applyBoardTransform();
        persistLayout(false);
      }

      document.getElementById('canvasResetPos').addEventListener('click', fitBoardView);

      var themeBtn = document.getElementById('themeBtn');
      var SUN_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      var MOON_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      function syncThemeBtn() {
        var isDarkMode = document.documentElement.getAttribute('data-theme') === 'dark';
        themeBtn.innerHTML = isDarkMode ? SUN_SVG : MOON_SVG;
        var label = isDarkMode ? 'Gunakan mode terang' : 'Gunakan mode gelap';
        themeBtn.setAttribute('aria-label', label);
        themeBtn.setAttribute('title', label);
      }
      syncThemeBtn();
      themeBtn.addEventListener('click', function () {
        var root = document.documentElement;
        root.setAttribute('data-theme', root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
        syncThemeBtn();
      });

      window.addEventListener('resize', function () {
        if (currentMode === 'play') layoutPlay();
      });

      updateScreenMeta();
      frame.srcdoc = contentCache[currentFile];
      setMode(currentMode);

      var TOUR_STORAGE_KEY = 'harness-canvas-tour-seen-v1';
      var tourSteps = [
        {
          target: '[aria-label="Mode"]',
          title: 'Mode Canvas & Play',
          desc: 'Gunakan Canvas untuk menata semua screen seperti papan Figma, atau pindah ke Play untuk mencoba interaksi tiap screen secara penuh.'
        },
        {
          mode: 'canvas',
          target: '#canvasZoomControls',
          title: 'Zoom, Pan & Fit View',
          desc: 'Geser area kosong untuk pan, gunakan Ctrl/Cmd + Scroll atau tombol -/+ untuk zoom, dan klik Fit View agar semua screen pas di layar.'
        },
        {
          mode: 'canvas',
          target: '#commentModeBtn',
          title: 'Group & Komentar di Canvas',
          desc: 'Klik + Group untuk mengelompokkan screen, drag screen/group untuk mengatur posisi, dan aktifkan + Comment untuk menempelkan catatan yang tersimpan otomatis.'
        },
        {
          mode: 'play',
          simulateViewports: true,
          target: '#playViewportControls',
          title: 'Uji Viewport di Mode Play',
          desc: 'Pindah ukuran layar antara Full, Desktop 1440px, Tablet 768px, dan Mobile 390px, serta ganti screen lewat dropdown di kiri atas.'
        },
        {
          mode: '${startMode}',
          target: '#canvasTourBtn',
          title: 'Tema, Raw & Putar Ulang Tour',
          desc: 'Ganti tema Terang/Gelap lewat tombol ikon di kanan, buka file mentah via Raw, atau klik Tour kapan saja untuk mengulang panduan ini.'
        }
      ];
      var tourOverlay = document.getElementById('canvasTourOverlay');
      var tourBackdrop = document.getElementById('canvasTourBackdrop');
      var tourRing = document.getElementById('canvasTourRing');
      var tourCursor = document.getElementById('canvasTourCursor');
      var tourRipple = document.getElementById('canvasTourRipple');
      var tourCard = document.getElementById('canvasTourCard');
      var tourClickTimer = null;
      var tourReleaseTimer = null;
      var tourDemoTimers = [];

      function clearTourDemo() {
        tourDemoTimers.forEach(function (id) { clearTimeout(id); });
        tourDemoTimers = [];
      }

      function clickTargetWithCursor(selector) {
        var el = document.querySelector(selector);
        if (!el) return;
        var rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        tourCursor.classList.remove('hidden');
        tourCursor.style.top = Math.round(rect.top + rect.height * 0.62) + 'px';
        tourCursor.style.left = Math.round(rect.left + rect.width * 0.62) + 'px';
        tourDemoTimers.push(setTimeout(function () {
          tourCursor.classList.add('is-pressing');
          tourRipple.classList.remove('is-active');
          void tourRipple.offsetWidth;
          tourRipple.classList.add('is-active');
          el.click();
        }, 320));
        tourDemoTimers.push(setTimeout(function () {
          tourCursor.classList.remove('is-pressing');
        }, 500));
      }
      var tourBadge = document.getElementById('canvasTourBadge');
      var tourTitle = document.getElementById('canvasTourTitle');
      var tourDesc = document.getElementById('canvasTourDesc');
      var tourDots = document.getElementById('canvasTourDots');
      var tourPrev = document.getElementById('canvasTourPrev');
      var tourNext = document.getElementById('canvasTourNext');
      var tourSkip = document.getElementById('canvasTourSkip');
      var tourIndex = 0;

      function positionTour() {
        if (tourOverlay.classList.contains('hidden')) return;
        var step = tourSteps[tourIndex];
        var el = step.target ? document.querySelector(step.target) : null;
        var rect = el ? el.getBoundingClientRect() : null;
        var vw = window.innerWidth;
        var vh = window.innerHeight;
        var cw = Math.min(380, vw - 24);
        if (rect && rect.width > 0 && rect.height > 0) {
          tourBackdrop.classList.add('hidden');
          tourRing.classList.remove('hidden');
          tourRing.style.top = Math.max(4, rect.top - 5) + 'px';
          tourRing.style.left = Math.max(4, rect.left - 5) + 'px';
          tourRing.style.width = (rect.width + 10) + 'px';
          tourRing.style.height = (rect.height + 10) + 'px';
          tourCursor.classList.remove('hidden');
          tourCursor.style.top = Math.round(rect.top + rect.height * 0.62) + 'px';
          tourCursor.style.left = Math.round(rect.left + rect.width * 0.62) + 'px';
          clearTimeout(tourClickTimer);
          clearTimeout(tourReleaseTimer);
          tourClickTimer = setTimeout(function () {
            tourCursor.classList.add('is-pressing');
            tourRipple.classList.remove('is-active');
            void tourRipple.offsetWidth;
            tourRipple.classList.add('is-active');
          }, 360);
          tourReleaseTimer = setTimeout(function () {
            tourCursor.classList.remove('is-pressing');
          }, 540);
          var top = Math.min(vh - 230, rect.bottom + 14);
          var left = Math.min(Math.max(12, rect.left + rect.width / 2 - cw / 2), vw - cw - 12);
          tourCard.style.top = Math.max(12, top) + 'px';
          tourCard.style.left = left + 'px';
        } else {
          tourBackdrop.classList.remove('hidden');
          tourRing.classList.add('hidden');
          tourCursor.classList.add('hidden');
          tourCard.style.top = Math.max(24, (vh - 220) / 2) + 'px';
          tourCard.style.left = ((vw - cw) / 2) + 'px';
        }
      }

      function renderTourStep() {
        clearTourDemo();
        var step = tourSteps[tourIndex];
        if (step.mode && currentMode !== step.mode) {
          setMode(step.mode);
        }
        tourBadge.textContent = 'Langkah ' + (tourIndex + 1) + ' / ' + tourSteps.length;
        tourTitle.textContent = step.title;
        tourDesc.textContent = step.desc;
        tourPrev.classList.toggle('hidden', tourIndex === 0);
        tourNext.textContent = tourIndex === tourSteps.length - 1 ? 'Selesai' : 'Lanjut';
        tourDots.innerHTML = tourSteps.map(function (_, i) {
          return '<span class="tour-dot' + (i === tourIndex ? ' is-active' : '') + '"></span>';
        }).join('');
        requestAnimationFrame(positionTour);
        if (step.simulateViewports) {
          var vpOrder = ['desktop', 'tablet', 'mobile', 'full'];
          vpOrder.forEach(function (vp, idx) {
            tourDemoTimers.push(setTimeout(function () {
              if (!tourOverlay.classList.contains('hidden')) {
                clickTargetWithCursor('[data-vp="' + vp + '"]');
              }
            }, 650 + idx * 950));
          });
        }
      }

      function openTour() {
        tourIndex = 0;
        tourOverlay.classList.remove('hidden');
        renderTourStep();
      }

      function closeTour() {
        clearTourDemo();
        try { localStorage.setItem(TOUR_STORAGE_KEY, '1'); } catch (e) {}
        tourOverlay.classList.add('hidden');
      }

      document.getElementById('canvasTourBtn').addEventListener('click', openTour);
      tourSkip.addEventListener('click', closeTour);
      tourBackdrop.addEventListener('click', closeTour);
      tourPrev.addEventListener('click', function () {
        if (tourIndex > 0) { tourIndex -= 1; renderTourStep(); }
      });
      tourNext.addEventListener('click', function () {
        if (tourIndex >= tourSteps.length - 1) { closeTour(); return; }
        tourIndex += 1;
        renderTourStep();
      });
      window.addEventListener('resize', positionTour);
      window.addEventListener('keydown', function (e) {
        if (tourOverlay.classList.contains('hidden')) return;
        if (e.key === 'Escape') closeTour();
        else if (e.key === 'ArrowRight') tourNext.click();
        else if (e.key === 'ArrowLeft' && tourIndex > 0) tourPrev.click();
      });
      var forceTour = new URLSearchParams(window.location.search).get('tour') === '1';
      try {
        if (forceTour || !localStorage.getItem(TOUR_STORAGE_KEY)) openTour();
      } catch (e) {}
    })();
  </script>
</body>
</html>`;
}

      if (method === 'GET' && pathname === '/artifact-canvas') {
        const reqUrl = new URL(req.url || '/', 'http://localhost');
        const boardFile = reqUrl.searchParams.get('file');
        const rawLayout = await readTrackerJson(artifactsCanvasFile, {
          pan: { x: 40, y: 40 },
          zoom: 1,
          positions: {},
          groups: [],
          comments: [],
          boards: {},
        });
        if (boardFile) {
          const board =
            rawLayout.boards && rawLayout.boards[boardFile]
              ? rawLayout.boards[boardFile]
              : rawLayout.positions && rawLayout.positions[boardFile]
                ? rawLayout
                : { pan: { x: 40, y: 40 }, zoom: 1, positions: {}, groups: [], comments: [] };
          return sendJson(res, 200, board);
        }
        return sendJson(res, 200, rawLayout);
      }

      if (method === 'PUT' && pathname === '/artifact-canvas') {
        const reqUrl = new URL(req.url || '/', 'http://localhost');
        const boardFile = reqUrl.searchParams.get('file');
        const body = await readBodyJson(req);
        const boardPayload = {
          pan: body.pan && typeof body.pan.x === 'number' ? body.pan : { x: 40, y: 40 },
          zoom: typeof body.zoom === 'number' ? body.zoom : 1,
          positions: body.positions && typeof body.positions === 'object' ? body.positions : {},
          groups: Array.isArray(body.groups) ? body.groups : [],
          comments: Array.isArray(body.comments) ? body.comments : [],
          updatedAt: new Date().toISOString(),
        };
        if (boardFile) {
          const existing = await readTrackerJson(artifactsCanvasFile, { boards: {} });
          const nextBoards = {
            ...(existing.boards && typeof existing.boards === 'object' ? existing.boards : {}),
            [boardFile]: boardPayload,
          };
          await writeTrackerJson(artifactsCanvasFile, { ...existing, boards: nextBoards });
          return sendJson(res, 200, boardPayload);
        }
        await writeTrackerJson(artifactsCanvasFile, boardPayload);
        return sendJson(res, 200, boardPayload);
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
          const reqUrl = new URL(req.url || '/', 'http://localhost');
          if (reqUrl.searchParams.get('raw') === '1') {
            res.statusCode = 200;
            res.setHeader(
              'Content-Type',
              ext === '.svg' ? 'image/svg+xml; charset=utf-8' : 'text/html; charset=utf-8',
            );
            return res.end(content);
          }
          const [manifestData, canvasLayout] = await Promise.all([
            readTrackerJson(artifactsManifestFile, { artifacts: [] }),
            readTrackerJson(artifactsCanvasFile, { pan: { x: 40, y: 40 }, zoom: 1, positions: {}, groups: [] }),
          ]);
          const currentFileName = path.basename(targetFile);
          const showAll = reqUrl.searchParams.get('all') === '1';
          const screens = (Array.isArray(manifestData.artifacts) ? manifestData.artifacts : [])
            .filter(
              (item) =>
                item &&
                (item.type === 'html' || item.type === 'svg') &&
                (showAll || item.file === currentFileName),
            )
            .map((item) => ({
              id: item.id,
              title: item.title,
              file: item.file,
              status: item.status || 'draft',
              version: item.version || 1,
            }));
          const boardLayout =
            canvasLayout.boards && canvasLayout.boards[currentFileName]
              ? canvasLayout.boards[currentFileName]
              : canvasLayout.positions && canvasLayout.positions[currentFileName]
                ? canvasLayout
                : { pan: { x: 40, y: 40 }, zoom: 1, positions: {}, groups: [], comments: [] };
          const viewerHtml = buildPreviewViewerHtml(
            currentFileName,
            content,
            reqUrl.searchParams.get('theme'),
            screens,
            reqUrl.searchParams.get('mode'),
            boardLayout,
          );
          res.statusCode = 200;
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          return res.end(viewerHtml);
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
