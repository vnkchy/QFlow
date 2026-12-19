-- Migration 001: fitur operasional usaha, validasi lokasi/QR, dan batas antrean.
-- Jalankan SEKALI pada database lama yang sudah berisi data:
--   mysql -u root -p qflow_db < database/migrations/001_business_operational_features.sql
-- Instalasi baru yang mengimpor database/qflow.sql tidak perlu menjalankan file ini.

ALTER TABLE businesses
  ADD COLUMN open_time TIME NOT NULL DEFAULT '09:00:00' AFTER timezone,
  ADD COLUMN close_time TIME NOT NULL DEFAULT '21:00:00' AFTER open_time,
  ADD COLUMN is_temporarily_closed TINYINT(1) NOT NULL DEFAULT 0 AFTER close_time,
  ADD COLUMN latitude DECIMAL(10,7) NULL AFTER is_temporarily_closed,
  ADD COLUMN longitude DECIMAL(10,7) NULL AFTER latitude,
  ADD COLUMN google_maps_url VARCHAR(500) NULL AFTER longitude,
  ADD COLUMN daily_queue_limit INT UNSIGNED NULL AFTER google_maps_url,
  ADD COLUMN require_qr_scan TINYINT(1) NOT NULL DEFAULT 0 AFTER daily_queue_limit,
  ADD COLUMN qr_token VARCHAR(64) NULL AFTER require_qr_scan,
  ADD COLUMN require_location_validation TINYINT(1) NOT NULL DEFAULT 0 AFTER qr_token,
  ADD COLUMN location_radius_m INT UNSIGNED NOT NULL DEFAULT 100 AFTER require_location_validation,
  ADD UNIQUE KEY uq_businesses_qr_token (qr_token);

ALTER TABLE queues
  ADD COLUMN customer_latitude DECIMAL(10,7) NULL AFTER notes,
  ADD COLUMN customer_longitude DECIMAL(10,7) NULL AFTER customer_latitude,
  ADD COLUMN location_distance_m INT UNSIGNED NULL AFTER customer_longitude,
  ADD COLUMN qr_verified TINYINT(1) NOT NULL DEFAULT 0 AFTER location_distance_m;
