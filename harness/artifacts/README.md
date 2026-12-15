# AI Artifacts (`harness/artifacts/`)

Folder ini adalah ruang kerja **Artifacts** bergaya Claude Artifacts agar setiap AI agent maupun tim dapat membuat, meninjau, dan merevisi output visual atau kode secara langsung di tab **Artifacts** pada Harness Web (`npm run harness`).

## Jenis Artifact yang Didukung

- `html` : Prototipe UI interaktif, widget, atau kalkulator HTML/CSS/JS (dirender langsung di iframe terisolasi).
- `svg` : Ilustrasi atau diagram vektor SVG.
- `mermaid` : Diagram ERD, flowchart, sequence, atau state machine (`.mmd`).
- `markdown` : Laporan analisis, dokumen ringkas, atau catatan teknis (`.md`).
- `code` : Potongan kode atau modul referensi (`.ts`, `.tsx`, `.sql`, `.json`, dll.).

## Cara Agent Menambahkan Artifact

1. Simpan file artifact di `harness/artifacts/<slug>.<ext>` (atau kirim lewat `POST /api/harness/artifacts`).
2. Daftarkan entri ke `harness/artifacts/manifest.json` dengan field `id`, `slug`, `title`, `type`, `file`, `repo` (`web` | `backend` | `harness`), `author`, `version`, `issueId`, dan `updatedAt`.
3. File di `harness/artifacts/` hanya untuk preview & kolaborasi di Harness — **dilarang** diimpor langsung oleh `main/web` atau `main/backend`.
