# Analisis Bisnis & Produk (Expert Business Analysis)

Panduan ini membantu memastikan setiap fitur yang dibangun benar-benar menyelesaikan masalah pengguna dan memberi nilai bisnis yang jelas, bukan sekadar menambah fitur teknis.

## 1. Pahami Masalah Sebelum Solusi

Sebelum menulis spesifikasi atau kode:
- **Siapa penggunanya?** Definisikan peran/aktor utama (mis. Pengunjung, Anggota, Admin) dan tujuannya masing-masing.
- **Apa masalah nyatanya?** Jelaskan *pain point* yang dialami pengguna saat ini dan mengapa perlu diselesaikan sekarang.
- **Bagaimana cara mengukurnya?** Tetapkan minimal 1 metrik keberhasilan yang terukur (mis. waktu selesai proses, tingkat keberhasilan transaksi, atau penurunan error input).

## 2. Aturan Bisnis & Edge Cases

Catat aturan bisnis secara eksplisit di spesifikasi fitur (`harness/specs/`):
- **Hak Akses & Batasan**: Siapa boleh melihat, mengubah, atau menghapus data tertentu.
- **Alur Pengecualian**: Apa yang terjadi jika stok habis, pembayaran gagal, koneksi terputus, atau pengguna membatalkan aksi di tengah jalan.
- **Prioritas MVP**: Pisahkan mana yang **Wajib Ada (Must-Have)** untuk rilis awal dan mana yang bisa ditunda (**Out-of-Scope**) agar pengerjaan tetap fokus.
