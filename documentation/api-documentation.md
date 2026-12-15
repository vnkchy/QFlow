# QFlow API Documentation

Base URL lokal:

```text
http://localhost:3000/api
```

Base URL LAN:

```text
http://<IP-SERVER>:3000/api
```

Semua request dan response menggunakan JSON. Endpoint yang membutuhkan autentikasi harus menyertakan header:

```http
Authorization: Bearer <token>
```

## Format Response

Response sukses:

```json
{
  "success": true,
  "message": "Pesan",
  "data": {}
}
```

Response gagal:

```json
{
  "success": false,
  "message": "Pesan kesalahan"
}
```

Beberapa validasi menyertakan `errors`:

```json
{
  "success": false,
  "message": "Validasi gagal",
  "errors": {
    "email": "Email tidak valid"
  }
}
```

Kode status yang digunakan:

| Status | Arti |
| --- | --- |
| `200` | Berhasil |
| `201` | Data berhasil dibuat |
| `400` | Permintaan tidak lengkap atau konteks usaha tidak ada |
| `401` | Token tidak ada, tidak valid, atau kedaluwarsa |
| `403` | Role tidak diizinkan atau data milik usaha lain |
| `404` | Data tidak ditemukan |
| `409` | Konflik status, misalnya loket masih sibuk |
| `422` | Validasi input gagal |
| `500` | Kesalahan server |

## Cakupan Usaha

- `SUPER_ADMIN` tidak memiliki `business_id` tetap. Kirim `business_id` melalui query string untuk `GET`, atau melalui body JSON untuk `POST`, `PUT`, dan `PATCH`.
- `BUSINESS_ADMIN` dan `STAFF` selalu dibatasi ke `business_id` milik akun.
- `CUSTOMER` hanya dapat melihat antrean miliknya sendiri.
- Frontend admin menyimpan usaha aktif super admin di `localStorage` dan menambahkan `business_id` secara otomatis.

## Autentikasi

### POST `/auth/login`

Login untuk semua role.

Body:

```json
{
  "email": "admin@qflow.test",
  "password": "Admin123!"
}
```

Response `data`:

```json
{
  "token": "<jwt>",
  "user": {
    "id": 2,
    "business_id": 1,
    "business_name": "QFlow Barbershop",
    "counter_id": null,
    "counter_name": null,
    "name": "Admin QFlow Barbershop",
    "email": "admin@qflow.test",
    "phone": null,
    "role": "BUSINESS_ADMIN",
    "is_active": true
  }
}
```

### POST `/auth/register`

Registrasi pelanggan. Role selalu `CUSTOMER`.

Body:

```json
{
  "name": "Nama Pelanggan",
  "email": "pelanggan@example.com",
  "password": "Password123!",
  "phone": "08123456789"
}
```

### GET `/auth/me`

Mengembalikan profil pengguna dari token.

### PUT `/auth/account`

Memperbarui akun yang sedang login. Semua role terautentikasi dapat memakai endpoint ini.

Body:

```json
{
  "name": "Nama Baru",
  "email": "email.baru@example.com",
  "phone": "08123456789",
  "current_password": "PasswordLama123!",
  "new_password": "PasswordBaru456!"
}
```

- `current_password` wajib jika mengubah `email` atau `new_password`.
- `new_password` minimal 8 karakter dan harus berbeda dari password saat ini.
- `name` dan `email` wajib diisi.
- Response mengembalikan `user` yang sudah disanitasi tanpa `password_hash`.

### POST `/auth/logout`

Mencatat aktivitas logout. Token tidak disimpan di server, sehingga penghapusan token dilakukan di klien.

## Usaha

### GET `/businesses`

- `SUPER_ADMIN`: seluruh usaha.
- Role lain: usaha miliknya sendiri.

Response setiap item menyertakan `service_count`, `staff_count`, dan `counter_count`.

### GET `/businesses/:id`

Mengembalikan detail usaha beserta `services`, `counters`, `operating_hours`, dan `staff`.

### POST `/businesses`

Hanya `SUPER_ADMIN`.

Body:

```json
{
  "name": "Nama Usaha",
  "address": "Alamat",
  "phone": "021-123456",
  "description": "Deskripsi",
  "timezone": "Asia/Jakarta",
  "is_active": true
}
```

`name` wajib. Slug dibuat otomatis. Tujuh baris `operating_hours` default `09:00:00` sampai `21:00:00` dibuat otomatis.

### PUT `/businesses/:id`

`SUPER_ADMIN` dan `BUSINESS_ADMIN`. Hanya `SUPER_ADMIN` yang dapat mengubah `is_active`.

Field yang dapat dikirim: `name`, `logo_url`, `address`, `phone`, `description`, `timezone`, `is_active`.

### GET `/businesses/:id/operating-hours`

Mengembalikan tujuh hari operasional. `day_of_week`: `0` Minggu sampai `6` Sabtu.

### PUT `/businesses/:id/operating-hours`

Body:

```json
{
  "hours": [
    { "day_of_week": 1, "open_time": "09:00:00", "close_time": "21:00:00", "is_closed": false },
    { "day_of_week": 0, "is_closed": true }
  ]
}
```

## Layanan

### GET `/services`

Query opsional:

| Parameter | Keterangan |
| --- | --- |
| `active=1` | Hanya layanan aktif |
| `active=0` | Hanya layanan nonaktif |
| `search=potong` | Cari berdasarkan nama |

Response menyertakan `today_queues`.

### POST `/services`

Role: `SUPER_ADMIN`, `BUSINESS_ADMIN`.

Body:

```json
{
  "name": "Potong Rambut",
  "description": "Potong rambut pria",
  "price": 35000,
  "estimated_duration": 20,
  "prefix": "A",
  "is_active": true
}
```

`name` wajib. `estimated_duration` dalam menit. `price` opsional, berupa angka `>= 0`; gunakan `null` atau kosongkan jika harga belum ditentukan. `prefix` maksimal 5 karakter dan dinormalisasi menjadi huruf/angka kapital.

### PUT `/services/:id`

Field yang dapat diubah: `name`, `description`, `price`, `estimated_duration`, `prefix`, `is_active`.

### DELETE `/services/:id`

Jika layanan sudah memiliki riwayat antrean, layanan akan dinonaktifkan (`soft_deleted: true`) dan tidak dihapus permanen.

## Petugas dan Pengguna Usaha

Semua endpoint pada bagian ini hanya untuk `SUPER_ADMIN` dan `BUSINESS_ADMIN`.

### GET `/users`

Query opsional: `role=STAFF`, `role=BUSINESS_ADMIN`, `active=1`, `search=nama`.

### POST `/users`

Body:

```json
{
  "name": "Nama Petugas",
  "email": "petugas@example.com",
  "password": "Password123!",
  "phone": "08123456789",
  "role": "STAFF",
  "counter_id": 1,
  "is_active": true
}
```

`BUSINESS_ADMIN` hanya dapat membuat role `STAFF`. `SUPER_ADMIN` dapat membuat `BUSINESS_ADMIN` dan `STAFF`. Satu loket hanya boleh ditugaskan ke satu petugas aktif.

### PUT `/users/:id`

Field yang dapat diubah: `name`, `email`, `phone`, `password`, `role`, `counter_id`, `is_active`.

### DELETE `/users/:id`

Menonaktifkan pengguna dan melepas loketnya. Akun tidak dihapus permanen agar riwayat tetap utuh.

## Pelanggan

Endpoint ini hanya untuk `SUPER_ADMIN` dan `BUSINESS_ADMIN`.

### GET `/customers`

Mengembalikan akun `CUSTOMER`.

- `BUSINESS_ADMIN` hanya melihat pelanggan yang pernah memiliki antrean di usahanya.
- `SUPER_ADMIN` melihat semua pelanggan. Jika `business_id` dipilih, hasil dibatasi pada pelanggan yang terkait dengan usaha tersebut.
- Query opsional: `active=1`, `search=nama`, `business_id` untuk `SUPER_ADMIN`.

### PUT `/customers/:id`

Field yang dapat diubah: `name`, `email`, `phone`, `password`, dan `is_active` khusus `SUPER_ADMIN`.

- `BUSINESS_ADMIN` hanya dapat mengubah pelanggan yang terkait dengan usahanya.
- `password` minimal 8 karakter dan dipakai untuk mereset password pelanggan.
- Role pelanggan tidak dapat diubah melalui endpoint ini.

## Loket

### GET `/counters`

Response menyertakan `staff_name` dan jumlah `active_queues` hari ini.

### POST `/counters`

Role: `SUPER_ADMIN`, `BUSINESS_ADMIN`.

Body:

```json
{
  "name": "Loket 3",
  "code": "L3",
  "is_active": true
}
```

### PUT `/counters/:id`

Field: `name`, `code`, `is_active`.

### DELETE `/counters/:id`

Jika loket masih direferensikan antrean atau petugas, loket akan dinonaktifkan (`soft_deleted: true`).

## Antrean

### Status Antrean

| Status | Arti |
| --- | --- |
| `WAITING` | Menunggu dipanggil |
| `CALLED` | Sedang dipanggil |
| `SERVING` | Sedang dilayani |
| `SKIPPED` | Dilewati karena pelanggan tidak hadir |
| `COMPLETED` | Pelayanan selesai |
| `CANCELLED` | Dibatalkan |

### GET `/queues`

Query opsional:

| Parameter | Keterangan |
| --- | --- |
| `status=WAITING` | Satu status |
| `status=CALLED,SERVING` | Beberapa status dipisahkan koma |
| `date=2026-11-29` | Tanggal antrean |
| `from`, `to` | Rentang tanggal |
| `service_id` | Filter layanan |
| `counter_id` | Filter loket |
| `search` | Cari kode, nama pelanggan, atau nama user pelanggan |
| `page` | Halaman, default `1` |
| `limit` | Default `25`, maksimum `100` |
| `order` | `asc` atau `desc`, default `desc` |
| `all=1` | Tanpa filter tanggal default |

Jika `date`, `from`, dan `to` tidak dikirim, backend memakai tanggal hari ini menurut zona waktu usaha.

Response:

```json
{
  "success": true,
  "message": "Daftar antrean",
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "limit": 25,
      "total": 0,
      "total_pages": 0
    }
  }
}
```

Setiap item antrean menyertakan field database utama dan field turunan:

| Field | Keterangan |
| --- | --- |
| `is_call_expired` | `true` jika waktu panggilan sudah habis |
| `position` | Posisi antrean `WAITING` pada layanannya |
| `ahead_count` | Jumlah antrean menunggu di depannya |
| `estimated_wait_minutes` | Estimasi menunggu |
| `service_price` | Harga layanan, nullable |
| `average_service_minutes` | Dasar estimasi durasi layanan |
| `active_counters` | Jumlah loket aktif dengan petugas |
| `estimation_source` | `history` atau `default` |
| `can_recall` | Boleh dipanggil ulang |
| `can_requeue` | Boleh dipanggil kembali setelah dilewati |
| `can_start` | Boleh mulai dilayani |
| `can_complete` | Boleh diselesaikan |
| `can_skip` | Boleh dilewati |
| `can_cancel` | Boleh dibatalkan |

### POST `/queues`

Membuat antrean baru.

Body untuk petugas atau admin:

```json
{
  "service_id": 1,
  "customer_name": "Nama Pelanggan",
  "customer_phone": "08123456789",
  "notes": "Catatan"
}
```

Body untuk pelanggan:

```json
{
  "business_id": 1,
  "service_id": 1,
  "notes": "Catatan"
}
```

`service_id` wajib. Pelanggan hanya dapat memiliki satu antrean aktif per layanan per hari. Nomor dan kode antrean dibuat otomatis, misalnya `A-001`.

Response `201` berisi antrean yang dibuat.

### GET `/queues/:id`

Detail antrean beserta riwayat status.

### GET `/queues/:id/status`

Ringkasan status untuk polling:

```json
{
  "id": 10,
  "queue_code": "A-001",
  "status": "WAITING",
  "position": 1,
  "estimated_wait_minutes": 20,
  "is_call_expired": false,
  "service": { "id": 1, "name": "Potong Rambut" },
  "counter_name": null,
  "queue_date": "2026-11-29"
}
```

### GET `/queues/estimate`

Query: `service_id` wajib. Untuk `SUPER_ADMIN`, tambahkan `business_id`.

### POST `/queues/call-next`

Role: `SUPER_ADMIN`, `BUSINESS_ADMIN`, `STAFF`.

Body opsional:

```json
{
  "service_id": 1,
  "counter_id": 1
}
```

Mengambil antrean `WAITING` tertua secara FIFO. `STAFF` wajib memiliki loket dan loket harus kosong. `counter_id` hanya relevan untuk admin atau super admin.

### POST `/queues/:id/call`

Memanggil antrean tertentu. Body opsional `{ "counter_id": 1 }`.

### POST `/queues/:id/recall`

Memanggil ulang antrean `CALLED`. Hanya satu kali dan tidak berlaku untuk antrean hasil panggil kembali.

### POST `/queues/:id/start`

Mengubah `CALLED` menjadi `SERVING`.

### POST `/queues/:id/complete`

Mengubah `SERVING` menjadi `COMPLETED`.

### POST `/queues/:id/skip`

Mengubah `CALLED` menjadi `SKIPPED`. Jika antrean adalah hasil panggil kembali (`requeue_count >= 1`), status menjadi `CANCELLED`.

### POST `/queues/:id/requeue`

Memanggil kembali antrean `SKIPPED` satu kali. Status menjadi `CALLED` dan `requeue_count` menjadi `1`. Frontend petugas hanya mengaktifkan aksi ini setelah tidak ada antrean reguler menunggu.

### POST `/queues/:id/cancel`

Membatalkan antrean `WAITING`, `CALLED`, atau `SKIPPED`.

Body opsional:

```json
{
  "reason": "Pelanggan membatalkan"
}
```

## Laporan

### GET `/reports/dashboard`

Role: `SUPER_ADMIN`, `BUSINESS_ADMIN`, `STAFF`.

Response `data`:

```json
{
  "business": { "id": 1, "name": "QFlow Barbershop", "logo_url": null, "timezone": "Asia/Jakarta" },
  "date": "2026-11-29",
  "summary": {
    "total": 10,
    "waiting": 3,
    "called": 1,
    "serving": 1,
    "skipped": 0,
    "completed": 5,
    "cancelled": 0,
    "avg_service_minutes": 18.5,
    "avg_wait_minutes": 12.2
  },
  "chart": [],
  "recent_queues": [],
  "counters": [],
  "top_services": []
}
```

### GET `/reports/daily`

Role: `SUPER_ADMIN`, `BUSINESS_ADMIN`.

Query: `from`, `to`, `service_id`. Default hari ini.

Response: `range`, `summary`, `by_service`, `by_day`.

### GET `/reports/monthly`

Role: `SUPER_ADMIN`, `BUSINESS_ADMIN`.

Query: `month=YYYY-MM`, `service_id`.

Response: `month`, `range`, `summary`, `by_service`, `by_day`.

### GET `/reports/services`

Role: `SUPER_ADMIN`, `BUSINESS_ADMIN`.

Query: `from`, `to`.

Response: `range` dan `items` berisi ringkasan per layanan.

## API Publik

Tidak membutuhkan token.

### GET `/public/businesses`

Daftar usaha aktif beserta jumlah layanan aktif.

### GET `/public/businesses/:id`

Detail usaha aktif beserta layanan, jam operasional, dan jumlah loket aktif.

### GET `/public/businesses/:id/services`

Daftar layanan aktif beserta:

- `price` (nullable)
- `waiting_count`
- `estimated_wait_minutes`
- `estimation_source`

### GET `/public/businesses/:id/estimate?service_id=1`

Estimasi waktu tunggu untuk layanan tertentu.

### GET `/public/queues/:id/status`

Status antrean publik tanpa data pribadi yang sensitif.

## Matriks Role

| Endpoint | SUPER_ADMIN | BUSINESS_ADMIN | STAFF | CUSTOMER |
| --- | --- | --- | --- | --- |
| Login, register, me | Ya | Ya | Ya | Ya |
| Daftar usaha | Semua | Miliknya | Miliknya | Tidak |
| Buat usaha | Ya | Tidak | Tidak | Tidak |
| Ubah usaha | Ya | Ya | Tidak | Tidak |
| Toggle aktif usaha | Ya | Tidak | Tidak | Tidak |
| Layanan | Ya | Ya | Lihat | Publik |
| Petugas | Ya | Ya | Tidak | Tidak |
| Loket | Ya | Ya | Lihat | Tidak |
| Antrean | Ya | Ya | Ya | Miliknya |
| Aksi antrean | Ya | Ya | Ya | Tidak |
| Laporan | Ya | Ya | Dashboard | Tidak |
| API publik | Tidak perlu token | Tidak perlu token | Tidak perlu token | Tidak perlu token |

## Contoh PowerShell

Login:

```powershell
$body = @{ email = 'admin@qflow.test'; password = 'Admin123!' } | ConvertTo-Json
$login = Invoke-RestMethod -Uri 'http://localhost:3000/api/auth/login' -Method Post -ContentType 'application/json' -Body $body
$headers = @{ Authorization = "Bearer $($login.data.token)" }
```

Dashboard:

```powershell
Invoke-RestMethod -Uri 'http://localhost:3000/api/reports/dashboard' -Headers $headers
```

Membuat antrean walk-in:

```powershell
$body = @{ service_id = 1; customer_name = 'Budi'; customer_phone = '08123456789' } | ConvertTo-Json
Invoke-RestMethod -Uri 'http://localhost:3000/api/queues' -Method Post -Headers $headers -ContentType 'application/json' -Body $body
```

Memanggil antrean berikutnya:

```powershell
Invoke-RestMethod -Uri 'http://localhost:3000/api/queues/call-next' -Method Post -Headers $headers -ContentType 'application/json' -Body '{}'
```
