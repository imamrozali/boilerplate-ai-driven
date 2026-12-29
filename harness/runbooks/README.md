# Runbooks & Operational SOP

Dokumen operasional untuk situasi yang membutuhkan langkah pasti (deploy, rollback, incident response, restore backup, rotasi secret). Runbook harus diuji sebelum dianggap berlaku.

## Aturan Penulisan Runbook

1. Tulis langkah yang dapat dieksekusi, bukan penjelasan umum.
2. Sebutkan prasyarat, izin akses, dan dampaknya terhadap layanan.
3. Sertakan perintah persis dan cara memverifikasi hasilnya.
4. Sebutkan cara rollback atau berhenti dengan aman.
5. Catat tanggal dan hasil uji terakhir.
6. **Jangan pernah** menaruh secret, token, atau kredensial nyata di runbook.
