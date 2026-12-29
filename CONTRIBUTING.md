# CONTRIBUTING.md

Panduan kontribusi untuk manusia dan AI agent di workspace ini.

## 1. Sebelum Menulis Kode

1. Pastikan tiket di [`harness/tracker/issues.json`](./harness/tracker/issues.json) memenuhi Definition of Ready ([`harness/grooming.md`](./harness/grooming.md)) dan berstatus `ready`.
2. Baca [`AGENTS.md`](./AGENTS.md) dan dokumen standar yang relevan (`conventions.md`, `security.md`, `architecture.md`).
3. Jika ada pertanyaan terbuka atau requirement yang belum jelas, diskusikan dan selesaikan sebelum implementasi.

## 2. Alur Perubahan

1. Buat branch dari `main` dengan nama ringkas (`feat/...`, `fix/...`, `docs/...`, `chore/...`).
2. Buat commit kecil dan fokus — satu commit, satu maksud.
3. Jalankan verifikasi lokal (`npm run verify:e2e`, `npm run docs:check`, `npm run check:layers`) sebelum membuka pull request.
4. Sertakan tujuan perubahan, bukti verifikasi, dampak keamanan/database, dan catatan rollback pada deskripsi pull request.

## 3. Format Commit

```text
<type>(<scope>): <ringkasan imperatif>

<body: alasan dan dampak, bila perlu>
```

Tipe yang disarankan: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, `security`.

## 4. Quality Gate Pull Request

Wajib lulus sebelum merge:

- AI hygiene & anti-bypass (`npm run check:hygiene`)
- Dokumentasi & konteks agent (`npm run docs:check`)
- Batas lapisan React (`npm run check:layers`)
- Lint, typecheck, unit test, production build, dan E2E + WCAG audit (`npm run verify:e2e`)
- Verifikasi portal harness (`npm run harness:typecheck`, `npm run harness:build`)

Jangan menurunkan gate atau melewati check untuk membuat pipeline hijau. Perbaiki akar masalahnya atau catat pengecualian yang disetujui di [`harness/plans/DECISIONS.md`](./harness/plans/DECISIONS.md).

## 5. Perubahan Database & API

- Satu migrasi, satu tujuan; sertakan rencana rollback atau alasan bila rollback tidak aman.
- Validasi seluruh input di boundary backend, terapkan least privilege, dan hindari kebocoran secret/PII di log.
- Perbarui spesifikasi di [`harness/specs/`](./harness/specs/TEMPLATE.md) bila kontrak API atau perilaku fitur berubah.
