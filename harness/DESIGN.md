# Design Direction (`DESIGN.md`)

> File ini adalah jangkar arah visual untuk produk utama.
> Bagian produk utama masih berstatus `DRAFT` dan perlu dikonfirmasi sebelum membangun UI aplikasi utama. Bagian **Harness Portal** sudah dikonfirmasi dan dikunci untuk tooling internal developer/AI.

## 1. Produk Utama

- **Status**: `DRAFT` (belum dikunci pemilik produk)
- **Produk**: `[ISI NAMA PRODUK]`

### Brand Identity & Mood (Untuk Diisi)

- **Karakter Produk**: `[ISI: mis. Hangat & editorial untuk komunitas acara, atau tegas & presisi untuk ticketing profesional]`
- **Target Pengguna**: `[ISI: penyelenggara acara (organizer) dan peserta acara (attendee)]`

### Liveliness Dials (Default Draft)

- **ENERGY**: `1` (1 = Calm, 2 = Balanced, 3 = Bold)
- **RHYTHM**: `1` (1 = Uniform & terstruktur, 2 = Konsisten dengan aksen variasi, 3 = Asimetris / editorial)
- **MOTION**: `1` (1 = Transisi hover/fokus fungsional, 2 = Reveal halus antar state, 3 = Koreografi penuh)

### Color Tokens & Typography (Draft)

- **Background & Surface**: Mengikuti token semantik HeroUI (`--background`, `--surface`, `--overlay`)
- **Primary Accent (`--accent`)**: `[BELUM DIKUNCI - gunakan default HeroUI sementara untuk prototyping]`
- **Semantic Status**: `--success`, `--warning`, `--danger`
- **Aturan Palet**: Maksimal 2-3 warna inti + 1 warna aksen aktif di luar skala netral.
- **Heading Font / Body Font**: `[ISI font pilihan + alasan pemilihannya]`
- **Base Radius (`--radius`)**: `0.5rem`
- **Spacing, Measure & Angka**: Skala spacing kelipatan `4px/8px`, panjang baris teks bacaan maksimal `65ch`, dan gunakan `tabular-nums` untuk angka/harga/durasi/tanggal.
- **State Matrix Wajib (8 States)**: Setiap komponen interaktif wajib mendefinisikan `default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `empty`, dan `error`.
- **Design Restraint**: Maksimal 1 CTA primer per area fokus; hindari dekorasi yang tidak membantu pemahaman pengguna.

---

## 2. Internal Tooling: Web Harness Portal (`/harness`)

- **Status**: `LOCKED` (disetujui untuk Harness Portal)
- **Karakter Visual**: Clean workspace dengan kepadatan informasi terstruktur ala dokumentasi MDX dan issue tracker Jira/HeroUI.
- **Tema**: Mendukung toggle **Light / Dark** penuh menggunakan palet **Pure Monochrome Graphite** (`chroma = 0`, putih bersih / hitam pekat netral tanpa tint hangat maupun biru) dengan keterbacaan kontras tinggi pada kedua mode.
- **Liveliness Dials**:
  - **ENERGY**: `1` (tenang, fokus keterbacaan dokumentasi panjang, tiket, dan log terminal)
  - **RHYTHM**: `1` (grid konsisten: sidebar navigasi + kanvas baca + TOC di Docs; 5 kolom status di Board)
  - **MOTION**: `1` (transisi state fokus/hover/drawer fungsional tanpa animasi dekoratif)
- **Tipografi & Angka**: Sans sistem/UI bersih untuk dokumentasi dan kartu tiket; monospace dengan `tabular-nums` untuk key issue (`APP-1`), durasi (`ms`/`s`), timestamp, dan log output terminal.
