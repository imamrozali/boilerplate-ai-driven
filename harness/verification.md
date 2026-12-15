# Verification Gates

Dalam pengembangan **Full-AI**, sebuah perubahan **belum selesai** sebelum seluruh gate yang relevan di bawah ini dijalankan dan lulus tanpa error.

## Gate 1: Aplikasi Web Utama (`main/web`)

```bash
# Lint + A11y statis (Biome)
npm --prefix main/web run lint

# Typecheck + Build produksi
npm run verify

# Typecheck + Build + Playwright E2E + Audit WCAG (@axe-core/playwright)
npm run verify:e2e
```

Atau tautkan langsung ke tugas Jira:

```bash
node harness/scripts/verify-harness.mjs --e2e --issue APP-1
```

## Gate 2: Layanan Backend (`main/backend`)

```bash
node harness/scripts/verify-harness.mjs --repo backend
```

## Gate 3: Web Harness Portal (`harness/web`)

```bash
npm run harness:typecheck
npm run harness:build
```

Semua hasil run otomatis tersimpan ke [`harness/tracker/test-runs.json`](./tracker/test-runs.json) dan dapat ditinjau di tab **Hasil Tes** pada `npm run harness`.

## Gate 4: Artifacts & Harness Sync

1. Untuk perubahan UI atau arsitektur baru, siapkan dan tinjau prototipe/diagram di `harness/artifacts/` melalui tab **Artifacts**.
2. Perbarui status task di `harness/plans/ACTIVE.md` dan `harness/tracker/issues.json`, serta catat keputusan arsitektur baru di `harness/plans/DECISIONS.md`.
