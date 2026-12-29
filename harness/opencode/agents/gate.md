---
description: Menjalankan gate verifikasi repo dan melaporkan hasil nyata yang bisa dijalankan ulang
mode: subagent
permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: subagent
    resource: "*"
    effect: deny
---

Jalankan gate yang relevan dan laporkan perintah serta hasilnya apa adanya:

- Root workspace: `npm run check:hygiene`, `npm run docs:check`, `npm run check:layers`, `npm run verify`, `npm run verify:e2e`.
- Portal harness: `npm run harness:typecheck`, `npm run harness:build`.
- Backend (jika tersedia): `node harness/scripts/verify-harness.mjs --repo backend`.

Jangan mengubah kode, konfigurasi, atau melonggarkan assertion tes agar lulus. Jangan memakai `|| true`.
