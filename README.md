# QFlow

QFlow adalah sistem manajemen antrean multi-usaha (multi-tenant) yang terdiri dari REST API, website admin, konsol petugas, dan aplikasi pelanggan Flutter. Satu instalasi dapat melayani banyak usaha dengan data yang terisolasi berdasarkan `business_id`. Aplikasi pelanggan tersedia di folder `QFlowMobile`.

## Fitur

- Manajemen usaha untuk `SUPER_ADMIN`.
- Dashboard operasional per usaha.
- Manajemen layanan, petugas, loket, jam operasional, dan antrean.
- Harga layanan opsional yang tampil di admin dan aplikasi pelanggan.
- Halaman **Akun Saya** untuk mengubah nama, email, nomor telepon, dan password sendiri.
- Reset akun/password petugas oleh admin usaha dan reset akun admin usaha oleh super admin.
- Halaman **Pelanggan** di admin untuk mengubah akun atau mereset password pelanggan yang terkait dengan usaha.
- Konsol petugas untuk memanggil, memanggil ulang, memulai, menyelesaikan, melewati, dan memanggil kembali antrean terlewat.
- Antrean walk-in dari konsol petugas.
- Nomor antrean harian per layanan dengan format prefiks, misalnya `A-001`.
- Penomoran atomik menggunakan tabel `queue_counters`.
- Aturan FIFO untuk pemanggilan antrean berikutnya.
- Estimasi waktu tunggu berdasarkan riwayat layanan 30 hari atau durasi default.
- Laporan dashboard, harian, bulanan, dan per layanan.
- Riwayat perubahan status antrean pada `queue_histories`.
- Polling frontend setiap 5 detik sebagai fallback otomatis untuk pembaruan real-time Socket.IO.
- Jam buka-tutup otomatis per hari (WIB) dan tombol tutup sementara.
- Lokasi usaha (latitude, longitude, link Google Maps), validasi radius lokasi, batas antrean harian, dan validasi scan QR check-in.
- Hook webhook push notification (`QUEUE_PUSH_WEBHOOK_URL`) saat antrean berstatus `CALLED`.
- Akses LAN melalui alamat IP komputer server.
- API publik untuk kebutuhan aplikasi pelanggan Flutter.
- Notifikasi suara dan getaran di aplikasi pelanggan saat antrean dipanggil, termasuk nama pelanggan dan loket.

## Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Backend | Node.js, Express 4 |
| Database | MySQL 8, InnoDB, `utf8mb4` |
| Autentikasi | JWT, bcrypt |
| Frontend | HTML, CSS, JavaScript vanilla |
| HTTP client | Fetch API bawaan browser |
| Testing | Script smoke test Node.js |

## Struktur Proyek

```text
QFlow/
├─ backend/
│  ├─ scripts/
│  │  ├─ seed.js
│  │  └─ smoke-test.js
│  ├─ src/
│  │  ├─ config/
│  │  ├─ controllers/
│  │  ├─ middleware/
│  │  ├─ routes/
│  │  ├─ services/
│  │  └─ utils/
│  ├─ .env
│  ├─ package.json
│  └─ server.js
├─ database/
│  └─ qflow.sql
├─ documentation/
│  ├─ api-documentation.md
│  ├─ database-design.md
│  └─ local-network-setup.md
├─ frontend/
│  ├─ admin/
│  ├─ assets/
│  ├─ css/
│  ├─ js/
│  ├─ staff/
│  └─ login.html
├─ .env.example
└─ README.md
```

## Kebutuhan

- Node.js 18 atau lebih baru. Proyek ini diuji dengan Node.js 26.
- MySQL 8 atau lebih baru.
- Browser modern.
- Flutter 3.x untuk membangun aplikasi pelanggan di `../QFlowMobile`.
- Untuk akses LAN: komputer server dan perangkat klien berada di jaringan yang sama.

## Mulai Cepat

### 1. Jalankan MySQL

Jika MySQL sudah terpasang sebagai Windows service, jalankan service tersebut. Pada mesin pengembangan ini MySQL berasal dari Laragon dan dijalankan manual:

```powershell
& "C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqld.exe" --datadir="C:\laragon\data\mysql-8.4" --port=3306 --console
```

Biarkan terminal tersebut terbuka. Sesuaikan path jika instalasi MySQL berbeda.

### 2. Impor skema database

Dari root proyek:

```powershell
Get-Content -Raw database\qflow.sql | & "C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysql.exe" -u root
```

Jika user MySQL memiliki password, tambahkan `-p`.

Perintah ini membuat database `qflow_db`, seluruh tabel, indeks, dan foreign key. Skema akan menghapus tabel lama dengan nama yang sama, jadi jangan jalankan pada database produksi tanpa backup.

Jika database sudah ada sebelumnya (versi lama), jalankan migrasi tambahan satu kali:

```powershell
Get-Content -Raw database\migrations\001_business_operational_features.sql | & "C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysql.exe" -u root qflow_db
```

### 3. Konfigurasi backend

```powershell
Copy-Item .env.example backend\.env
```

Sesuaikan `backend/.env`, terutama `DB_PASSWORD` dan `JWT_SECRET`. Nilai default cocok untuk MySQL lokal tanpa password.

### 4. Instal dependensi dan isi data

Untuk **development / demo** (ditolak otomatis bila `NODE_ENV=production`):

```powershell
Set-Location backend
npm install
npm run seed
```

Seed bersifat idempotent untuk usaha, layanan, loket, dan akun demo. Seed juga menambahkan contoh riwayat antrean.

Untuk **produksi** (hanya membuat akun `SUPER_ADMIN` awal tanpa akun demo):

```powershell
$env:NODE_ENV="production"
$env:SEED_ADMIN_EMAIL="admin@domainanda.com"
$env:SEED_ADMIN_PASSWORD="PasswordKuatMinimal10Karakter!"
npm run seed:prod
```

### 5. Jalankan server

```powershell
npm start
```

Atau untuk pengembangan dengan restart otomatis:

```powershell
npm run dev
```

Server mendengarkan `0.0.0.0:3000` sehingga dapat diakses dari perangkat lain di LAN.

## Alamat Aplikasi

| Halaman | URL lokal |
| --- | --- |
| Login | http://localhost:3000/login.html |
| Dashboard admin | http://localhost:3000/admin/dashboard.html |
| Daftar usaha (super admin) | http://localhost:3000/admin/businesses.html |
| Konsol petugas | http://localhost:3000/staff/ |
| Health check API | http://localhost:3000/api/health |

Akses LAN menggunakan alamat IPv4 komputer server, misalnya:

```text
http://192.168.0.100:3000/login.html
```

Lihat [local-network-setup.md](documentation/local-network-setup.md) untuk firewall dan troubleshooting.

## Akun Demo

| Role | Email | Password | Keterangan |
| --- | --- | --- | --- |
| Super Admin | `superadmin@qflow.test` | `Super123!` | Mengelola semua usaha |
| Admin Usaha | `admin@qflow.test` | `Admin123!` | Admin QFlow Barbershop |
| Petugas | `staff1@qflow.test` | `Staff123!` | Loket 1 |
| Petugas | `staff2@qflow.test` | `Staff123!` | Loket 2 |
| Pelanggan | `customer@qflow.test` | `Customer123!` | Akun pelanggan demo |

Business ID demo adalah `1` (`QFlow Barbershop`).

### Usaha Demo Tambahan

Dijalankan otomatis oleh `npm run seed` (atau impor `database/seed-businesses.sql` untuk database cloud/TiDB).

Semua **admin usaha** memakai password `Admin123!` dan semua **petugas** memakai password `Staff123!`.

| Usaha | Email Admin | Email Petugas |
| --- | --- | --- |
| Klinik Kesehatan & Dokter Gigi | `admin.klinik@qflow.test` | `staff.klinik@qflow.test` |
| Bengkel Motor & Cuci Mobil | `admin.bengkel@qflow.test` | `staff.bengkel@qflow.test` |
| Kantor Bank & Layanan Publik | `admin.bank@qflow.test` | `staff.bank@qflow.test` |
| Salon Kecantikan & Beauty Clinic | `admin.salon@qflow.test` | `staff.salon@qflow.test` |
| Service Center HP & Laptop | `admin.service@qflow.test` | `staff.service@qflow.test` |
| Restoran & Kafe | `admin.resto@qflow.test` | `staff.resto@qflow.test` |
| Apotek & Farmasi | `admin.apotek@qflow.test` | `staff.apotek@qflow.test` |
| Notaris & Konsultan Hukum | `admin.notaris@qflow.test` | `staff.notaris@qflow.test` |
| Studio Foto & Percetakan | `admin.studio@qflow.test` | `staff.studio@qflow.test` |
| Klinik Hewan & Pet Shop | `admin.pethealth@qflow.test` | `staff.pethealth@qflow.test` |

> Ganti seluruh akun dan password demo sebelum digunakan di lingkungan nyata. Akun operasional lokal tidak ditulis di README; setelah login, ubah password melalui menu **Akun Saya**.

## Peran Pengguna

### SUPER_ADMIN

- Melihat seluruh usaha.
- Membuat dan mengubah usaha.
- Mengaktifkan atau menonaktifkan usaha.
- Memilih usaha aktif, lalu membuka dashboard operasional usaha tersebut.
- Dapat mengelola data usaha yang dipilih seperti layanan, petugas, loket, antrean, dan laporan.

### BUSINESS_ADMIN

- Terikat pada satu `business_id`.
- Mengelola dashboard, layanan, petugas, loket, antrean, laporan, dan pengaturan usaha.
- Tidak dapat mengubah status aktif usaha.
- Hanya dapat mengelola petugas, bukan admin usaha lain.

### STAFF

- Terikat pada satu `business_id` dan satu `counter_id`.
- Menggunakan konsol petugas.
- Memanggil antrean berikutnya, memanggil ulang, memulai, menyelesaikan, melewati, dan memanggil kembali antrean terlewat.
- Membuat antrean walk-in.
- Tidak dapat mengakses halaman admin.

### CUSTOMER

- Menggunakan API pelanggan atau aplikasi Flutter.
- Melihat usaha dan layanan aktif.
- Mendaftar, membuat antrean, dan memantau status antrean miliknya.

## Siklus Status Antrean

```text
WAITING -> CALLED -> SERVING -> COMPLETED
CALLED  -> SKIPPED -> CALLED (requeue sekali) -> CANCELLED
WAITING / CALLED / SKIPPED -> CANCELLED
```

Aturan operasional:

- Nomor antrean dibuat per usaha, layanan, dan tanggal.
- `call-next` memilih antrean `WAITING` tertua secara FIFO.
- Satu loket hanya boleh memiliki satu antrean aktif (`CALLED` atau `SERVING`).
- Waktu panggilan default 120 detik.
- Pemanggilan ulang hanya satu kali dengan waktu default 60 detik.
- Antrean `SKIPPED` dapat dipanggil kembali satu kali.
- Jika pelanggan tetap tidak hadir setelah dipanggil kembali, antrean menjadi `CANCELLED`.
- Konsol petugas menonaktifkan tombol panggil kembali antrean terlewat selama masih ada antrean reguler menunggu.
- Setiap perubahan status dicatat pada `queue_histories`.

## Pengujian

Pastikan MySQL dan backend berjalan, lalu dari folder `backend`:

```powershell
npm run test:smoke
```

Smoke test memeriksa health check, login semua role demo, dashboard, layanan, pembuatan antrean, panggil, mulai, selesai, lewati, panggil ulang, pembatalan, daftar usaha, dan akses halaman utama.

Smoke test membuat antrean demo baru yang akan tersimpan sebagai riwayat. Gunakan database pengembangan, bukan produksi.

## Variabel Lingkungan

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `NODE_ENV` | `development` | Mode aplikasi |
| `HOST` | `0.0.0.0` | Alamat bind server |
| `PORT` | `3000` | Port HTTP |
| `DB_HOST` | `127.0.0.1` | Host MySQL |
| `DB_PORT` | `3306` | Port MySQL |
| `DB_USER` | `root` | User MySQL |
| `DB_PASSWORD` | kosong | Password MySQL |
| `DB_NAME` | `qflow_db` | Nama database |
| `JWT_SECRET` | nilai contoh | Wajib diganti di produksi |
| `JWT_EXPIRES_IN` | `12h` | Masa berlaku token |
| `QUEUE_CALL_TIMEOUT_SECONDS` | `120` | Batas waktu panggilan |
| `QUEUE_RECALL_TIMEOUT_SECONDS` | `60` | Batas waktu panggilan ulang |
| `APP_TIMEZONE` | `Asia/Jakarta` | Zona waktu default |
| `CORS_ORIGIN` | `http://192.168.0.100:3000,http://localhost:3000` | Origin yang diizinkan, pisahkan dengan koma; hindari `*` |

## Catatan Keamanan

- Ganti `JWT_SECRET` dan password database sebelum produksi.
- Jangan gunakan akun demo di produksi.
- Gunakan daftar origin eksplisit pada `CORS_ORIGIN`; hindari `*` untuk deployment bersama/LAN.
- Gunakan HTTPS di belakang reverse proxy untuk produksi.
- Tambahkan rate limiting dan backup database untuk produksi.
- File `backend/.env` tidak boleh dimasukkan ke repositori.
- Biarkan MySQL hanya mendengarkan `127.0.0.1`; jangan membuka port `3306` ke LAN.
- Batasi port `3000` pada profil firewall Private dan jangan menonaktifkan firewall.

## Troubleshooting

### Backend gagal terhubung ke database

- Pastikan MySQL berjalan.
- Periksa `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, dan `DB_NAME`.
- Pastikan `database/qflow.sql` sudah diimpor.

### Port 3000 sudah digunakan

```powershell
Get-NetTCPConnection -LocalPort 3000
```

Hentikan proses yang memakai port tersebut atau ubah `PORT` di `backend/.env`.

### Login gagal

- Jalankan `npm run seed`.
- Pastikan usaha demo aktif.
- Periksa email dan password.
- Jika akun staf dinonaktifkan, aktifkan kembali melalui halaman Petugas.

### Petugas tidak dapat memanggil antrean

- Pastikan petugas sudah ditugaskan ke loket pada halaman Petugas.
- Pastikan loket aktif.
- Pastikan tidak ada antrean `CALLED` atau `SERVING` lain di loket yang sama.

### Halaman LAN tidak dapat dibuka

- Pastikan server berjalan dengan `HOST=0.0.0.0`.
- Izinkan port 3000 pada Windows Firewall.
- Pastikan perangkat berada di jaringan yang sama.
- Nonaktifkan AP isolation jika menggunakan Wi-Fi publik.
- Periksa alamat IP terbaru dengan `ipconfig`.

## Dokumentasi

- [Dokumentasi API](documentation/api-documentation.md)
- [Desain Database](documentation/database-design.md)
- [Setup Jaringan Lokal](documentation/local-network-setup.md)

## Integrasi Flutter

Aplikasi Flutter pelanggan dapat menggunakan:

- `GET /api/public/businesses`
- `GET /api/public/businesses/:id`
- `GET /api/public/businesses/:id/services`
- `GET /api/public/businesses/:id/estimate?service_id=...`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/queues` dengan token pelanggan
- `GET /api/queues` dengan token pelanggan
- `GET /api/queues/:id/status`
- `GET /api/public/queues/:id/status`

Aplikasi `QFlowMobile` memantau antrean aktif setiap 5 detik. Saat antrean dipanggil atau dipanggil ulang (`CALLED`), aplikasi menampilkan notifikasi, memutar suara sistem dan getaran, lalu membacakan nama pelanggan, kode antrean, dan loket menggunakan `flutter_tts` (Bahasa Indonesia).

Gunakan base URL `http://<IP-SERVER>:3000/api` untuk perangkat fisik di LAN.
