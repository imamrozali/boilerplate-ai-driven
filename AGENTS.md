# AGENTS.md

Repository ini adalah **Full-AI App Boilerplate** dengan struktur 2 folder sejajar di root:

- `harness/` : Sistem kendali, spesifikasi, artifacts, tracker, script verifikasi, dan portal web (`harness/web/`).
- `main/` : Kode produksi produk utama (`main/web/`, `main/backend/`, dan repo layanan lainnya).

`AGENTS.md` ini adalah **router (peta konteks)**. Baca hanya dokumen yang relevan dengan tugas saat ini.

## First-Run Onboarding (Wajib Dibaca Agent Baru)

Jika ini sesi pertamamu di repository ini, pahami 5 aturan inti berikut sebelum menulis kode apa pun:

1. **Baca Konteks Aktif Dulu**: Cek [`harness/plans/ACTIVE.md`](./harness/plans/ACTIVE.md) dan [`harness/tracker/issues.json`](./harness/tracker/issues.json).
2. **Grooming Sebelum Coding**: Jangan langsung mengerjakan tiket `backlog`. Pastikan tiket lolos checklist Definition of Ready ([`harness/grooming.md`](./harness/grooming.md)) dan berstatus `ready`.
3. **Dukungan Disabilitas, Kejelasan, & Humanize**: Setiap UI dan kode wajib memenuhi WCAG AA+, navigasi keyboard, `prefers-reduced-motion`, kode ringkas, dan copywriting manusiawi ([`harness/conventions.md`](./harness/conventions.md)).
4. **Keamanan A+ (FE & BE)**: Terapkan standar header keamanan Grade A+ dan keamanan kode frontend/backend ([`harness/security.md`](./harness/security.md)).
5. **Library & Standar Internasional**: Pelajari dokumentasi resmi sebelum menambah library baru; terapkan strategi persistence yang aman serta standar internasional (ISO 8601 UTC, ISO 4217, BCP 47, `Intl.*`, privasi data) ([`harness/conventions.md`](./harness/conventions.md)).
6. **Root Bersih & Gate Wajib**: Jangan pernah memasang `dependencies` di `package.json` root atau mengimpor `harness/*` dari `main/*`. Tugas belum selesai sebelum `npm run verify:e2e` (atau backend gate) lulus.
7. **Anti-Halu, Anti-Nebak, Anti-Bypass, & Hemat Token**:
   - **Anti-Halu**: Dilarang menyebut file, simbol, API, atau perilaku kode dari ingatan; baca file/dokumentasi terkait terlebih dahulu pada sesi ini. Jika ragu atau belum dicek, katakan jujur.
   - **Dilarang Menebak**: Jika requirement produk, kontrak API, env var, atau perilaku library tidak tertulis jelas, **berhenti dan tanya user** (jangan mengarang atau berasumsi diam-diam).
   - **Dilarang Bypass**: Dilarang memakai `--no-verify`, `@ts-ignore`, `@ts-nocheck`, `: any`, `as any`, `.skip`/`.only` di test, atau melonggarkan assertion agar lulus. Pelanggaran otomatis diblokir oleh `npm run check:hygiene`.
   - **Jujur Status**: Dilarang mengklaim tes/build lulus kecuali dijalankan *setelah edit terakhir* tanpa test yang di-skip. Tiket `done` wajib punya bukti verifikasi nyata (`linkedTestRunIds`), duplikasi kode maksimal **3%**, dan **test coverage 100%** untuk cakupan task tersebut.
   - **Hemat Token**: Baca hanya dokumen yang relevan di *Harness Map*; gunakan pencarian (`grep`/`rg`) sebelum `read_file` dengan rentang baris sempit.

## Mode Interaktif (Saat Proyek Baru Dimulai)

Jika [`harness/specs/000-product-brief.md`](./harness/specs/000-product-brief.md) atau [`harness/DESIGN.md`](./harness/DESIGN.md) masih berstatus `DRAFT` (belum diisi pemilik proyek), **jangan langsung menebak atau membuat fitur fiktif**. Sapa pengguna dengan ramah dan ajak berdiskusi singkat secara interaktif (bertahap, maksimal 3-5 pertanyaan fokus):

1. **Bisnis & Produk** ([`harness/business-analysis.md`](./harness/business-analysis.md)): Aplikasi apa yang ingin dibangun, siapa penggunanya, dan fitur MVP apa yang paling penting dulu?
2. **Desain & Nuansa** ([`harness/DESIGN.md`](./harness/DESIGN.md)): Karakter visual, warna aksen, dan suasana apa yang diinginkan?
3. **Database & DevOps** ([`harness/database.md`](./harness/database.md), [`harness/devops.md`](./harness/devops.md)): Apakah butuh backend/database (`main/backend/`) atau frontend-only dulu, serta target deployment-nya?

Setelah pengguna menjawab, bantu rangkumkan ke `000-product-brief.md`, `DESIGN.md`, dan usulkan tiket awal yang siap di-grooming di `harness/tracker/issues.json`.

## Protokol Pelanggaran (Wajib Attention ke User)

Jika ada permintaan, kode eksisting, atau rencana implementasi yang **melanggar** aturan harness (misalnya: meminta pasang dependency di root, menaruh token/PII di `localStorage`, melewati `harness/grooming.md`, mematikan aturan `a11y`/WCAG, mengabaikan security header A+, atau menambah library tanpa studi/alasan jelas):

1. **Berhenti dan Beri Peringatan Jelas ke User** sebelum melanjutkan perubahan yang melanggar.
2. Jelaskan **aturan mana yang dilanggar**, **risiko teknis/keamanan/aksesibilitasnya**, serta **alternatif yang sesuai standar**.
3. Jika user tetap menyetujui pengecualian secara sadar, catat pengecualian dan alasannya di [`harness/plans/DECISIONS.md`](./harness/plans/DECISIONS.md).

## Agent Operating Loop

Setiap AI agent wajib mengikuti siklus ini:

1. **Orient**: Baca [`harness/plans/ACTIVE.md`](./harness/plans/ACTIVE.md), [`harness/architecture.md`](./harness/architecture.md), dan cek issue aktif serta klaim agent lain di [`harness/tracker/issues.json`](./harness/tracker/issues.json). (Jangan mengandalkan chat history lokal; gunakan memori Git di `harness/` agar sinkron lintas agent & komputer).
2. **Groom (DoR)**: Pastikan tiket sudah memenuhi checklist di [`harness/grooming.md`](./harness/grooming.md) (scope, Acceptance Criteria, UI/a11y states, kontrak data, tanpa `question` menggantung) dan berstatus `ready` sebelum masuk `in_progress`.
3. **Specify / Plan**: Untuk fitur baru, rujuk atau buat spesifikasi di [`harness/specs/`](./harness/specs/TEMPLATE.md) dari [`000-product-brief.md`](./harness/specs/000-product-brief.md).
4. **Design & Security Check**: Sebelum membangun/mengubah UI atau endpoint API, baca [`harness/DESIGN.md`](./harness/DESIGN.md), [`harness/conventions.md`](./harness/conventions.md), [`harness/security.md`](./harness/security.md), dan siapkan/tinjau prototipe di [`harness/artifacts/`](./harness/artifacts/README.md).
5. **Implement**: Tulis kode modular di sub-repo `main/*` yang sesuai (`main/web/` atau `main/backend/`).
6. **Verify**: Jalankan gate di [`harness/verification.md`](./harness/verification.md) (`npm run lint`, `npm run verify`, atau `npm run verify:e2e`). Hasil run otomatis tercatat di [`harness/tracker/test-runs.json`](./harness/tracker/test-runs.json). Tugas **belum selesai** sebelum seluruh gate lulus.
7. **Record**: Perbarui status di [`harness/plans/ACTIVE.md`](./harness/plans/ACTIVE.md), status/diskusi issue di [`harness/tracker/issues.json`](./harness/tracker/issues.json), dan catat keputusan penting di [`harness/plans/DECISIONS.md`](./harness/plans/DECISIONS.md).

## Harness Map

| Path | Fungsi | Kapan Dibaca |
| --- | --- | --- |
| [`harness/README.md`](./harness/README.md) | Cara kerja AI Harness & struktur workspace | Saat orientasi awal / menambah aturan harness |
| [`harness/architecture.md`](./harness/architecture.md) | Struktur `harness/` vs `main/`, stack web & backend | Sebelum membuat file, folder, atau repo baru |
| [`harness/conventions.md`](./harness/conventions.md) | Standar TypeScript, React 19, Tailwind v4, HeroUI v3, a11y, & humanized copy | Saat menulis atau me-review kode |
| [`harness/technical-writing.md`](./harness/technical-writing.md) | Standar dokumentasi ramah, scannable, API docs, & UX copywriting | Saat menulis dokumen, README, spec, atau UX copy |
| [`harness/business-analysis.md`](./harness/business-analysis.md) | Analisis masalah bisnis, aktor, aturan bisnis, & metrik | Sebelum merancang fitur atau mengisi Product Brief |
| [`harness/database.md`](./harness/database.md) | Skema DB, indexing, migrasi, query safety, & backup | Saat merancang tabel, query, atau migrasi di `main/backend/` |
| [`harness/devops.md`](./harness/devops.md) | Environment, CI/CD, healthcheck, logging, & deploy | Saat setup pipeline, env, atau konfigurasi deploy |
| [`harness/releases.md`](./harness/releases.md) | Matriks environment (`dev`/`staging`/`prod`), checklist & log rilis | Sebelum rilis atau mencatat perubahan ke environment target |
| [`harness/security.md`](./harness/security.md) | Standar HTTP Security Headers A+, keamanan kode FE/BE, & hygiene | Sebelum menulis UI, API, auth, atau config server |
| [`harness/grooming.md`](./harness/grooming.md) | Checklist Definition of Ready (DoR) & Definition of Done (DoD) | Sebelum memindahkan tiket ke `in_progress` |
| [`harness/DESIGN.md`](./harness/DESIGN.md) | Identitas visual, palet, tipografi, dan UI dials | Sebelum mendesain atau mengubah tampilan UI |
| [`harness/verification.md`](./harness/verification.md) | Gate deterministik (typecheck, build, E2E, backend) | Sebelum menyatakan tugas selesai |
| [`harness/artifacts/`](./harness/artifacts/README.md) | Ruang kerja visual AI Artifacts (HTML, SVG, Mermaid, Code) | Saat agent menghasilkan prototipe, ERD, atau laporan visual |
| [`harness/specs/`](./harness/specs/) | Spesifikasi produk & fitur (source of truth kebutuhan) | Saat merancang atau mengimplementasi fitur |
| [`harness/plans/ACTIVE.md`](./harness/plans/ACTIVE.md) | Status pekerjaan aktif, backlog prioritas, blocker | Awal dan akhir setiap sesi agent |
| [`harness/plans/DECISIONS.md`](./harness/plans/DECISIONS.md) | Log keputusan teknis/produk (ADR ringkas) | Saat memilih pola teknis atau mengubah arsitektur |
| [`harness/tracker/issues.json`](./harness/tracker/issues.json) | Issue tracker multi-repo, diskusi Tim & AI, relasi dokumen | Saat melacak tiket, diskusi, atau status task |
| [`harness/tracker/test-runs.json`](./harness/tracker/test-runs.json) | Riwayat otomatis hasil eksekusi `verify` & `verify:e2e` | Saat memeriksa hasil verifikasi & log build/E2E |

## Quick Commands (Root Runner Tanpa `node_modules`)

- `npm run orient` : Snapshot awal sesi (status Git, draft brief/design, tiket aktif, dan verify terakhir)
- `npm run done:check` : Gate Evaluator lengkap (`check:hygiene` + `check:layers` + `docs:check` + `verify:e2e`)
- `npm run dev` : Menjalankan aplikasi web utama (`main/web`)
- `npm run harness` : Menjalankan Web Harness Portal (`harness/web` di `http://localhost:4100`)
- `npm run typecheck` : Validasi tipe TypeScript `main/web`
- `npm run build` : Production build `main/web`
- `npm run test:e2e` : Menjalankan tes End-to-End Playwright (`main/web/e2e/`)
- `npm run verify` : Menjalankan gate statis `main/web` dan merekam ke `test-runs.json`
- `npm run verify:e2e` : Menjalankan gate penuh (`typecheck` + `build` + `Playwright E2E`)
- `node harness/scripts/verify-harness.mjs --repo backend` : Menjalankan pengecekan `main/backend`

## External LLM Docs

- Rsbuild: https://rsbuild.rs/llms.txt
- Rspack: https://rspack.rs/llms.txt
- HeroUI v3: https://heroui.com/llms.txt
- Tailwind CSS v4: https://tailwindcss.com/docs
