# NNN - Judul Fitur

- **Status**: `DRAFT` | `APPROVED` | `IMPLEMENTED`
- **Tanggal**: `YYYY-MM-DD`
- **Target Repo**: `main/web/` | `main/backend/` | `main/<nama-repo>/`
- **Key Symbols (CodeGraph)**: `[isi symbol/file kunci untuk query codegraph explore]`
- **Terkait**: `harness/plans/ACTIVE.md`

## 1. Tujuan, Konteks & Success Metrics

Jelaskan secara singkat masalah pengguna apa yang diselesaikan fitur ini, nilai utamanya, dan metrik keberhasilan terukur (mis. *task completion rate*, penurunan error, atau waktu selesai).

## 2. Ruang Lingkup, i18n & Privasi

- **In-Scope**:
  - ...
- **Out-of-Scope (Non-Goals)**:
  - ...
- **i18n & Format Standar**: Kesiapan multi-bahasa serta format tanggal/angka/mata uang (`ISO 8601`, `ISO 4217`, `Intl.*`).
- **Privacy & Data Impact**: Data yang dikumpulkan (*data minimization*), dasar kebutuhan, dan apakah mengandung PII.

## 3. Persyaratan Perilaku (Acceptance Criteria)

Gunakan pernyataan yang dapat diuji secara langsung:

- **AC-1**: Ketika `[kondisi/pemicu]`, sistem harus `[respons yang tampak/terukur]`.
- **AC-2**: Jika `[input tidak valid / request gagal]`, sistem harus menampilkan `[pesan error & aksi pemulihan]`.

## 4. UI States, Aksesibilitas & Humanized Copy

- **Loading**: ...
- **Empty**: ... (pesan ramah + tombol aksi memulai)
- **Error**: ... (jelaskan apa yang terjadi + langkah pemulihan)
- **Aksesibilitas (Disabilitas)**: Alur keyboard (`Tab`/`Enter`/`Escape`), pengumuman `aria-live`, kontras WCAG AA, dan responsif mobile (`375px`).

## 5. Grooming Checklist (Definition of Ready)

- [ ] Scope In/Out jelas dan terpecah rapi
- [ ] `AC-1..N` terukur dan siap diuji
- [ ] UI states (Loading/Empty/Error) & a11y terdefinisi
- [ ] Kontrak API/data disepakati (jika lintas repo)
- [ ] Tidak ada pertanyaan terbuka (`question`) pada tiket

## 6. Rencana Verifikasi & Traceability

| Kriteria | Skenario Uji / Lokasi Test |
| --- | --- |
| `AC-1` | ... |
| `AC-2` | ... |
| `WCAG AA` | `@axe-core/playwright` + navigasi keyboard di `main/web/e2e/` |
