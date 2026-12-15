# Architectural & Product Decisions

Catat setiap keputusan penting secara ringkas agar agent di sesi mendatang tidak mengulang diskusi atau merusak pilihan arsitektur yang sudah disepakati.

## ADR-001: Bundler & Styling Foundation (Rsbuild v2 + Tailwind CSS v4 + HeroUI v3)

- **Tanggal**: 2026-12-14
- **Keputusan**: Menggunakan Rsbuild v2 dengan PostCSS plugin `@tailwindcss/postcss` untuk memproses Tailwind CSS v4 dan `@heroui/styles` v3 dalam satu entry CSS (`main/web/src/App.css`).
- **Alasan**: HeroUI v3 dibangun native di atas Tailwind CSS v4 dan React Aria tanpa runtime CSS-in-JS maupun `<Provider>` global.

## ADR-002: Full-AI Harness Architecture (`AGENTS.md` + `harness/`)

- **Tanggal**: 2026-12-14
- **Keputusan**: Menjadikan `AGENTS.md` sebagai router ringkas dan menyimpan spesifikasi, arsitektur, konvensi kode, arah desain (`DESIGN.md`), gate verifikasi, serta status rencana aktif di dalam `harness/`.
- **Alasan**: Menjaga jendela konteks agent tetap ramping sekaligus memastikan memori proyek tersimpan di dalam repository lintas sesi.

## ADR-003: Web Harness Portal & File-Backed Tracker

- **Tanggal**: 2026-12-14
- **Keputusan**: Menyediakan Web Harness Portal dengan middleware Node (`createHarnessMiddleware`) yang membaca dokumen Markdown/MDX dan membaca/menulis tracker JSON di `harness/tracker/` (`issues.json`, `test-runs.json`).
- **Alasan**: Manusia dan AI agent berbagi source of truth yang sama di filesystem repository.

## ADR-004: Pemisahan Package `harness/web/`, Playwright E2E, & Persiapan Mockup

- **Tanggal**: 2026-12-14
- **Keputusan**: Memisahkan Web Harness Portal ke `harness/web/`, menambahkan Playwright E2E (`e2e/`), dan menyiapkan `harness/mockups/` beserta tab `Mockup`.
- **Alasan**: Menjaga aplikasi utama bersih dari dependensi tooling harness sekaligus memastikan review desain dan verifikasi browser berjalan otomatis.

## ADR-005: Struktur 2-Folder Sejajar (`harness/` & `main/`) Tanpa `node_modules` di Root

- **Tanggal**: 2026-12-14
- **Keputusan**:
  1. Menata root repository agar hanya memiliki 2 folder utama: `harness/` dan `main/` (`main/web/`, `main/backend/`), dengan `package.json` root yang hanya berisi script runner tanpa `node_modules` di root.
  2. Memindahkan script verifikasi ke `harness/scripts/verify-harness.mjs` dengan dukungan target multi-repo (`--repo web|backend`) dan menambahkan endpoint `/api/harness/repos` serta filter repo di Harness Web.
  3. Menghapus tombol pintasan aplikasi dari header Harness Web dan memprioritaskan tata letak responsif mobile (`375px+`) di seluruh tab.
- **Alasan**: Memisahkan kontrol AI Harness dari seluruh repository produk (`web`, `backend`, dll.) secara bersih, tanpa membebani root dengan `node_modules` bersama.

## ADR-006: Entrypoint Vercel di Root (`vercel.json` & `api/harness.mjs`)

- **Tanggal**: 2026-12-15
- **Keputusan**: Menambahkan `vercel.json` dan `api/harness.mjs` di root repository sebagai pengecualian terkelola dari aturan 2 folder root agar Vercel dapat menjalankan `/api/harness/*` sambil membundel `AGENTS.md` dan `harness/**`.
- **Alasan**: Vercel hanya membaca `vercel.json` dan Serverless Functions `api/` dari Root Directory aktif (`./`), dan `middleware.mjs` membutuhkan akses ke `AGENTS.md` serta `harness/`.
