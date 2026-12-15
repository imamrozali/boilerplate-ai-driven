# App Boilerplate

Boilerplate workspace **Full-AI** dengan struktur 2 folder sejajar di root:

- `harness/` : Sistem kendali AI, panduan standar ahli (Product, Design, Business Analysis, Database, DevOps, Security, Technical Writing), tracker tugas & rilis, serta **AI Harness Portal** (`harness/web/`) dengan mode *Multi-Screen Prototipe*.
- `main/` : Kode produksi produk utama (`main/web/` berbasis React 19, Rsbuild v2, Tailwind CSS v4, HeroUI v3, Playwright, Vitest, Biome; serta `main/backend/` untuk layanan backend).

Root `package.json` hanya berfungsi sebagai runner lintas package tanpa `node_modules` di root.

## Fitur Fondasi Utama

- **Onboarding Lintas-Agent & Anti-Halu**: Didukung otomatis oleh `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/harness.mdc`, dan `.github/copilot-instructions.md` lengkap dengan mode interaktif proyek baru, memori Git lintas komputer, dan guard `npm run check:hygiene`.
- **Dukungan Disabilitas & Humanize**: Audit otomatis WCAG AA (`@axe-core/playwright`), *skip link*, `:focus-visible`, `prefers-reduced-motion`, Error Boundary, dan format waktu relatif (`Intl.RelativeTimeFormat`).
- **Keamanan Grade A+**: Security headers di kode, edge (`_headers`), Nginx, dan Vercel; proteksi auth `HttpOnly` HMAC untuk Harness Portal (`HARNESS_ACCESS_KEY`); validasi env & logger dengan *redaction*; serta build produksi tanpa source map.

## Menjalankan Proyek

```bash
# Install dependensi per sub-package & pasang pre-commit hook (setelah git init)
npm run install:all

# Jalankan aplikasi web utama (main/web)
npm run dev

# Jalankan AI Harness Portal (harness/web di port 4100)
npm run harness

# Jalankan guard anti-bypass, lint, unit test, typecheck, & build
npm run check:hygiene
npm run lint
npm run test
npm run typecheck
npm run build

# Jalankan verifikasi penuh (hygiene + lint + unit test + typecheck + build + Playwright E2E)
npm run verify:e2e
```

## Deploy Harness ke Vercel

Atur environment variables berikut di project Vercel untuk `harness/web/` (lihat `harness/web/.env.example`):
- `HARNESS_ACCESS_KEY`: Kunci akses wajib untuk login ke Harness Portal.
- `HARNESS_AUTH_SECRET`: Secret penanda tangan cookie session `HttpOnly`.

## Author

- **Muhammad Imam Rozali** (`muh.imamrozali@gmail.com`)
