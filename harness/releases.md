# Catatan Rilis & Environment (`Releases`)

Dokumen ini mengatur alur rilis antar environment (`development`, `staging`, `production`), checklist sebelum rilis, dan riwayat rilis aplikasi.

## 1. Matriks Environment

| Environment | Branch / Sumber | Tujuan | Log Level | Keamanan & Auth |
| --- | --- | --- | --- | --- |
| **Development** | Lokal / feature branch | Pengembangan harian & eksperimen | `info` / `debug` | `.env` lokal (di-ignore Git); `HARNESS_ACCESS_KEY` opsional |
| **Staging** | `staging` / Preview URL | Uji integrasi, QA, & UAT sebelum produksi | `info` | Database terpisah; `HARNESS_ACCESS_KEY` & Security Headers A+ aktif |
| **Production** | `main` / release tag (`vX.Y.Z`) | Pengguna akhir (live) | `warn` / `error` | Secret Manager; `HARNESS_ACCESS_KEY` wajib; HSTS + CSP A+; 0 source map |

## 2. Checklist Sebelum Rilis (Release Gate)

- [ ] Seluruh tiket rilis berstatus `done` dan `AC-1..N` terverifikasi.
- [ ] `npm run lint`, `npm run test`, `npm run typecheck`, dan `npm run build` (0 file `.map`) lulus.
- [ ] `npm run test:e2e` (Desktop & Mobile `375px` + audit WCAG AA `@axe-core/playwright`) lulus.
- [ ] `npm audit --audit-level=high` bersih dari kerentanan kritis.
- [ ] Migrasi database (`main/backend/`) sudah diuji di `staging` dan backup terbaru tersedia.
- [ ] Environment variable baru sudah dicatat di `.env.example` dan dipasang di Secret Manager / Vercel.

## 3. Log Rilis

> Salin template di bawah setiap kali merilis ke `staging` atau `production`.

### Template Entri Rilis

- **Versi / Tag**: `v0.1.0`
- **Environment**: `staging` | `production`
- **Tanggal Rilis (UTC)**: `YYYY-MM-DDTHH:mm:ss.sssZ`
- **Commit / PR**: `...`
- **Perubahan Utama**:
  - Fitur / perbaikan baru...
- **Perubahan Env / Migrasi DB**: *(Tidak ada / sebutkan variabel baru atau migrasi)*
- **Rollback Plan**: Revert ke tag/deployment sebelumnya (`...`).
