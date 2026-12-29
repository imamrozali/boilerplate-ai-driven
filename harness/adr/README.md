# Architecture Decision Records (ADR)

Setiap keputusan arsitektur penting dicatat di folder ini (atau dirangkum di [`harness/plans/DECISIONS.md`](../plans/DECISIONS.md) untuk keputusan ringan).

Status yang dipakai:

- `proposed`: belum mengikat, menunggu persetujuan.
- `accepted`: mengikat sampai digantikan ADR baru.
- `rejected`: dipertimbangkan dan ditolak.
- `superseded by ADR-NNNN`: digantikan.

## Cara menambah ADR

1. Salin [`0000-template.md`](./0000-template.md) ke nomor berikutnya (mis. `0001-pilihan-database.md`).
2. Isi bagian konteks, keputusan, konsekuensi, dan alternatif yang ditolak.
3. Ajukan review dan ubah status menjadi `accepted` setelah disetujui.
4. Jika digantikan di masa depan, ubah status ADR lama tanpa menghapus file-nya.
