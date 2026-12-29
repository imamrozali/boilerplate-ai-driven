# Active Plan & Session State

File ini selalu mencerminkan kondisi terbaru proyek agar AI agent pada sesi mana pun langsung tahu apa yang sudah selesai, sedang dikerjakan, dan langkah berikutnya.

## Completed Foundation

- [x] Workspace 2 folder sejajar di root (`harness/` dan `main/`) tanpa `node_modules` di root
- [x] Aplikasi utama di [`main/web/`](../../main/web/package.json) (React 19 + Rsbuild v2 + Tailwind v4 + HeroUI v3 + ErrorBoundary + Playwright E2E) & ruang backend di [`main/backend/`](../../main/backend/README.md)
- [x] Web Harness Portal mandiri di [`harness/web/`](../web/package.json) (mobile responsive, multi-repo ready, port `4100`) & ruang AI Artifacts di [`harness/artifacts/`](../artifacts/README.md)
- [x] Fondasi aksesibilitas (WCAG AA+, skip link, `prefers-reduced-motion`, `@axe-core/playwright`), Biome `lint`, Security Headers A+ ([`harness/security.md`](../security.md)), & Ticket Grooming DoR ([`harness/grooming.md`](../grooming.md))
- [x] Onboarding lintas-agent (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/harness.mdc`, `.github/copilot-instructions.md`) dengan aturan anti-halu, jujur status, hemat token, & protokol pelanggaran

## In Progress (Active Agent Claims)

> Untuk mencegah bentrok antar agent (di satu komputer maupun lintas komputer), catat klaim tiket, branch/worktree, dan timestamp UTC ISO 8601 sebelum mulai coding, lalu hapus/pindahkan setelah selesai & di-push.

- *(Tidak ada task yang sedang dikerjakan; lanjutkan ke prioritas berikutnya)*

## Session Handoff Notes

- **Last Updated (UTC)**: `2026-12-29T13:07:00.000Z`
- **Last Agent / Scope**: Penyelarasan konfigurasi global dari `aksara-foundation` (`GEMINI.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.nvmrc`, `.github/dependabot.yml`, penguatan `.gitignore`, integrasi `docs:check` & `check:layers` ke CI & `.githooks/pre-commit`, serta label root docs di `harness/web`).
- **Verification State**: `npm run docs:check`, `npm run check:layers`, `npm run check:hygiene`, `npm run harness:typecheck`, dan `npm run harness:build` lulus. (`main/web/node_modules` belum di-install; jalankan `npm run install:all` untuk `npm run verify:e2e`).
- **Next Step**: Buat tiket pertama atau konfirmasi Product Brief ([`harness/specs/000-product-brief.md`](../specs/000-product-brief.md)) dan [`harness/DESIGN.md`](../DESIGN.md) sebelum membangun fitur pertama.

## Next Up (Prioritas Berikutnya)

1. Lengkapi brief produk di [`harness/specs/000-product-brief.md`](../specs/000-product-brief.md) (target user, success metrics, fitur MVP, arsitektur API).
2. Kunci arah visual produk utama di [`harness/DESIGN.md`](../DESIGN.md).
3. Tentukan stack backend di `main/backend/` serta tulis spesifikasi fitur pertama (`harness/specs/002-*.md`).
