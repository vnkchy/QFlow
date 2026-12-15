-- QFlow additional demo businesses
-- Idempotent: safe to import repeatedly. Import after database/qflow.sql
USE qflow_db;

-- Business admin password: Admin123!
-- Business staff password: Staff123!

-- ============================================================
-- Klinik Kesehatan & Dokter Gigi
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Klinik Kesehatan & Dokter Gigi', 'klinik-kesehatan-dokter-gigi', NULL, 'Jl. Pemuda No. 21, Bogor', '0251-5550201', 'Klinik kesehatan umum dan dokter gigi dengan pendaftaran antrean digital.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'klinik-kesehatan-dokter-gigi' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Konsultasi Dokter Umum', 'Pemeriksaan dan konsultasi dokter umum', 50000.00, 15, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Pemeriksaan Gigi', 'Pemeriksaan kesehatan gigi dan mulut', 100000.00, 30, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Scaling Gigi', 'Pembersihan karang gigi', 250000.00, 45, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Tambal Gigi', 'Penambalan gigi berlubang', 200000.00, 60, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Pendaftaran', 'P1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Ruang Dokter', 'D1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Klinik Kesehatan', 'admin.klinik@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Pendaftaran' LIMIT 1), 'Petugas Pendaftaran', 'staff.klinik@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

-- ============================================================
-- Bengkel Motor & Cuci Mobil
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Bengkel Motor & Cuci Mobil', 'bengkel-motor-cuci-mobil', NULL, 'Jl. Raya Bogor KM 12, Depok', '021-5550202', 'Bengkel servis motor dan cuci mobil dengan antrean teratur.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'bengkel-motor-cuci-mobil' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Servis Motor Ringan', 'Servis ringan motor harian', 75000.00, 30, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Servis Motor Besar', 'Servis besar dan turun mesin', 150000.00, 60, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Cuci Motor', 'Cuci motor dan pembersihan', 20000.00, 20, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Cuci Mobil', 'Cuci mobil lengkap', 50000.00, 30, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Loket Servis', 'S1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Area Cuci', 'C1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Bengkel', 'admin.bengkel@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Loket Servis' LIMIT 1), 'Petugas Servis', 'staff.bengkel@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

-- ============================================================
-- Kantor Bank & Layanan Publik
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Kantor Bank & Layanan Publik', 'kantor-bank-layanan-publik', NULL, 'Jl. Sudirman No. 45, Jakarta', '021-5550203', 'Layanan perbankan, Samsat, dan Dukcapil dalam satu sistem antrean.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'kantor-bank-layanan-publik' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Setor Tunai', 'Setor tunai ke rekening', 0.00, 10, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Tarik Tunai', 'Penarikan tunai', 0.00, 10, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Pembuatan KTP', 'Layanan Dukcapil pembuatan KTP', 0.00, 20, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Perpanjangan SIM', 'Layanan Samsat perpanjangan SIM', 0.00, 25, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Teller', 'T1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Loket Samsat', 'S1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Bank & Layanan Publik', 'admin.bank@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Teller' LIMIT 1), 'Petugas Teller', 'staff.bank@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

-- ============================================================
-- Salon Kecantikan & Beauty Clinic
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Salon Kecantikan & Beauty Clinic', 'salon-kecantikan-beauty-clinic', NULL, 'Jl. Ahmad Yani No. 8, Bandung', '022-5550204', 'Salon kecantikan dan klinik perawatan wajah dengan reservasi antrean.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'salon-kecantikan-beauty-clinic' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Potong & Blow', 'Potong rambut dan blow dry', 100000.00, 45, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Creambath', 'Perawatan rambut creambath', 120000.00, 45, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Facial', 'Facial perawatan wajah', 200000.00, 60, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Perawatan Wajah', 'Perawatan wajah intensif', 300000.00, 75, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Meja Stylist', 'M1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Ruang Perawatan', 'R1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Salon & Beauty Clinic', 'admin.salon@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Meja Stylist' LIMIT 1), 'Petugas Salon', 'staff.salon@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

-- ============================================================
-- Service Center HP & Laptop
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Service Center HP & Laptop', 'service-center-hp-laptop', NULL, 'Jl. Malioboro No. 10, Yogyakarta', '0274-5550205', 'Service center HP dan laptop dengan antrean penerimaan perangkat.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'service-center-hp-laptop' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Ganti LCD HP', 'Penggantian layar LCD HP', 350000.00, 60, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Ganti Baterai', 'Penggantian baterai perangkat', 150000.00, 45, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Servis Laptop', 'Perbaikan dan servis laptop', 250000.00, 120, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Instal Ulang Sistem', 'Instal ulang sistem operasi', 100000.00, 60, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Penerimaan', 'P1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Meja Teknisi', 'T1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Service Center', 'admin.service@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Penerimaan' LIMIT 1), 'Petugas Penerimaan', 'staff.service@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

-- ============================================================
-- Restoran & Kafe
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Restoran & Kafe', 'restoran-kafe', NULL, 'Jl. Diponegoro No. 33, Surabaya', '031-5550206', 'Restoran dan kafe dengan sistem waiting list meja.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'restoran-kafe' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Meja 2 Orang', 'Waiting list meja untuk 2 orang', 0.00, 60, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Meja 4 Orang', 'Waiting list meja untuk 4 orang', 0.00, 60, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Meja 6 Orang', 'Waiting list meja untuk 6 orang', 0.00, 90, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Reservasi VIP', 'Reservasi ruang VIP', 0.00, 120, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Front Desk', 'F1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Reservasi', 'R1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Restoran & Kafe', 'admin.resto@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Front Desk' LIMIT 1), 'Host Front Desk', 'staff.resto@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

-- ============================================================
-- Apotek & Farmasi
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Apotek & Farmasi', 'apotek-farmasi', NULL, 'Jl. Kesehatan No. 17, Semarang', '024-5550207', 'Apotek dan farmasi dengan antrean penebusan resep.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'apotek-farmasi' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Tebus Resep', 'Penebusan resep dokter', 0.00, 10, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Konsultasi Apoteker', 'Konsultasi dengan apoteker', 0.00, 15, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Obat Bebas', 'Pembelian obat tanpa resep', 0.00, 5, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Cek Tekanan Darah', 'Pemeriksaan tekanan darah', 0.00, 10, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Loket Obat', 'L1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Konseling', 'K1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Apotek & Farmasi', 'admin.apotek@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Loket Obat' LIMIT 1), 'Apoteker', 'staff.apotek@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

-- ============================================================
-- Notaris & Konsultan Hukum
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Notaris & Konsultan Hukum', 'notaris-konsultan-hukum', NULL, 'Jl. Thamrin No. 55, Jakarta', '021-5550208', 'Kantor notaris dan konsultan hukum dengan antrean konsultasi.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'notaris-konsultan-hukum' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Konsultasi Hukum', 'Konsultasi hukum umum', 300000.00, 60, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Legalisasi Dokumen', 'Legalisasi dan legalisir dokumen', 100000.00, 30, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Pembuatan Akta', 'Pembuatan akta notaris', 1500000.00, 120, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Pendirian PT', 'Pendirian badan usaha PT', 5000000.00, 180, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Ruang Notaris', 'N1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Ruang Konsultasi', 'K1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Notaris', 'admin.notaris@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Ruang Notaris' LIMIT 1), 'Petugas Notaris', 'staff.notaris@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

-- ============================================================
-- Studio Foto & Percetakan
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Studio Foto & Percetakan', 'studio-foto-percetakan', NULL, 'Jl. Pahlawan No. 2, Malang', '0341-5550209', 'Studio foto dan percetakan dengan antrean cetak dokumen.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'studio-foto-percetakan' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Foto Paspor', 'Sesi foto paspor', 50000.00, 20, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Cetak Foto', 'Cetak foto ukuran standar', 30000.00, 15, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Pas Foto + Cetak', 'Paket pas foto dan cetak', 75000.00, 30, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Cetak Dokumen', 'Cetak dokumen hitam putih/warna', 5000.00, 10, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Studio Foto', 'S1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Loket Cetak', 'L1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Studio Foto', 'admin.studio@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Studio Foto' LIMIT 1), 'Fotografer', 'staff.studio@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

-- ============================================================
-- Klinik Hewan & Pet Shop
-- ============================================================
INSERT INTO businesses (name, slug, logo_url, address, phone, description, timezone, is_active)
VALUES ('Klinik Hewan & Pet Shop', 'klinik-hewan-pet-shop', NULL, 'Jl. Veteteran No. 19, Bekasi', '021-5550210', 'Klinik hewan, pet shop, dan grooming dengan antrean perawatan.', 'Asia/Jakarta', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
  description = VALUES(description), timezone = VALUES(timezone), is_active = VALUES(is_active);
SET @bid := (SELECT id FROM businesses WHERE slug = 'klinik-hewan-pet-shop' LIMIT 1);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Pemeriksaan Hewan', 'Pemeriksaan kesehatan hewan', 150000.00, 30, 'A', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Vaksinasi', 'Vaksinasi hewan peliharaan', 200000.00, 20, 'B', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Grooming', 'Perawatan dan grooming hewan', 120000.00, 60, 'C', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO services (business_id, name, description, price, estimated_duration, prefix, is_active)
VALUES (@bid, 'Penitipan', 'Penitipan hewan harian', 80000.00, 30, 'D', 1)
ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price),
  estimated_duration = VALUES(estimated_duration), prefix = VALUES(prefix);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Ruang Dokter', 'D1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO counters (business_id, name, code, is_active)
VALUES (@bid, 'Grooming', 'G1', 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 0, '10:00:00', '18:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 1, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 2, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 3, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 4, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 5, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO operating_hours (business_id, day_of_week, open_time, close_time, is_closed)
VALUES (@bid, 6, '08:00:00', '21:00:00', 0)
ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, NULL, 'Admin Klinik Hewan', 'admin.pethealth@qflow.test', NULL, '$2b$10$nYmUzT5BfqvLGGjEcPO4y.EUGfMpN/Xl5YgHuuqQtz7hX8erB6/rW', 'BUSINESS_ADMIN', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);
INSERT INTO users (business_id, counter_id, name, email, phone, password_hash, role, is_active)
VALUES (@bid, (SELECT id FROM counters WHERE business_id = @bid AND name = 'Ruang Dokter' LIMIT 1), 'Dokter Hewan', 'staff.pethealth@qflow.test', NULL, '$2b$10$RX/dc2KrF3qKZYo88QVY6OKccTUiLWXGJ66AZBraTOssINLFVP47K', 'STAFF', 1)
ON DUPLICATE KEY UPDATE business_id = VALUES(business_id), counter_id = VALUES(counter_id),
  name = VALUES(name), role = VALUES(role), is_active = VALUES(is_active);

