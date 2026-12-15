---
title: "001 - Web Harness Portal (MDX Docs & HeroUI Jira)"
status: IN_PROGRESS
owner: AI Agent
---

# 001 - Web Harness Portal (MDX Docs & HeroUI Jira)

- **Status**: `IN_PROGRESS`
- **Tanggal**: `2026-12-14`
- **Terkait**: `APP-2`, `harness/plans/ACTIVE.md`

## 1. Tujuan & Konteks

Membuat portal web interaktif untuk ekosistem **AI Agent Harness** di repository ini. Seluruh dokumentasi teknis (`AGENTS.md`, `harness/**/*.md`), pelacakan pekerjaan ala Jira (status, prioritas, relasi dokumen, thread diskusi manusia dan AI), serta hasil eksekusi test/verifikasi (`npm run verify`) dapat diakses secara visual dari browser tanpa meninggalkan sinkronisasi file di repository.

## 2. Ruang Lingkup (In-Scope & Out-of-Scope)

- **In-Scope**:
  - Route dev-only `/harness` dan shortcut script `npm run harness` (`HARNESS_OPEN=1 rsbuild dev`).
  - Middleware dev server Rsbuild pada `/api/harness/*` untuk membaca dokumen markdown/MDX secara aman dan membaca/menulis tracker JSON di `harness/tracker/`.
  - **Docs View**: Navigasi dokumen terkelompok, pencarian dokumen, rendering Markdown/GFM lengkap (heading anchor, tabel responsif, GitHub alert callout, code block dengan tombol salin), sticky Table of Contents, serta tautan langsung ke issue Jira terkait.
  - **Jira Board View**: Tampilan **Board** (5 kolom: `Backlog`, `In Progress`, `In Review`, `Done`, `Blocked`) dan **List**, pencarian & filter tipe, modal pembuatan issue baru, serta drawer detail issue dengan edit status/prioritas, thread diskusi (Human / AI Agent), dan tab hasil test terkait.
  - **Test Runs View**: Riwayat eksekusi `npm run verify` (`tsc --noEmit` + `rsbuild build`) beserta detail log tiap gate dan tombol untuk memicu eksekusi verifikasi langsung dari web UI.
  - Toggle tema Light/Dark yang bekerja penuh di semua komponen.
- **Out-of-Scope (Non-Goals)**:
  - Portal tidak boleh masuk ke dalam production bundle aplikasi utama (`import.meta.env.PROD`).
  - Tidak ada autentikasi multi-user atau database eksternal (source of truth tetap file JSON dan Markdown di dalam repository).

## 3. Persyaratan Perilaku (Acceptance Criteria)

- **AC-1**: Ketika user membuka `/harness` pada dev server, portal menampilkan tab `Docs`, `Jira Board`, dan `Test Runs` yang tersinkron dengan query URL (`?tab=...`).
- **AC-2**: Ketika user memilih dokumen di sidebar atau mengklik tautan internal `.md`/`.mdx` pada isi dokumen, konten dokumen terkait dimuat dari `/api/harness/doc` dan menampilkan Table of Contents serta daftar issue Jira yang terhubung ke dokumen tersebut.
- **AC-3**: Ketika user membuat issue baru, mengubah status/prioritas, atau menambahkan komentar diskusi di web UI, perubahan langsung tersimpan ke `harness/tracker/issues.json` dan bertahan setelah halaman di-reload.
- **AC-4**: Ketika `npm run verify` dijalankan (baik via CLI maupun tombol **Jalankan Verify** di web UI), hasil tiap gate (`typecheck`, `build`) beserta durasi dan output terminal tersimpan ke `harness/tracker/test-runs.json` dan langsung muncul di tab `Test Runs`.
- **AC-5**: Ketika `npm run build` selesai untuk produksi, kode di `src/harness-portal/` dan `react-markdown` tidak terbawa ke bundle `dist/`.
- **AC-6**: Pada viewport mobile (`375px`) maupun desktop (`1280px+`), tidak terjadi horizontal overflow pada body halaman, seluruh kontrol dapat dioperasikan via keyboard, dan kontras tetap jelas pada mode Light maupun Dark.

## 4. UI States & Edge Cases

- **Loading**: Menampilkan `Skeleton` HeroUI saat memuat daftar dokumen, isi dokumen, daftar issue, maupun riwayat test run; serta indikator progres saat `verify` sedang berjalan.
- **Empty**: Menampilkan `EmptyState` yang informatif saat pencarian tidak menemukan dokumen/issue atau ketika belum ada test run tercatat.
- **Error**: Menampilkan `Alert` HeroUI dengan pesan error yang jelas dan tombol **Coba Lagi** jika request API gagal.
- **Keamanan Path**: Middleware `/api/harness/doc` wajib menolak path di luar `AGENTS.md` dan `harness/**/*.{md,mdx}` (mencegah path traversal `..`).

## 5. Rencana Verifikasi

1. Jalankan `npm run verify` dan pastikan `harness/tracker/test-runs.json` merekam 1 run baru berstatus `passed`.
2. Verifikasi hasil `dist/` tidak mengandung string `HarnessPortal` atau `react-markdown`.
3. Uji runtime browser di `http://localhost:3000/harness` untuk tab Docs, Jira Board, Test Runs, Light/Dark mode, dan viewport `375px` tanpa console error.
