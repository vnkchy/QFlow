// Shared catalog of demo businesses used by seed.js and the SQL generator.
// Passwords are hashed at seed time; the fixed hashes below are verified
// bcrypt hashes of these passwords and are used only for SQL export.

const ADMIN_PASSWORD = 'Admin123!';
const STAFF_PASSWORD = 'Staff123!';

const ADMIN_HASH = '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW';
const STAFF_HASH = '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K';

const EXTRA_BUSINESSES = [
  {
    name: 'Klinik Kesehatan & Dokter Gigi',
    slug: 'klinik-kesehatan-dokter-gigi',
    description: 'Klinik kesehatan umum dan dokter gigi dengan pendaftaran antrean digital.',
    address: 'Jl. Pemuda No. 21, Bogor',
    phone: '0251-5550201',
    services: [
      { name: 'Konsultasi Dokter Umum', description: 'Pemeriksaan dan konsultasi dokter umum', duration: 15, prefix: 'A', price: 50000 },
      { name: 'Pemeriksaan Gigi', description: 'Pemeriksaan kesehatan gigi dan mulut', duration: 30, prefix: 'B', price: 100000 },
      { name: 'Scaling Gigi', description: 'Pembersihan karang gigi', duration: 45, prefix: 'C', price: 250000 },
      { name: 'Tambal Gigi', description: 'Penambalan gigi berlubang', duration: 60, prefix: 'D', price: 200000 }
    ],
    counters: [
      { name: 'Pendaftaran', code: 'P1' },
      { name: 'Ruang Dokter', code: 'D1' }
    ],
    admin: { name: 'Admin Klinik Kesehatan', email: 'admin.klinik@qflow.test' },
    staff: [{ name: 'Petugas Pendaftaran', email: 'staff.klinik@qflow.test', counter: 'Pendaftaran' }]
  },
  {
    name: 'Bengkel Motor & Cuci Mobil',
    slug: 'bengkel-motor-cuci-mobil',
    description: 'Bengkel servis motor dan cuci mobil dengan antrean teratur.',
    address: 'Jl. Raya Bogor KM 12, Depok',
    phone: '021-5550202',
    services: [
      { name: 'Servis Motor Ringan', description: 'Servis ringan motor harian', duration: 30, prefix: 'A', price: 75000 },
      { name: 'Servis Motor Besar', description: 'Servis besar dan turun mesin', duration: 60, prefix: 'B', price: 150000 },
      { name: 'Cuci Motor', description: 'Cuci motor dan pembersihan', duration: 20, prefix: 'C', price: 20000 },
      { name: 'Cuci Mobil', description: 'Cuci mobil lengkap', duration: 30, prefix: 'D', price: 50000 }
    ],
    counters: [
      { name: 'Loket Servis', code: 'S1' },
      { name: 'Area Cuci', code: 'C1' }
    ],
    admin: { name: 'Admin Bengkel', email: 'admin.bengkel@qflow.test' },
    staff: [{ name: 'Petugas Servis', email: 'staff.bengkel@qflow.test', counter: 'Loket Servis' }]
  },
  {
    name: 'Kantor Bank & Layanan Publik',
    slug: 'kantor-bank-layanan-publik',
    description: 'Layanan perbankan, Samsat, dan Dukcapil dalam satu sistem antrean.',
    address: 'Jl. Sudirman No. 45, Jakarta',
    phone: '021-5550203',
    services: [
      { name: 'Setor Tunai', description: 'Setor tunai ke rekening', duration: 10, prefix: 'A', price: 0 },
      { name: 'Tarik Tunai', description: 'Penarikan tunai', duration: 10, prefix: 'B', price: 0 },
      { name: 'Pembuatan KTP', description: 'Layanan Dukcapil pembuatan KTP', duration: 20, prefix: 'C', price: 0 },
      { name: 'Perpanjangan SIM', description: 'Layanan Samsat perpanjangan SIM', duration: 25, prefix: 'D', price: 0 }
    ],
    counters: [
      { name: 'Teller', code: 'T1' },
      { name: 'Loket Samsat', code: 'S1' }
    ],
    admin: { name: 'Admin Bank & Layanan Publik', email: 'admin.bank@qflow.test' },
    staff: [{ name: 'Petugas Teller', email: 'staff.bank@qflow.test', counter: 'Teller' }]
  },
  {
    name: 'Salon Kecantikan & Beauty Clinic',
    slug: 'salon-kecantikan-beauty-clinic',
    description: 'Salon kecantikan dan klinik perawatan wajah dengan reservasi antrean.',
    address: 'Jl. Ahmad Yani No. 8, Bandung',
    phone: '022-5550204',
    services: [
      { name: 'Potong & Blow', description: 'Potong rambut dan blow dry', duration: 45, prefix: 'A', price: 100000 },
      { name: 'Creambath', description: 'Perawatan rambut creambath', duration: 45, prefix: 'B', price: 120000 },
      { name: 'Facial', description: 'Facial perawatan wajah', duration: 60, prefix: 'C', price: 200000 },
      { name: 'Perawatan Wajah', description: 'Perawatan wajah intensif', duration: 75, prefix: 'D', price: 300000 }
    ],
    counters: [
      { name: 'Meja Stylist', code: 'M1' },
      { name: 'Ruang Perawatan', code: 'R1' }
    ],
    admin: { name: 'Admin Salon & Beauty Clinic', email: 'admin.salon@qflow.test' },
    staff: [{ name: 'Petugas Salon', email: 'staff.salon@qflow.test', counter: 'Meja Stylist' }]
  },
  {
    name: 'Service Center HP & Laptop',
    slug: 'service-center-hp-laptop',
    description: 'Service center HP dan laptop dengan antrean penerimaan perangkat.',
    address: 'Jl. Malioboro No. 10, Yogyakarta',
    phone: '0274-5550205',
    services: [
      { name: 'Ganti LCD HP', description: 'Penggantian layar LCD HP', duration: 60, prefix: 'A', price: 350000 },
      { name: 'Ganti Baterai', description: 'Penggantian baterai perangkat', duration: 45, prefix: 'B', price: 150000 },
      { name: 'Servis Laptop', description: 'Perbaikan dan servis laptop', duration: 120, prefix: 'C', price: 250000 },
      { name: 'Instal Ulang Sistem', description: 'Instal ulang sistem operasi', duration: 60, prefix: 'D', price: 100000 }
    ],
    counters: [
      { name: 'Penerimaan', code: 'P1' },
      { name: 'Meja Teknisi', code: 'T1' }
    ],
    admin: { name: 'Admin Service Center', email: 'admin.service@qflow.test' },
    staff: [{ name: 'Petugas Penerimaan', email: 'staff.service@qflow.test', counter: 'Penerimaan' }]
  },
  {
    name: 'Restoran & Kafe',
    slug: 'restoran-kafe',
    description: 'Restoran dan kafe dengan sistem waiting list meja.',
    address: 'Jl. Diponegoro No. 33, Surabaya',
    phone: '031-5550206',
    services: [
      { name: 'Meja 2 Orang', description: 'Waiting list meja untuk 2 orang', duration: 60, prefix: 'A', price: 0 },
      { name: 'Meja 4 Orang', description: 'Waiting list meja untuk 4 orang', duration: 60, prefix: 'B', price: 0 },
      { name: 'Meja 6 Orang', description: 'Waiting list meja untuk 6 orang', duration: 90, prefix: 'C', price: 0 },
      { name: 'Reservasi VIP', description: 'Reservasi ruang VIP', duration: 120, prefix: 'D', price: 0 }
    ],
    counters: [
      { name: 'Front Desk', code: 'F1' },
      { name: 'Reservasi', code: 'R1' }
    ],
    admin: { name: 'Admin Restoran & Kafe', email: 'admin.resto@qflow.test' },
    staff: [{ name: 'Host Front Desk', email: 'staff.resto@qflow.test', counter: 'Front Desk' }]
  },
  {
    name: 'Apotek & Farmasi',
    slug: 'apotek-farmasi',
    description: 'Apotek dan farmasi dengan antrean penebusan resep.',
    address: 'Jl. Kesehatan No. 17, Semarang',
    phone: '024-5550207',
    services: [
      { name: 'Tebus Resep', description: 'Penebusan resep dokter', duration: 10, prefix: 'A', price: 0 },
      { name: 'Konsultasi Apoteker', description: 'Konsultasi dengan apoteker', duration: 15, prefix: 'B', price: 0 },
      { name: 'Obat Bebas', description: 'Pembelian obat tanpa resep', duration: 5, prefix: 'C', price: 0 },
      { name: 'Cek Tekanan Darah', description: 'Pemeriksaan tekanan darah', duration: 10, prefix: 'D', price: 0 }
    ],
    counters: [
      { name: 'Loket Obat', code: 'L1' },
      { name: 'Konseling', code: 'K1' }
    ],
    admin: { name: 'Admin Apotek & Farmasi', email: 'admin.apotek@qflow.test' },
    staff: [{ name: 'Apoteker', email: 'staff.apotek@qflow.test', counter: 'Loket Obat' }]
  },
  {
    name: 'Notaris & Konsultan Hukum',
    slug: 'notaris-konsultan-hukum',
    description: 'Kantor notaris dan konsultan hukum dengan antrean konsultasi.',
    address: 'Jl. Thamrin No. 55, Jakarta',
    phone: '021-5550208',
    services: [
      { name: 'Konsultasi Hukum', description: 'Konsultasi hukum umum', duration: 60, prefix: 'A', price: 300000 },
      { name: 'Legalisasi Dokumen', description: 'Legalisasi dan legalisir dokumen', duration: 30, prefix: 'B', price: 100000 },
      { name: 'Pembuatan Akta', description: 'Pembuatan akta notaris', duration: 120, prefix: 'C', price: 1500000 },
      { name: 'Pendirian PT', description: 'Pendirian badan usaha PT', duration: 180, prefix: 'D', price: 5000000 }
    ],
    counters: [
      { name: 'Ruang Notaris', code: 'N1' },
      { name: 'Ruang Konsultasi', code: 'K1' }
    ],
    admin: { name: 'Admin Notaris', email: 'admin.notaris@qflow.test' },
    staff: [{ name: 'Petugas Notaris', email: 'staff.notaris@qflow.test', counter: 'Ruang Notaris' }]
  },
  {
    name: 'Studio Foto & Percetakan',
    slug: 'studio-foto-percetakan',
    description: 'Studio foto dan percetakan dengan antrean cetak dokumen.',
    address: 'Jl. Pahlawan No. 2, Malang',
    phone: '0341-5550209',
    services: [
      { name: 'Foto Paspor', description: 'Sesi foto paspor', duration: 20, prefix: 'A', price: 50000 },
      { name: 'Cetak Foto', description: 'Cetak foto ukuran standar', duration: 15, prefix: 'B', price: 30000 },
      { name: 'Pas Foto + Cetak', description: 'Paket pas foto dan cetak', duration: 30, prefix: 'C', price: 75000 },
      { name: 'Cetak Dokumen', description: 'Cetak dokumen hitam putih/warna', duration: 10, prefix: 'D', price: 5000 }
    ],
    counters: [
      { name: 'Studio Foto', code: 'S1' },
      { name: 'Loket Cetak', code: 'L1' }
    ],
    admin: { name: 'Admin Studio Foto', email: 'admin.studio@qflow.test' },
    staff: [{ name: 'Fotografer', email: 'staff.studio@qflow.test', counter: 'Studio Foto' }]
  },
  {
    name: 'Klinik Hewan & Pet Shop',
    slug: 'klinik-hewan-pet-shop',
    description: 'Klinik hewan, pet shop, dan grooming dengan antrean perawatan.',
    address: 'Jl. Veteteran No. 19, Bekasi',
    phone: '021-5550210',
    services: [
      { name: 'Pemeriksaan Hewan', description: 'Pemeriksaan kesehatan hewan', duration: 30, prefix: 'A', price: 150000 },
      { name: 'Vaksinasi', description: 'Vaksinasi hewan peliharaan', duration: 20, prefix: 'B', price: 200000 },
      { name: 'Grooming', description: 'Perawatan dan grooming hewan', duration: 60, prefix: 'C', price: 120000 },
      { name: 'Penitipan', description: 'Penitipan hewan harian', duration: 30, prefix: 'D', price: 80000 }
    ],
    counters: [
      { name: 'Ruang Dokter', code: 'D1' },
      { name: 'Grooming', code: 'G1' }
    ],
    admin: { name: 'Admin Klinik Hewan', email: 'admin.pethealth@qflow.test' },
    staff: [{ name: 'Dokter Hewan', email: 'staff.pethealth@qflow.test', counter: 'Ruang Dokter' }]
  }
];

module.exports = {
  ADMIN_PASSWORD,
  STAFF_PASSWORD,
  ADMIN_HASH,
  STAFF_HASH,
  EXTRA_BUSINESSES
};
