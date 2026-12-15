# QFlow Local Network Setup

Panduan ini menjelaskan cara menjalankan QFlow di komputer server dan mengaksesnya dari komputer, tablet, atau ponsel lain di jaringan lokal. Panduan juga mencakup konfigurasi yang akan dipakai aplikasi Flutter.

## Ringkasan

- Backend berjalan di port `3000`.
- Backend harus mendengarkan `0.0.0.0`, bukan hanya `127.0.0.1`.
- Perangkat klien harus berada di jaringan yang sama dengan server.
- Windows Firewall harus mengizinkan koneksi masuk ke port `3000`.
- Alamat IP server dapat berubah jika memakai DHCP. Periksa ulang dengan `ipconfig`.

## 1. Jalankan MySQL

Jika MySQL terpasang sebagai service Windows, jalankan service tersebut. Pada mesin pengembangan ini MySQL dari Laragon dijalankan manual:

```powershell
& "C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqld.exe" --datadir="C:\laragon\data\mysql-8.4" --port=3306 --console
```

Biarkan terminal MySQL tetap terbuka. Jika MySQL sudah berjalan, lewati langkah ini.

Periksa port MySQL:

```powershell
Test-NetConnection -ComputerName 127.0.0.1 -Port 3306 -InformationLevel Quiet
```

Hasil `True` berarti MySQL dapat dijangkau.

## 2. Konfigurasi Backend

Pastikan `backend/.env` berisi:

```env
HOST=0.0.0.0
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=qflow_db
CORS_ORIGIN=http://192.168.0.100:3000,http://localhost:3000,http://127.0.0.1:3000
```

`HOST=0.0.0.0` membuat server menerima koneksi dari antarmuka jaringan, bukan hanya localhost. `CORS_ORIGIN` diisi daftar origin eksplisit (bukan `*`) agar hanya website QFlow yang diizinkan mengakses API dari browser.

MySQL dikonfigurasi dengan `bind-address=127.0.0.1` pada `my.ini` agar hanya backend di laptop yang dapat terhubung. Jangan mengganti menjadi `0.0.0.0`; HP cukup mengakses API port 3000, bukan MySQL port 3306.

## 3. Jalankan Backend

```powershell
Set-Location D:\FlutterProjects\QFlow\backend
npm start
```

Atau untuk pengembangan:

```powershell
npm run dev
```

Server akan menampilkan alamat lokal dan alamat LAN yang terdeteksi.

## 4. Cari Alamat IP Server

```powershell
ipconfig
```

Cari bagian adapter yang aktif, misalnya `Wireless LAN adapter Wi-Fi`, lalu catat `IPv4 Address`.

Contoh pada mesin pengembangan ini:

```text
192.168.0.100
```

Alamat tersebut dapat berubah setelah reconnect atau restart router. Jangan menganggapnya permanen.

Alternatif PowerShell:

```powershell
Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
  Select-Object InterfaceAlias, IPAddress
```

## 5. Uji dari Komputer Server

```powershell
Invoke-WebRequest -Uri "http://127.0.0.1:3000/api/health" -UseBasicParsing
```

Jika berhasil, status HTTP akan `200` dan response berisi `QFlow API is running`.

## 6. Uji dari Perangkat Lain

Buka browser di ponsel atau komputer lain yang terhubung ke Wi-Fi yang sama:

```text
http://192.168.0.100:3000/login.html
```

Ganti `192.168.0.100` dengan IP server yang sedang aktif.

Halaman yang dapat diuji:

```text
http://192.168.0.100:3000/login.html
http://192.168.0.100:3000/admin/dashboard.html
http://192.168.0.100:3000/staff/
http://192.168.0.100:3000/api/health
```

## 7. Izinkan Port 3000 di Windows Firewall

Jalankan PowerShell sebagai Administrator. Pastikan Wi-Fi ditandai **Private**, aktifkan firewall, lalu izinkan port 3000 hanya pada profil Private:

```powershell
Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private
Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True
New-NetFirewallRule `
  -DisplayName "QFlow Backend 3000" `
  -Direction Inbound `
  -Protocol TCP `
  -LocalPort 3000 `
  -Action Allow `
  -Profile Private
```

Jangan menonaktifkan firewall. Jika jaringan terpaksa Public, ubah profil jaringan menjadi Private; jangan membuka port 3000 ke Public.

Periksa aturan yang sudah ada:

```powershell
Get-NetFirewallRule -DisplayName "*QFlow*"
```

Hapus aturan jika tidak diperlukan lagi:

```powershell
Remove-NetFirewallRule -DisplayName "QFlow Backend 3000"
```

## 8. Periksa Port dari Klien

Di komputer klien Windows:

```powershell
Test-NetConnection -ComputerName 192.168.0.100 -Port 3000 -InformationLevel Detailed
```

Jika `TcpTestSucceeded` bernilai `True`, koneksi TCP berhasil. Jika `False`, periksa firewall, jaringan, dan IP server.

## 9. Konfigurasi Flutter

Gunakan base URL API, bukan URL halaman HTML:

```text
http://192.168.0.100:3000/api
```

Konfigurasi Flutter sudah terpusat di `QFlowMobile/lib/core/app_config.dart`:

```dart
const defaultLanApiBaseUrl = 'http://192.168.0.100:3000/api';
```

Ubah satu konstanta tersebut jika IP LAN berubah. Override saat build juga tersedia:

```powershell
flutter run --dart-define=QFLOW_API_URL=http://192.168.0.100:3000/api
```

Di aplikasi, URL juga dapat diganti melalui halaman **Pengaturan → URL API Server**.

Panduan alamat berdasarkan jenis perangkat:

| Perangkat | Base URL |
| --- | --- |
| Android Emulator | `http://10.0.2.2:3000/api` |
| iOS Simulator | `http://localhost:3000/api` |
| Perangkat fisik di LAN | `http://<IP-SERVER>:3000/api` |
| Web Flutter di komputer server | `http://localhost:3000/api` |

Catatan Android:

- Untuk pengembangan HTTP lokal, izinkan cleartext traffic pada konfigurasi Android.
- Contoh `android/app/src/main/AndroidManifest.xml`:

```xml
<application
    android:usesCleartextTraffic="true"
    ...>
```

- Untuk produksi, gunakan HTTPS dan hapus cleartext traffic.

Catatan iOS:

- iOS App Transport Security dapat memblokir HTTP. Untuk pengembangan, tambahkan pengecualian ATS pada `Info.plist` atau gunakan HTTPS.

## 10. Endpoint untuk Flutter

Endpoint publik tanpa token:

```text
GET /api/public/businesses
GET /api/public/businesses/:id
GET /api/public/businesses/:id/services
GET /api/public/businesses/:id/estimate?service_id=1
GET /api/public/queues/:id/status
```

Endpoint pelanggan dengan token:

```text
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/me
POST /api/queues
GET  /api/queues
GET  /api/queues/:id
GET  /api/queues/:id/status
POST /api/queues/:id/cancel
```

Sertakan header:

```http
Authorization: Bearer <token>
Content-Type: application/json
```

## Troubleshooting

### Server hanya bisa diakses dari localhost

Periksa `backend/.env`:

```env
HOST=0.0.0.0
```

Restart backend setelah mengubah `.env`.

### Koneksi dari ponsel timeout

- Pastikan ponsel dan server berada di Wi-Fi yang sama.
- Periksa IP server dengan `ipconfig`.
- Pastikan Windows Firewall mengizinkan port 3000.
- Coba `Test-NetConnection` dari komputer lain.
- Beberapa Wi-Fi memakai AP isolation sehingga perangkat tidak dapat saling berkomunikasi. Gunakan hotspot atau jaringan lain.
- Jaringan tamu atau kantor mungkin memblokir koneksi antar-perangkat.

### Alamat IP berubah

Gunakan DHCP reservation pada router, atau tetapkan static IP pada komputer server. Setelah IP berubah, perbarui base URL Flutter dan bookmark browser.

### Port 3000 sudah digunakan

```powershell
Get-NetTCPConnection -LocalPort 3000
```

Hentikan proses yang memakai port tersebut, atau ubah `PORT` di `backend/.env` dan sesuaikan URL.

### MySQL tidak berjalan

```powershell
Test-NetConnection -ComputerName 127.0.0.1 -Port 3306 -InformationLevel Quiet
```

Jika `False`, jalankan MySQL. Jika memakai Laragon, buka Laragon dan start MySQL, atau jalankan `mysqld.exe` seperti pada langkah 1.

### Backend menampilkan `[db] connection failed`

- Periksa `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, dan `DB_NAME`.
- Pastikan database `qflow_db` sudah diimpor.
- Pastikan MySQL menerima koneksi TCP, bukan hanya named pipe.

### Login berhasil di server tetapi gagal di perangkat lain

- Periksa apakah perangkat memakai base URL yang benar.
- Pastikan request API mengarah ke IP server, bukan `localhost`.
- Periksa console browser atau log Flutter untuk status HTTP dan pesan error.
- Pastikan `CORS_ORIGIN` tidak memblokir origin aplikasi.

### Waktu antrean berbeda dengan tanggal perangkat

`queue_date` mengikuti zona waktu usaha (`businesses.timezone`), bukan zona waktu browser. Atur zona waktu usaha pada halaman Pengaturan atau melalui API `PUT /api/businesses/:id`.

## Checklist Cepat

- [ ] MySQL berjalan dan database `qflow_db` tersedia.
- [ ] `backend/.env` memakai `HOST=0.0.0.0`.
- [ ] Backend berjalan di port 3000.
- [ ] `http://127.0.0.1:3000/api/health` mengembalikan HTTP 200.
- [ ] Windows Firewall mengizinkan port 3000.
- [ ] IP server diketahui.
- [ ] `http://<IP-SERVER>:3000/login.html` dapat dibuka dari perangkat lain.
- [ ] Flutter memakai base URL `http://<IP-SERVER>:3000/api`.
