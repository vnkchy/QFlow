# QFlow Database Design

Database: MySQL 8, nama database `qflow_db`, engine InnoDB, charset `utf8mb4`, collation `utf8mb4_unicode_ci`.

Skema lengkap berada di [`database/qflow.sql`](../database/qflow.sql).

## Ringkasan Relasi

```text
businesses
├─ services
│  └─ queue_counters
├─ counters
├─ users (BUSINESS_ADMIN, STAFF)
├─ operating_hours
├─ queues
│  ├─ queue_histories
│  └─ queue_counters
└─ activity_logs

users (CUSTOMER, tanpa business_id)
└─ queues.customer_id

users (STAFF)
├─ users.counter_id -> counters.id
└─ queues.handled_by
```

Semua data operasional memiliki `business_id` agar isolasi antar-usaha dapat ditegakkan pada lapisan query dan middleware.

## Tabel

### `businesses`

Menyimpan data usaha (tenant).

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `INT UNSIGNED` | Primary key |
| `name` | `VARCHAR(120)` | Nama usaha |
| `slug` | `VARCHAR(120)` | Unik, dibuat dari nama |
| `logo_url` | `VARCHAR(255)` | Opsional |
| `address` | `VARCHAR(255)` | Opsional |
| `phone` | `VARCHAR(30)` | Opsional |
| `description` | `TEXT` | Opsional |
| `timezone` | `VARCHAR(60)` | Default `Asia/Jakarta` |
| `is_active` | `TINYINT(1)` | Status usaha |
| `created_at` | `DATETIME` | Waktu dibuat |
| `updated_at` | `DATETIME` | Waktu diperbarui |

Index: `uq_businesses_slug`, `idx_businesses_active`.

### `services`

Layanan yang dapat diantrekan.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `INT UNSIGNED` | Primary key |
| `business_id` | `INT UNSIGNED` | Foreign key ke `businesses` |
| `name` | `VARCHAR(120)` | Nama layanan |
| `description` | `VARCHAR(255)` | Opsional |
| `price` | `DECIMAL(12,2)` | Opsional, harga layanan dalam Rupiah |
| `estimated_duration` | `INT UNSIGNED` | Estimasi durasi dalam menit |
| `prefix` | `VARCHAR(5)` | Prefiks kode antrean, default `A` |
| `is_active` | `TINYINT(1)` | Status layanan |
| `created_at` | `DATETIME` | Waktu dibuat |
| `updated_at` | `DATETIME` | Waktu diperbarui |

Constraint: `UNIQUE (business_id, name)`.

### `counters`

Loket layanan.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `INT UNSIGNED` | Primary key |
| `business_id` | `INT UNSIGNED` | Foreign key ke `businesses` |
| `name` | `VARCHAR(80)` | Nama loket |
| `code` | `VARCHAR(10)` | Kode opsional |
| `is_active` | `TINYINT(1)` | Status loket |
| `created_at` | `DATETIME` | Waktu dibuat |
| `updated_at` | `DATETIME` | Waktu diperbarui |

Constraint: `UNIQUE (business_id, name)`.

### `users`

Akun untuk semua role.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `INT UNSIGNED` | Primary key |
| `business_id` | `INT UNSIGNED` | NULL untuk `SUPER_ADMIN` dan `CUSTOMER` |
| `counter_id` | `INT UNSIGNED` | Loket aktif untuk `STAFF` |
| `name` | `VARCHAR(120)` | Nama pengguna |
| `email` | `VARCHAR(160)` | Unik |
| `phone` | `VARCHAR(30)` | Opsional |
| `password_hash` | `VARCHAR(255)` | Hash bcrypt |
| `role` | `ENUM` | `SUPER_ADMIN`, `BUSINESS_ADMIN`, `STAFF`, `CUSTOMER` |
| `is_active` | `TINYINT(1)` | Status akun |
| `created_at` | `DATETIME` | Waktu dibuat |
| `updated_at` | `DATETIME` | Waktu diperbarui |

Constraint: `UNIQUE (email)`. `counter_id` menggunakan `ON DELETE SET NULL`. Satu loket hanya boleh memiliki satu petugas aktif; aturan ini ditegakkan pada lapisan aplikasi.

### `operating_hours`

Jam operasional per hari.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `INT UNSIGNED` | Primary key |
| `business_id` | `INT UNSIGNED` | Foreign key ke `businesses` |
| `day_of_week` | `TINYINT UNSIGNED` | `0` Minggu sampai `6` Sabtu |
| `open_time` | `TIME` | NULL jika tutup |
| `close_time` | `TIME` | NULL jika tutup |
| `is_closed` | `TINYINT(1)` | Penanda tutup |

Constraint: `UNIQUE (business_id, day_of_week)`.

### `queue_counters`

Penomoran harian atomik per usaha, layanan, dan tanggal.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `INT UNSIGNED` | Primary key |
| `business_id` | `INT UNSIGNED` | Foreign key ke `businesses` |
| `service_id` | `INT UNSIGNED` | Foreign key ke `services` |
| `queue_date` | `DATE` | Tanggal antrean |
| `last_number` | `INT UNSIGNED` | Nomor terakhir yang dipakai |

Constraint: `UNIQUE (business_id, service_id, queue_date)`.

Pembuatan nomor menggunakan:

```sql
INSERT INTO queue_counters (business_id, service_id, queue_date, last_number)
VALUES (?, ?, ?, 1)
ON DUPLICATE KEY UPDATE last_number = last_number + 1;
```

Setelah itu nilai `last_number` dibaca dengan `FOR UPDATE` di dalam transaksi. Kode antrean dibentuk dari `prefix` layanan dan nomor tiga digit, misalnya `A-001`.

### `queues`

Tabel utama antrean.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | Primary key |
| `business_id` | `INT UNSIGNED` | Foreign key ke `businesses` |
| `service_id` | `INT UNSIGNED` | Foreign key ke `services` |
| `counter_id` | `INT UNSIGNED` | Loket yang menangani |
| `customer_id` | `INT UNSIGNED` | User pelanggan, jika ada |
| `created_by` | `INT UNSIGNED` | User pembuat antrean |
| `handled_by` | `INT UNSIGNED` | Petugas yang menangani |
| `queue_number` | `INT UNSIGNED` | Nomor urut harian per layanan |
| `queue_code` | `VARCHAR(20)` | Kode tampilan, misalnya `A-001` |
| `queue_date` | `DATE` | Tanggal antrean menurut zona waktu usaha |
| `status` | `ENUM` | Status antrean |
| `customer_name` | `VARCHAR(120)` | Nama pelanggan walk-in atau pelanggan |
| `customer_phone` | `VARCHAR(30)` | Telepon pelanggan |
| `notes` | `VARCHAR(255)` | Catatan |
| `called_at` | `DATETIME` | Waktu dipanggil |
| `recall_at` | `DATETIME` | Waktu dipanggil ulang |
| `call_expires_at` | `DATETIME` | Batas waktu panggilan |
| `serving_at` | `DATETIME` | Waktu mulai dilayani |
| `completed_at` | `DATETIME` | Waktu selesai |
| `skipped_at` | `DATETIME` | Waktu dilewati |
| `cancelled_at` | `DATETIME` | Waktu dibatalkan |
| `recall_count` | `TINYINT UNSIGNED` | Jumlah panggilan ulang, maksimum 1 |
| `skip_count` | `TINYINT UNSIGNED` | Jumlah kali dilewati |
| `requeue_count` | `TINYINT UNSIGNED` | Jumlah panggil kembali antrean terlewat, maksimum 1 |
| `created_at` | `DATETIME` | Waktu dibuat |
| `updated_at` | `DATETIME` | Waktu diperbarui |

Constraint:

- `UNIQUE (business_id, service_id, queue_date, queue_number)`
- Index `(business_id, queue_date, status)`
- Index `(service_id, queue_date, status)`
- Index `(counter_id, status)`
- Index `(customer_id, created_at)`

Foreign key:

- `business_id` dan `service_id`: `ON DELETE CASCADE`
- `counter_id`, `customer_id`, `created_by`, `handled_by`: `ON DELETE SET NULL`

### `queue_histories`

Jejak audit perubahan status.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | Primary key |
| `queue_id` | `BIGINT UNSIGNED` | Foreign key ke `queues` |
| `business_id` | `INT UNSIGNED` | Foreign key ke `businesses` |
| `from_status` | `VARCHAR(20)` | Status sebelumnya |
| `to_status` | `VARCHAR(20)` | Status baru |
| `action` | `VARCHAR(40)` | Aksi, misalnya `CREATED`, `CALLED`, `STARTED` |
| `performed_by` | `INT UNSIGNED` | User yang melakukan aksi |
| `notes` | `VARCHAR(255)` | Catatan |
| `created_at` | `DATETIME` | Waktu kejadian |

`queue_id` menggunakan `ON DELETE CASCADE`. `performed_by` menggunakan `ON DELETE SET NULL`.

### `activity_logs`

Log aktivitas administratif dan autentikasi.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | Primary key |
| `business_id` | `INT UNSIGNED` | Usaha terkait, boleh NULL |
| `user_id` | `INT UNSIGNED` | User terkait, boleh NULL |
| `action` | `VARCHAR(60)` | Nama aksi |
| `entity_type` | `VARCHAR(40)` | Jenis entitas |
| `entity_id` | `BIGINT UNSIGNED` | ID entitas |
| `description` | `VARCHAR(255)` | Deskripsi |
| `ip_address` | `VARCHAR(64)` | Alamat IP |
| `created_at` | `DATETIME` | Waktu kejadian |

`business_id` dan `user_id` menggunakan `ON DELETE SET NULL` agar log tidak hilang saat data induk dihapus.

## Siklus Status

```text
WAITING
  -> CALLED
  -> SERVING
  -> COMPLETED

CALLED
  -> SKIPPED
  -> CALLED (requeue_count = 1)
  -> CANCELLED (jika tidak hadir lagi)

WAITING / CALLED / SKIPPED
  -> CANCELLED
```

Aturan tambahan:

- `recall_count` maksimum `1`.
- `requeue_count` maksimum `1`.
- Antrean hasil `requeue` tidak dapat dipanggil ulang dengan `recall`.
- Satu loket hanya boleh memiliki satu antrean berstatus `CALLED` atau `SERVING` pada tanggal yang sama.
- Aksi `call-next` menggunakan transaksi, `ORDER BY created_at ASC, id ASC`, dan `FOR UPDATE SKIP LOCKED` agar aman saat beberapa petugas memanggil bersamaan.

## Estimasi Waktu Tunggu

Estimasi menggunakan `estimateService`:

1. Ambil rata-rata durasi layanan dari antrean `COMPLETED` dalam 30 hari terakhir.
2. Gunakan rata-rata tersebut jika jumlah sampel minimal 3 dan nilainya lebih dari 0.
3. Jika tidak, gunakan `services.estimated_duration`.
4. Hitung jumlah loket aktif yang memiliki petugas aktif, minimal 1.
5. Estimasi menit:

```text
ceil(durasi_dasar * jumlah_antrean_di_depan / jumlah_loket_aktif)
```

Field `estimation_source` bernilai `history` atau `default`.

## Zona Waktu

- `queue_date` dihitung menggunakan `businesses.timezone`.
- `APP_TIMEZONE` menjadi fallback jika zona waktu usaha tidak tersedia.
- Koneksi MySQL menggunakan `dateStrings: true` dan `timezone: 'local'`.
- Frontend tidak mengirim tanggal untuk konsol petugas; backend memakai tanggal hari ini menurut zona waktu usaha.

## Isolasi Data

- `BUSINESS_ADMIN` dan `STAFF` selalu difilter dengan `users.business_id`.
- `SUPER_ADMIN` harus menyertakan `business_id` pada request operasional.
- `CUSTOMER` hanya dapat membaca antrean dengan `customer_id` miliknya.
- `ensureBusinessAccess` menolak akses lintas usaha.
- Foreign key menjaga integritas referensi antar-usaha.

## Soft Delete dan Retensi

- Layanan dengan riwayat antrean tidak dihapus permanen, tetapi dinonaktifkan.
- Loket yang masih direferensikan antrean atau petugas dinonaktifkan.
- Petugas dinonaktifkan dan dilepas dari loket, bukan dihapus.
- Usaha dapat dinonaktifkan oleh `SUPER_ADMIN`; login akun yang terhubung ke usaha nonaktif akan ditolak.
- Riwayat antrean dan `queue_histories` dipertahankan untuk laporan dan audit.

## Import dan Reset

Impor skema:

```powershell
Get-Content -Raw database\qflow.sql | & "C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysql.exe" -u root
```

Skema akan menghapus tabel QFlow yang sudah ada. Jangan jalankan pada database produksi tanpa backup.

Seed data demo:

```powershell
Set-Location backend
npm run seed
```
