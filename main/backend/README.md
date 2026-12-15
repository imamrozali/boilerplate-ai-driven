# `main/backend/`

Direktori ini disiapkan untuk service/repository backend aplikasi (misalnya Node/TypeScript API, Go service, atau worker).

## Integrasi dengan AI Harness

- Harness secara otomatis mendeteksi sub-repository di dalam `main/*` melalui endpoint `/api/harness/repos`.
- Tugas terkait backend pada papan Jira dapat ditandai dengan label repo `Backend` atau `Fullstack`.
- Saat project backend di `main/backend/` sudah memiliki `package.json` atau `go.mod`, perintah verifikasi `node harness/scripts/verify-harness.mjs --repo backend` maupun tombol tes di Harness Web akan otomatis menjalankan gate pengecekan backend dan merekam hasilnya ke `harness/tracker/test-runs.json`.
