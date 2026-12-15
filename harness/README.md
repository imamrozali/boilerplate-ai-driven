# AI Agent Harness

Folder `harness/` berdiri sejajar dengan `main/` di root repository sebagai **sistem kendali dan memori bersama** untuk pengembangan **Full-AI** lintas repo (`main/web`, `main/backend`, dan lainnya).

## Prinsip Inti Harness Engineering

1. **Repository adalah Satu-Satunya Source of Truth**
   Semua keputusan produk, aturan desain, artifacts, diskusi tugas, dan hasil tes tersimpan di `harness/`.
2. **Root Bersih (2 Folder Sejajar)**
   Root hanya berisi folder `harness/` dan `main/` beserta `package.json` runner tanpa `node_modules/` di root. Masing-masing repo (`main/web/`, `main/backend/`, `harness/web/`) mengelola dependensinya sendiri.
3. **Spec & Artifact Sebelum Kode**
   Fitur non-trivial wajib memiliki spec di `harness/specs/` dan, untuk perubahan UI atau arsitektur, prototipe/diagram di `harness/artifacts/` sebelum implementasi di `main/`.
4. **Verifikasi Multi-Repo + E2E**
   Runner di `harness/scripts/verify-harness.mjs` memverifikasi `main/web` (termasuk Playwright E2E) maupun `main/backend` dan merekam hasilnya ke `harness/tracker/test-runs.json`.
5. **Memori Bersama Lintas Agent & Lintas Komputer (Git-Backed)**
   Semua agent (di komputer yang sama maupun komputer berbeda) tidak boleh mengandalkan chat history lokal IDE. Seluruh konteks wajib disinkronkan melalui file Git di `harness/`:
   - **Start Session**: Tarik perubahan terbaru (`git pull`), lalu baca `AGENTS.md`, `harness/plans/ACTIVE.md`, `harness/plans/DECISIONS.md`, dan `harness/tracker/issues.json`.
   - **Claim Tiket & Isolasi Paralel**: Sebelum mengerjakan tiket, isi `assignee` + catat klaim di `ACTIVE.md` agar dua agent tidak mengedit tiket/file yang sama. Jika beberapa agent berjalan paralel di satu komputer, gunakan **branch / `git worktree` terpisah** per tiket.
   - **End Session / Handoff**: Perbarui `ACTIVE.md` (ringkasan perubahan, hasil `verify`, langkah berikutnya), perbarui `issues.json`, lalu commit & push agar agent/komputer berikutnya langsung melanjutkan tanpa kehilangan konteks.

## Struktur Folder `harness/`

```text
harness/
├── README.md                  # Panduan operasional AI Harness
├── DESIGN.md                  # Arah visual, identitas brand, token tema, UI dials
├── architecture.md            # Arsitektur workspace 2-folder (harness/ & main/)
├── conventions.md             # Standar kode, Tailwind CSS v4, HeroUI v3, aksesibilitas, humanize
├── technical-writing.md       # Standar dokumentasi ramah, scannable, API docs, & UX copy
├── business-analysis.md       # Panduan analisis bisnis, aktor, & metrik produk
├── database.md                # Standar desain skema, index, migrasi, & keamanan DB
├── devops.md                  # Standar environment, CI/CD, healthcheck, & deploy
├── releases.md                # Matriks environment, checklist pra-rilis, & catatan rilis
├── security.md                # Standar HTTP Security Headers A+ & keamanan kode FE/BE
├── grooming.md                # Alur Ticket Grooming, Definition of Ready (DoR) & DoD
├── verification.md            # Gate verifikasi wajib (web, backend, E2E)
├── scripts/
│   └── verify-harness.mjs     # Runner verifikasi otomatis lintas repo
├── artifacts/                 # Ruang kerja AI Artifacts (HTML, SVG, Mermaid, Markdown, Code)
├── specs/                     # Spesifikasi produk & fitur
├── plans/                     # Papan status aktif (ACTIVE.md) & ADR (DECISIONS.md)
├── tracker/                   # Data Jira multi-repo (issues.json) & hasil tes (test-runs.json)
└── web/                       # Package npm mandiri untuk Web Harness Portal (port 4100)
```
