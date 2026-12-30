# GEMINI.md

Adapter Gemini CLI / Antigravity. Sumber kebenaran tetap [`AGENTS.md`](./AGENTS.md). File ini adalah pintu masuk ringkas, bukan salinan penuh aturan.

## Wajib Dibaca

1. [`AGENTS.md`](./AGENTS.md)
2. [`harness/plans/ACTIVE.md`](./harness/plans/ACTIVE.md) dan [`harness/tracker/issues.json`](./harness/tracker/issues.json)
3. [`harness/grooming.md`](./harness/grooming.md) (Definition of Ready sebelum menulis kode)
4. [`harness/conventions.md`](./harness/conventions.md) dan [`harness/security.md`](./harness/security.md)

## Aturan Minimum

1. Jalankan `npm run orient` di awal sesi. Jika `harness/specs/000-product-brief.md` atau `harness/DESIGN.md` masih `DRAFT`, ajak user berdiskusi singkat sebelum membangun fitur.
2. Jangan menulis kode untuk tiket tanpa Definition of Ready (`ready`).
3. Jangan memasang `dependencies` di `package.json` root atau mengimpor `harness/*` dari `main/*`.
4. Jangan menaruh secret/PII di repositori atau `localStorage`, dan jangan mengklaim hasil tes tanpa bukti nyata setelah edit terakhir.
5. Jangan bypass gate (`--no-verify`, `@ts-ignore`, `any`, `.skip`, atau melonggarkan assertion).
6. Setelah selesai, perbarui `harness/plans/ACTIVE.md` & `harness/tracker/issues.json`, lalu jalankan `npm run docs:check` dan `npm run verify:e2e`.
