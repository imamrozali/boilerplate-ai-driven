# Security Policy

## Reporting a Vulnerability

Mohon **jangan** membuka public GitHub issue untuk laporan kerentanan keamanan.

Laporkan masalah keamanan secara privat ke kontak maintainer proyek (ganti placeholder ini dengan email keamanan resmi proyek Anda, misalnya `security@example.com`) dengan menyertakan:

- Komponen, endpoint, atau file yang terdampak
- Langkah reproduksi atau proof of concept yang aman
- Perkiraan dampak dan tingkat keparahan

## Response Targets

- Konfirmasi penerimaan laporan: maksimal 2 hari kerja
- Triase dan penilaian keparahan: maksimal 5 hari kerja
- Rencana perbaikan dan koordinasi rilis sesuai tingkat risiko

## Scope Rules

- Jangan mengeksfiltrasi data, menjalankan tes destruktif terhadap environment produksi, atau menargetkan layanan pihak ketiga.
- Jangan pernah menyertakan secret, token, atau PII produksi di dalam laporan.
- Standar keamanan kode dan header HTTP A+ mengacu pada [`harness/security.md`](./harness/security.md).
