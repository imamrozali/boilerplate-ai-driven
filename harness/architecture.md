# Architecture (App Boilerplate)

## Struktur Workspace 2 Folder (`harness/` & `main/`)

Root repository menjaga pemisahan tegas antara sistem kendali AI (`harness/`) dan kode produksi produk (`main/`), dengan `package.json` root yang bebas dari `dependencies` maupun `node_modules`.

```text
workspace/
├── package.json               # Runner workspace lintas package (tanpa node_modules)
├── AGENTS.md                  # Router konteks AI agent
├── harness/                   # AI Agent Harness (kendali, docs, artifacts, tracker, scripts, web)
│   ├── artifacts/             # Ruang kerja AI Artifacts (HTML, SVG, Mermaid, Markdown, Code)
│   ├── specs/                 # Spesifikasi produk & fitur
│   ├── plans/                 # Rencana aktif & ADR
│   ├── tracker/               # Jira issues & riwayat test runs
│   ├── scripts/               # Runner verifikasi (verify-harness.mjs)
│   └── web/                   # Package mandiri Web Harness Portal (port 4100)
└── main/                      # Seluruh kode produksi aplikasi utama
    ├── web/                   # Aplikasi frontend (React 19 + Rsbuild v2 + Tailwind v4 + HeroUI v3 + Playwright)
    └── backend/               # Layanan backend API (siap diisi Node/TS, Go, atau lainnya)
```

## Kepemilikan Artefak Lintas Repo

```mermaid
flowchart LR
  H["harness/ (AI Control & Memory)"] --> S["specs/ & DESIGN.md"]
  H --> A["artifacts/ (HTML, SVG, Mermaid, Code)"]
  H --> T["tracker/ (issues & test-runs)"]
  H --> W["web/ (Harness Portal :4100)"]
  A -. "Prototype -> Implement" .-> MW["main/web/ (Frontend)"]
  S -. "API Spec -> Implement" .-> MB["main/backend/ (Backend)"]
```

- **Artifacts (`harness/artifacts/`)**: Secara fisik tinggal di `harness/` (bukan di `main/web/` atau `main/backend/`), dan setiap entri di `manifest.json` mencantumkan target `repo` (`web`, `backend`, atau `harness`) sebagai jembatan menuju repo implementasinya.
- **Issues (`harness/tracker/issues.json`)**: Melacak tugas untuk `web` (`main/web`), `backend` (`main/backend`), dan `harness` (`harness/`).
- **Test Runs (`harness/tracker/test-runs.json`)**: Mencatat hasil verifikasi per target repo (`main/web`, `main/backend`).

## Tech Stack `main/web/`

- **Runtime & UI**: React 19 (`react`, `react-dom`) + TypeScript 7 (`verbatimModuleSyntax`)
- **Bundler**: Rsbuild v2 (`@rsbuild/core`, `@rsbuild/plugin-react`) berbasis Rspack v2
- **Styling**: Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/postcss`) via `main/web/postcss.config.mjs`
- **Component System**: HeroUI v3 (`@heroui/react`, `@heroui/styles`) berbasis React Aria + Tailwind CSS v4
- **End-to-End Testing**: Playwright (`@playwright/test`) di `main/web/e2e/`

## Target Directory Layout (`main/web/src/`)

```text
main/web/src/
├── index.tsx              # Entry point React DOM root
├── App.tsx                # Root shell / routing tingkat atas
├── App.css                # Entry CSS utama (@import "tailwindcss"; @import "@heroui/styles"; + token tema)
├── env.d.ts               # Deklarasi tipe environment Rsbuild
├── components/            # Komponen UI lintas-fitur
├── features/              # Modul per domain fitur (mis. auth/, dashboard/, settings/)
├── lib/                   # Utilitas murni, klien API dasar (tanpa dependensi React)
└── types/                 # Tipe global lintas fitur
```

## Pendirian & Larangan Arsitektur (Strict Guardrails)

Aturan berikut bersifat mengikat. Jika ada permintaan atau implementasi yang melanggar batas ini, AI agent wajib menolak/menghentikan pola tersebut dan melaporkannya sebelum melanjutkan:

1. **DILARANG memasang `dependencies`/`devDependencies` di Root `package.json`**
   - Root hanya berisi script runner. Pasang dependensi hanya di `main/web/package.json`, `main/backend/package.json`, atau `harness/web/package.json`.
2. **DILARANG mengimpor `harness/*` dari `main/*`**
   - Kode produksi di `main/web` atau `main/backend` tidak boleh mengimpor komponen, JSON tracker, atau file artifact dari `harness/`.
3. **DILARANG mencampur tooling Harness ke package produksi**
   - Library khusus portal dokumentasi (`react-markdown`, `remark-gfm`, middleware portal) hanya boleh ada di `harness/web/`.
4. **DILARANG mengimplementasi UI fitur baru tanpa Artifact/Design check**
   - Untuk perubahan tampilan fitur baru di `main/web/src/features/`, siapkan dan tinjau prototipe di `harness/artifacts/` (Desktop + Mobile `375px`), kecuali perbaikan bug kecil non-layout.
5. **DILARANG membuat kontrol mati, data fiktif, atau melewati Verification Gate**
   - Setiap tombol/link harus berfungsi nyata, tanpa angka/testimoni palsu, dan setiap perubahan kode di `main/*` wajib lulus `npm run verify` (atau `npm run verify:e2e` untuk perubahan UI) sebelum dinyatakan selesai.
6. **Batas Internal `main/web/src/`**
   - `main/web/src/lib/` wajib bebas React; fitur di `features/A` tidak boleh mengimpor file internal `features/B/components/*` secara langsung; styling terpusat di `main/web/src/App.css`.
7. **`.codegraph/` Wajib per Repo di `main/*`**
   - Setiap repo baru yang ditambahkan di `main/<nama-repo>/` wajib di-index menggunakan `npm run codegraph:index` (atau `codegraph index` di folder repo tersebut) agar seluruh AI agent dapat memakai `codegraph explore` sebelum `grep`/`read_file`.
