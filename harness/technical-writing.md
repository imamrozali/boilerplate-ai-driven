# Panduan Penulisan & Dokumentasi (Expert Technical Writer)

Dokumen teknis, spesifikasi, dan teks antarmuka harus mudah dipahami manusia, cepat dipindai (*scannable*), dan selalu sinkron dengan kode.

## 1. Prinsip Penulisan Dokumen

- **Ramah & Langsung pada Inti**: Tulis untuk manusia (pemilik produk maupun developer baru). Gunakan kalimat aktif, jelas, dan hindari jargon yang tidak perlu.
- **Mudah Dipindai (*Scannable*)**: Gunakan heading deskriptif, daftar poin singkat (satu ide per poin), tabel ringkas, dan contoh perintah/payload nyata alih-alih paragraf panjang.
- **Single Source of Truth**: Jangan menyalin-tempel aturan yang sama ke banyak file. Tulis di satu tempat lalu tautkan agar tidak usang dan tetap hemat token.

## 2. Dokumentasi Kode, API & Keputusan

- **API & Integrasi**: Dokumentasikan tujuan endpoint, skema input, contoh response sukses & error, serta prasyarat environment.
- **Komentar Kode**: Jelaskan *mengapa* (alasan bisnis atau batasan non-obvious), bukan mengulang *apa* yang sudah jelas dari nama fungsi.
- **Catatan Keputusan (ADR)**: Catat setiap keputusan arsitektur atau library penting di [`harness/plans/DECISIONS.md`](./plans/DECISIONS.md) dengan format singkat: *Keputusan → Alasan*.

## 3. Humanized UX Copywriting

- **Jelas & Empatik**: Tulis label tombol, notifikasi, dan panduan dengan bahasa manusia yang membantu, tidak kaku, dan tidak menyalahkan pengguna.
- **Error & Empty State**: Selalu sertakan *apa yang terjadi* dan *langkah berikutnya* (mis. tombol coba lagi atau contoh format input yang benar).
- **Kebersihan Tanda Baca**: Gunakan tanda baca natural (titik, koma, titik dua, atau tanda kurung); hindari em dash di teks UI.

## 4. Sinkronisasi Dokumen

Setiap perubahan fitur, script, atau konfigurasi wajib memperbarui dokumen terkait di sesi yang sama. Dokumentasi yang tertinggal dari kode dianggap belum selesai.
