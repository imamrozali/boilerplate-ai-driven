# DevOps, CI/CD & Operasional (Expert DevOps)

Standar infrastruktur, pipeline rilis, dan pemantauan agar aplikasi berjalan stabil di `development`, `staging`, maupun `production`.

## 1. Environment & Konfigurasi

- **Pemisahan Environment**: Pisahkan konfigurasi `development`, `staging`, dan `production` (lihat matriks dan catatan rilis di [`harness/releases.md`](./releases.md)). Sediakan `.env.example` di tiap repo (`main/web/.env.example`, `main/backend/.env.example`) tanpa nilai rahasia asli.
- **Fail-Fast Env Validation**: Validasi seluruh environment variable wajib saat aplikasi/server mulai berjalan (lihat `main/web/src/lib/env.ts`); jika ada yang kurang, hentikan startup dengan pesan yang jelas.
- **Zero Hardcoded Credentials**: Dilarang keras melakukan hardcode API key, password DB, JWT secret, token, atau kredensial apa pun di kode sumber. Semua rahasia wajib berasal dari environment variable / *Secret Manager*, dan file `.env` wajib masuk `.gitignore`.

## 2. CI/CD & Kualitas Rilis

Setiap perubahan menuju branch utama wajib melewati pipeline otomatis:
1. `lint` & `typecheck` (kualitas kode + aturan a11y/security statis)
2. `build` produksi
3. `unit test` & `Playwright E2E` (termasuk audit WCAG AA)
4. `npm audit --audit-level=high` (atau audit dependensi backend)

## 3. Deployment, Keamanan & Observabilitas

- **Reverse Proxy & Security Headers A+**: Pastikan edge server/proxy (Nginx, Cloudflare, Caddy, dll.) mengirim seluruh header keamanan Grade A+ sesuai [`harness/security.md`](./security.md).
- **Healthcheck & Graceful Shutdown**: Sediakan endpoint `/healthz` (liveness) dan `/readyz` (readiness untuk cek koneksi DB), serta tangani sinyal `SIGTERM` agar request yang sedang berjalan selesai dengan rapi.
- **Log Level & Logging Terstruktur**: Gunakan logger terstruktur (`main/web/src/lib/logger.ts` di frontend dan logger JSON di backend) dengan `LOG_LEVEL` / `PUBLIC_LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`). Di produksi gunakan level `info` atau `warn` (hindari `debug`), serta lakukan *redaction* otomatis agar password, token, atau PII tidak pernah tercatat ke log.
