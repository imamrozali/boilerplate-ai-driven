# Ticket Grooming & Definition of Ready (DoR)

Sebelum sebuah tiket di `harness/tracker/issues.json` dipindahkan dari `backlog` ke `in_progress`, tiket wajib melalui tahap **Grooming** hingga berstatus `ready`. Tujuannya agar AI agent maupun developer tidak menebak-nebak ruang lingkup, edge case, atau kebutuhan aksesibilitas saat menulis kode.

## 1. Definition of Ready (DoR) — Syarat Masuk `ready`

Sebuah tiket baru dinyatakan **Ready** jika seluruh poin di bawah terpenuhi:

1. **Masalah & Scope Jelas**
   - Tujuan pengguna jelas, lengkap dengan batas *In-Scope* dan *Out-of-Scope*.
   - Tugas besar sudah dipecah menjadi unit kerja yang dapat diverifikasi dalam satu siklus.
2. **Acceptance Criteria (AC) Terukur**
   - Tersedia `AC-1..AC-N` dalam dokumen spec (`docPath`) atau deskripsi tiket yang dapat diuji langsung (unit test / Playwright E2E).
3. **UI, Aksesibilitas (Disabilitas), & Humanized Copy**
   - Untuk tiket UI: state **Loading**, **Empty** (beserta aksi), dan **Error** (bahasa manusiawi + langkah pemulihan) sudah ditentukan.
   - Alur keyboard (`Tab`, `Enter`/`Space`, `Escape`), label pembaca layar, serta layout mobile (`375px`) sudah dipertimbangkan.
4. **Kontrak Data, API, & Keamanan**:
   - Jika menyentuh `main/web` dan `main/backend`, bentuk payload/response, validasi input, dan aturan otorisasi/keamanan ([`harness/security.md`](./security.md)) sudah disepakati sebelum implementasi.
5. **Tidak Ada Pertanyaan Menggantung**
   - Seluruh diskusi bertipe `question` di tiket sudah dijawab dengan `decision`.

## 2. Alur Grooming

1. **Review Tiket `backlog`**: Periksa deskripsi, `repo`, `docPath`, dan diskusi yang ada.
2. **Tanyakan yang Ambigu**: Jika ada keputusan produk/desain yang belum jelas, catat sebagai `question` di tiket atau konfirmasi langsung ke pemilik produk sebelum menulis kode.
3. **Lengkapi Spec & Artifact**: Tautkan `docPath` (`harness/specs/NNN-*.md`) dan siapkan prototipe/diagram di `harness/artifacts/` jika menyangkut UI atau arsitektur baru.
4. **Ubah Status ke `ready`**: Setelah seluruh 5 syarat DoR terpenuhi, barulah tiket dipindahkan ke `ready` dan siap diambil ke `in_progress`.

## 3. Definition of Done (DoD) — Syarat Masuk `done`

- Semua `AC-1..AC-N` teruji dan lulus (`lint`, `typecheck`, `build`, dan `test:e2e` / backend gate).
- Duplikasi kode maksimal **3%** (`npm run check:duplication`) dan **test coverage 100%** untuk kode baru/terubah pada cakupan task tersebut.
- Nol pelanggaran WCAG AA pada `@axe-core/playwright` untuk rute/fitur terkait.
- `harness/plans/ACTIVE.md`, status tiket di `harness/tracker/issues.json`, serta `harness/plans/DECISIONS.md` (jika ada keputusan baru) sudah diperbarui.
