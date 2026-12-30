# Aturan & Standar AI Artifacts (`harness/artifacts/`)

Folder ini adalah ruang kerja **Artifacts** agar AI agent dan tim dapat merancang, meninjau, mengelompokkan alur, memberi catatan revisi, serta menguji prototipe UI sebelum kode ditulis di `main/*`.

## 1. Jenis Artifact yang Didukung

- `html` : Prototipe UI interaktif, halaman, atau komponen HTML/CSS/JS (dirender terisolasi lewat `srcDoc` + `sandbox="allow-scripts"`).
- `svg` : Ilustrasi atau diagram vektor SVG.
- `mermaid` : Diagram ERD, flowchart, sequence, atau state machine (`.mmd`).
- `markdown` : Laporan analisis, ringkasan arsitektur, atau catatan teknis (`.md`).
- `code` : Potongan kode atau modul referensi (`.ts`, `.tsx`, `.sql`, `.json`, dll.).

## 2. Aturan Wajib Pembuatan Artifact

1. **Isolasi Total**:
   - File di `harness/artifacts/` hanya untuk preview dan kolaborasi di Harness. **Dilarang** mengimpor file dari `harness/artifacts/` ke `main/web/` atau `main/backend/`.
2. **Self-Contained (Mandiri & Offline-Ready)**:
   - Artifact `html` dan `svg` **wajib mandiri** (CSS & JS inline di dalam satu file, tanpa CDN eksternal dan tanpa request API ke backend nyata) agar selalu tampil mulus di `iframe` terisolasi.
3. **Keamanan & Privasi**:
   - **Dilarang** menaruh secret, token, kredensial, atau PII nyata di dalam artifact.
   - Artifact berjalan tanpa `allow-same-origin`; jangan mengandalkan `localStorage`, `cookie`, atau sesi portal.
4. **Responsif, 4 State Wajib, Tema & Aksesibilitas (WCAG AA+)**:
   - Ikuti standar [`harness/DESIGN.md`](../DESIGN.md) dan [`harness/conventions.md`](../conventions.md) (kontras AA+, navigasi keyboard, `focus-visible`, `prefers-reduced-motion`, `tabular-nums` untuk angka, panjang teks `<= 65ch`, dan copywriting manusiawi).
   - Artifact `html` wajib mendukung **Light & Dark mode**, mencakup **4 state wajib** (`default`, `loading`, `empty`, `error`), memiliki target sentuh mobile minimal `44px x 44px`, dan bebas *horizontal overflow* di **Desktop (`1440px`)**, **Tablet (`768px`)**, dan **Mobile (`375px` / `390px`)** — verifikasi di **Mode Play** sebelum status diubah ke `approved`.

## 3. Alur Kerja di Portal & Figma-like Canvas (`Open Tab`)

1. **Tab `Prototipe` / `Artifacts` (`?tab=artifacts`)**:
   - Berfungsi sebagai galeri kumpulan artifact, editor kode, pengelola status (`draft` → `in_review` → `approved` → `archived`), dan tautan ke tiket (`issueId`).
2. **Open Tab (`/api/harness/artifact-preview/<file>`)**:
   - **Mode `Canvas` (Figma Board)**:
     - Seluruh screen `html`/`svg` dari `manifest.json` tampil berjejer di atas kanvas *dot-grid* yang dapat di-pan, di-zoom (`25%`–`250%` atau `Ctrl/Cmd + Scroll`), dan di-fit (`Fit View`).
     - Gunakan **`+ Group`** untuk mengelompokkan screen berdasarkan alur/fitur (beri nama jelas dan pilih warna tint). Menggeser group akan memindahkan seluruh screen & komentar di dalamnya.
     - Gunakan **`+ Comment`** untuk menaruh pin komentar revisi pada titik spesifik di screen/kanvas. Klik **Edit** untuk mengubah catatan, **Save** untuk menyimpan, dan **Resolve ✓** saat revisi selesai.
     - Tata letak kanvas, group, dan komentar tersimpan otomatis di `harness/artifacts/canvas-layout.json`.
   - **Mode `Play`**:
     - Uji interaksi screen dengan pemilih screen (`Prev`/`Next` & dropdown) serta **Viewport Switcher** (`Full`, `Desktop 1440px`, `Tablet 768px`, `Mobile 390px`).

## 4. Aturan Review & Sinkronisasi AI Agent

1. **Pendaftaran di `manifest.json`**:
   - Setiap file artifact wajib didaftarkan ke [`harness/artifacts/manifest.json`](./manifest.json) dengan field: `id`, `slug`, `title`, `description`, `type`, `status`, `file`, `repo` (`web` | `backend` | `harness`), `author`, `version`, `issueId`, `createdAt`, dan `updatedAt`.
2. **Revisi Berbasis Komentar**:
   - Jika ada komentar terbuka (`resolved: false`) di `harness/artifacts/canvas-layout.json`, AI agent wajib membacanya saat diminta merevisi artifact, memperbarui file artifact terkait, menaikkan `version` di `manifest.json`, dan tidak menghapus komentar secara sepihak sebelum diverifikasi.
3. **Gerbang Implementasi ke `main/*`**:
   - Sebelum mengubah prototipe UI menjadi kode produksi di `main/web/`, pastikan status artifact sudah `approved` (atau disetujui user) dan tidak ada komentar penting yang masih menggantung.
