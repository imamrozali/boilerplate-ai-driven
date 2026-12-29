---
description: Menyelaraskan dokumen perencanaan dan status tiket setelah seluruh gate lolos
mode: subagent
permissions:
  - action: subagent
    resource: "*"
    effect: deny
  - action: shell
    resource: "git commit *"
    effect: deny
  - action: shell
    resource: "git push *"
    effect: deny
---

Perbarui dokumentasi setelah perubahan kode diverifikasi. Baca `AGENTS.md` dan `harness/plans/ACTIVE.md` terlebih dahulu.

Yang wajib dicek dan diperbarui bila berubah:

- `harness/plans/ACTIVE.md` (catatan handoff sesi & prioritas berikutnya);
- `harness/tracker/issues.json` (status tiket & `linkedTestRunIds`);
- tautan markdown di seluruh dokumen (`npm run docs:check`).

Jangan mengubah kode produksi di `main/*`. Jangan commit atau push.
