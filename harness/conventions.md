# Coding & UI Conventions

## 1. TypeScript & React 19

- **ESM & Type Imports**: `verbatimModuleSyntax` aktif di `tsconfig.json`. Selalu gunakan `import type { ... }` untuk impor yang hanya berupa tipe.
- **React 19**: Tidak perlu `import React from 'react'` untuk JSX (`react-jsx`). Gunakan ref langsung sebagai prop standar React 19 tanpa `forwardRef` baru.
- **Explicit Types di Boundary**: Berikan tipe eksplisit pada props komponen, parameter fungsi publik, dan response API. Hindari `any`.
- **Komentar Kode**: Hanya tulis komentar untuk menjelaskan *mengapa* (alasan bisnis, batasan non-obvious, workaround). Jangan menulis komentar AI generik yang hanya mengulang nama fungsi/JSX.

## 2. Tailwind CSS v4 & HeroUI v3

- **CSS-First Configuration**: Tailwind CSS v4 dikonfigurasi langsung melalui CSS (`@theme`, `@utility`, CSS variables) di `src/App.css`, bukan `tailwind.config.js`.
- **HeroUI v3 Compound Components**:
  - Gunakan pola compound component resmi HeroUI v3 (contoh: `Card`, `Card.Header`, `Card.Content`, `Button`) tanpa membungkus aplikasi dengan `<HeroUIProvider>` lama dari v2.
  - Kustomisasi warna dan radius utama dilakukan lewat override CSS variables HeroUI (`--accent`, `--background`, `--surface`, `--radius`, dll.) di `src/App.css` sesuai `harness/DESIGN.md`.
- **Dark / Light Theme**: HeroUI v3 mendukung light mode di `:root` dan dark mode melalui class `.dark` atau `[data-theme="dark"]` pada elemen `<html>`. Jika menyediakan toggle tema, pastikan kedua mode teruji kontrasnya.

## 3. UI Craftsmanship & Anti-Slop Rules

Setiap kali agent membangun atau memodifikasi antarmuka pengguna:

1. **Rujuk `harness/DESIGN.md` Terlebih Dahulu**: Jangan menebak palet warna, font, atau membuat layout template AI generik (seperti hero ungu-biru neon, kartu identik 3 kolom tanpa hierarki, atau badge "AI Powered").
2. **Kelengkapan Fungsi**: Setiap tombol, link, tab, modal, atau form wajib memiliki aksi nyata. Jangan membuat kontrol mati (dead button/ghost link).
3. **Tiga State Data Wajib**: Setiap komponen/halaman yang menampilkan data dinamis wajib menangani:
   - **Loading state**
   - **Empty state** (dengan panduan tindakan yang jelas)
   - **Error state** (dengan opsi coba lagi atau pesan yang dapat dipahami)
4. **Kejujuran Konten & Copywriting**:
   - Dilarang mengarang angka statistik palsu, testimoni fiktif, atau klaim keamanan palsu. Gunakan data asli atau penanda placeholder eksplisit seperti `[REAL DATA]`.
   - Hindari karakter em dash di dalam teks UI copywriting; gunakan tanda baca natural (koma, titik, titik dua, atau tanda kurung).
5. **Aksesibilitas & Dukungan Disabilitas (WCAG AA+)**:
   - **Kontras & Tipografi**: Semua teks dan komponen UI wajib memenuhi kontras minimum WCAG AA (`4.5:1` teks normal, `3:1` teks besar/ikon UI). Gunakan satuan relatif (`rem`/`em`) agar zoom teks hingga 200% tidak merusak layout.
   - **Keyboard & Focus Management**: Semua kontrol interaktif dapat dioperasikan penuh via keyboard (`Tab`, `Shift+Tab`, `Enter`/`Space`, `Escape` untuk menutup dialog/popover) dengan indikator `:focus-visible` yang jelas. Sediakan *skip-to-content link* ke `<main id="main-content">`.
   - **Screen Reader & Semantik**: Gunakan elemen HTML semantik (`<header>`, `<nav>`, `<main>`, `<footer>`, `<button>`, `<a>`), atribut `lang` yang akurat, `alt` deskriptif pada gambar informatif (atau `alt=""` untuk dekoratif), serta `aria-live="polite"` / `role="status"` untuk pembaruan dinamis (filter, toast, error form).
   - **Preferensi Sensorik**: Hormati `@media (prefers-reduced-motion: reduce)` agar pengguna dengan sensitivitas gerak tidak terganggu animasi.
   - **Target Sentuh & Responsivitas**: Ukuran target sentuh minimum di mobile adalah `44px x 44px`, tanpa horizontal overflow di layar kecil (`375px`).

## 4. Kejelasan Kode & Humanized Copywriting

1. **Kejelasan Kode**:
   - Fungsi dan komponen berukuran ringkas dengan satu tanggung jawab jelas; hindari nesting dalam dengan *early return*.
   - Gunakan penamaan yang ekspresif sesuai domain bisnis, bukan singkatan samar.
   - Jalankan linter/formatter (`npm run lint` / Biome) sebelum verifikasi akhir; aturan `a11y` pada linter tidak boleh dinonaktifkan tanpa alasan terdokumentasi.
2. **Humanized UX & Copywriting**:
   - Tulis teks UI dalam bahasa manusia yang hangat, ringkas, dan langsung pada tindakan.
   - **Pesan Error yang Membantu**: Jelaskan *apa yang terjadi* dan *bagaimana memperbaikinya* tanpa menyalahkan pengguna (hindari *"Invalid input"* atau kode error mentah; gunakan misalnya *"Format email belum sesuai, contoh: nama@domain.com"*).
   - **Empty State yang Memandu**: Jelaskan mengapa daftar masih kosong dan berikan satu tombol aksi jelas untuk memulai.

## 5. Aturan Penambahan Library (Study First)

Sebelum menambahkan package/library baru di `main/web/`, `main/backend/`, atau `harness/web/`:

1. **Cek Kebutuhan Nyata**: Pastikan fitur belum bisa diselesaikan secara bersih oleh API bawaan (React 19, HeroUI v3, Tailwind v4, Web/Node API) agar bundle tetap ramping.
2. **Pelajari Dokumentasi Resmi Terlebih Dahulu**: Baca dokumentasi resmi/`llms.txt`, kompatibilitas versi (React 19, TypeScript, ESM), lisensi, status maintenance, dan dampak ukuran bundle.
3. **Audit Keamanan**: Pastikan tidak ada kerentanan kritis (`npm audit --audit-level=high`).
4. **Catat Keputusan**: Untuk library inti (state, validasi, auth, database, UI), catat alasan pemilihannya di [`harness/plans/DECISIONS.md`](./plans/DECISIONS.md). Pasang hanya di sub-package target, **dilarang** di `package.json` root.

## 6. Penyimpanan Persisten & Standar Internasional

1. **Strategi Persistence yang Tepat**:
   - `localStorage` / `sessionStorage`: **Hanya** untuk preferensi UI non-sensitif (mis. tema, bahasa, filter tampilan). Dilarang menyimpan token autentikasi sensitif, password, atau PII.
   - `IndexedDB`: Untuk cache offline/data terstruktur non-sensitif di browser.
   - `HttpOnly; Secure; SameSite` Cookie: Untuk session/token autentikasi.
   - Database Backend (`main/backend/`): Satu-satunya *source of truth* data bisnis dengan migrasi terstruktur dan validasi skema.
2. **Standar Internasional (ISO / RFC / W3C / Privasi)**:
   - **Waktu & Zona Waktu**: Simpan dan kirim timestamp dalam **UTC ISO 8601** (`YYYY-MM-DDTHH:mm:ss.sssZ`), lalu tampilkan secara manusiawi di UI menggunakan waktu relatif (`Intl.RelativeTimeFormat`, mis. *"1 menit yang lalu"*, *"4 hari yang lalu"*) di dalam elemen `<time dateTime={iso} title={exactDateTime}>` dengan format lengkap `Intl.DateTimeFormat` sebagai tooltip.
   - **Angka & Mata Uang**: Gunakan kode mata uang **ISO 4217** (`IDR`, `USD`) dan simpan nominal sebagai integer satuan terkecil atau string desimal presisi (hindari aritmetika *floating-point* untuk uang), lalu format dengan `Intl.NumberFormat`.
   - **Bahasa & Encoding**: Gunakan **UTF-8** di seluruh layer dan tag bahasa standar **BCP 47** (`id`, `en-US`) pada `<html lang="...">`.
   - **Privasi Data**: Terapkan prinsip *data minimization* (hanya kumpulkan data yang diperlukan) dan jangan pernah mencatat PII/kredensial ke log aplikasi.
