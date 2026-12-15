# Arsitektur Database (Expert DB Engineer)

Standar perancangan dan pengelolaan database di `main/backend/` agar data tetap konsisten, cepat, dan aman saat aplikasi berkembang.

## 1. Desain Skema & Integritas Data

- **Primary Key & Relasi**: Gunakan primary key yang konsisten (UUIDv7 atau `BIGINT` sesuai kebutuhan) serta `FOREIGN KEY` dengan aturan `ON DELETE` yang jelas (`RESTRICT`, `CASCADE`, atau `SET NULL`).
- **Constraint di Level Database**: Tegakkan `NOT NULL`, `UNIQUE`, dan `CHECK` langsung di database (bukan hanya validasi di frontend/API) agar data korup tidak pernah masuk.
- **Audit & Waktu**: Simpan `created_at` dan `updated_at` dalam **UTC** (`TIMESTAMPTZ` / ISO 8601). Gunakan *soft delete* (`deleted_at`) jika data perlu jejak audit.

## 2. Performa Query & Indexing

- **Index Berbasis Query**: Tambahkan index pada kolom yang sering dipakai di `WHERE`, `JOIN`, dan `ORDER BY`. Untuk *composite index*, taruh kolom dengan selektivitas tinggi atau filter kesamaan (`=`) di depan.
- **Hindari N+1 Query**: Gunakan `JOIN` atau *batch loading* saat mengambil relasi data.
- **Pagination**: Gunakan *cursor/keyset pagination* untuk daftar data yang besar, bukan `OFFSET` besar yang lambat.
- **Transaksi Atomik**: Bungkus operasi multi-tabel yang saling bergantung di dalam transaksi (`BEGIN ... COMMIT / ROLLBACK`).

## 3. Migrasi & Keamanan

- **Migration Terversi**: Semua perubahan skema wajib lewat file migrasi yang bisa diulang (*idempotent*/tercatat), dilarang mengubah tabel produksi secara manual.
- **Parameterisasi**: Selalu gunakan *prepared statement* / parameterized query untuk mencegah SQL Injection.
- **Backup & Retensi**: Pastikan jadwal backup otomatis dan prosedur *restore* diuji sebelum rilis produksi.
