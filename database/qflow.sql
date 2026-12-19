-- ============================================================
-- QFlow - Smart Queue Management System
-- MySQL schema
-- Import: mysql -u root -p < database/qflow.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS qflow_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE qflow_db;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS queue_histories;
DROP TABLE IF EXISTS queues;
DROP TABLE IF EXISTS queue_counters;
DROP TABLE IF EXISTS operating_hours;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS counters;
DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS businesses;
SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------
-- 1. businesses
-- ------------------------------------------------------------
CREATE TABLE businesses (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(120) NOT NULL,
  slug          VARCHAR(120) NOT NULL,
  logo_url      VARCHAR(255) NULL,
  address       VARCHAR(255) NULL,
  phone         VARCHAR(30) NULL,
  description   TEXT NULL,
  timezone      VARCHAR(60) NOT NULL DEFAULT 'Asia/Jakarta',
  open_time     TIME NOT NULL DEFAULT '09:00:00',
  close_time    TIME NOT NULL DEFAULT '21:00:00',
  is_temporarily_closed TINYINT(1) NOT NULL DEFAULT 0,
  latitude      DECIMAL(10,7) NULL,
  longitude     DECIMAL(10,7) NULL,
  google_maps_url VARCHAR(500) NULL,
  daily_queue_limit INT UNSIGNED NULL,
  require_qr_scan TINYINT(1) NOT NULL DEFAULT 0,
  qr_token      VARCHAR(64) NULL,
  require_location_validation TINYINT(1) NOT NULL DEFAULT 0,
  location_radius_m INT UNSIGNED NOT NULL DEFAULT 100,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_businesses_slug (slug),
  UNIQUE KEY uq_businesses_qr_token (qr_token),
  KEY idx_businesses_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 2. services
-- ------------------------------------------------------------
CREATE TABLE services (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id         INT UNSIGNED NOT NULL,
  name                VARCHAR(120) NOT NULL,
  description         VARCHAR(255) NULL,
  price               DECIMAL(12,2) NULL COMMENT 'harga layanan dalam Rupiah',
  estimated_duration  INT UNSIGNED NOT NULL DEFAULT 15 COMMENT 'minutes',
  prefix              VARCHAR(5) NOT NULL DEFAULT 'A' COMMENT 'queue code prefix',
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_services_business_name (business_id, name),
  KEY idx_services_business_active (business_id, is_active),
  CONSTRAINT fk_services_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 3. counters (loket)
-- ------------------------------------------------------------
CREATE TABLE counters (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id INT UNSIGNED NOT NULL,
  name        VARCHAR(80) NOT NULL,
  code        VARCHAR(10) NULL,
  is_active   TINYINT(1) NOT NULL DEFAULT 1,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_counters_business_name (business_id, name),
  KEY idx_counters_business_active (business_id, is_active),
  CONSTRAINT fk_counters_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 4. users
-- ------------------------------------------------------------
CREATE TABLE users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id   INT UNSIGNED NULL COMMENT 'NULL for SUPER_ADMIN and CUSTOMER',
  counter_id    INT UNSIGNED NULL COMMENT 'active counter for STAFF',
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(160) NOT NULL,
  phone         VARCHAR(30) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('SUPER_ADMIN','BUSINESS_ADMIN','STAFF','CUSTOMER') NOT NULL DEFAULT 'CUSTOMER',
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_business_role (business_id, role),
  KEY idx_users_counter (counter_id),
  CONSTRAINT fk_users_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_users_counter
    FOREIGN KEY (counter_id) REFERENCES counters (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 5. operating_hours (0 = Sunday ... 6 = Saturday)
-- ------------------------------------------------------------
CREATE TABLE operating_hours (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id INT UNSIGNED NOT NULL,
  day_of_week TINYINT UNSIGNED NOT NULL,
  open_time   TIME NULL,
  close_time  TIME NULL,
  is_closed   TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_operating_hours_business_day (business_id, day_of_week),
  CONSTRAINT fk_operating_hours_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 6. queue_counters (atomic daily sequence per service)
-- ------------------------------------------------------------
CREATE TABLE queue_counters (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id INT UNSIGNED NOT NULL,
  service_id  INT UNSIGNED NOT NULL,
  queue_date  DATE NOT NULL,
  last_number INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_queue_counters (business_id, service_id, queue_date),
  CONSTRAINT fk_queue_counters_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_queue_counters_service
    FOREIGN KEY (service_id) REFERENCES services (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 7. queues
-- ------------------------------------------------------------
CREATE TABLE queues (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id     INT UNSIGNED NOT NULL,
  service_id      INT UNSIGNED NOT NULL,
  counter_id      INT UNSIGNED NULL,
  customer_id     INT UNSIGNED NULL,
  created_by      INT UNSIGNED NULL,
  handled_by      INT UNSIGNED NULL,
  queue_number    INT UNSIGNED NOT NULL,
  queue_code      VARCHAR(20) NOT NULL,
  queue_date      DATE NOT NULL,
  status          ENUM('WAITING','CALLED','SERVING','SKIPPED','COMPLETED','CANCELLED')
                  NOT NULL DEFAULT 'WAITING',
  customer_name   VARCHAR(120) NULL,
  customer_phone  VARCHAR(30) NULL,
  notes           VARCHAR(255) NULL,
  customer_latitude DECIMAL(10,7) NULL,
  customer_longitude DECIMAL(10,7) NULL,
  location_distance_m INT UNSIGNED NULL,
  qr_verified     TINYINT(1) NOT NULL DEFAULT 0,
  called_at       DATETIME NULL,
  recall_at       DATETIME NULL,
  call_expires_at DATETIME NULL,
  serving_at      DATETIME NULL,
  completed_at    DATETIME NULL,
  skipped_at      DATETIME NULL,
  cancelled_at    DATETIME NULL,
  recall_count    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  skip_count      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  requeue_count   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_queues_number (business_id, service_id, queue_date, queue_number),
  KEY idx_queues_business_date_status (business_id, queue_date, status),
  KEY idx_queues_service_date_status (service_id, queue_date, status),
  KEY idx_queues_counter_status (counter_id, status),
  KEY idx_queues_customer (customer_id, created_at),
  CONSTRAINT fk_queues_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_queues_service
    FOREIGN KEY (service_id) REFERENCES services (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_queues_counter
    FOREIGN KEY (counter_id) REFERENCES counters (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_queues_customer
    FOREIGN KEY (customer_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_queues_created_by
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_queues_handled_by
    FOREIGN KEY (handled_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 8. queue_histories
-- ------------------------------------------------------------
CREATE TABLE queue_histories (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  queue_id      BIGINT UNSIGNED NOT NULL,
  business_id   INT UNSIGNED NOT NULL,
  from_status   VARCHAR(20) NULL,
  to_status     VARCHAR(20) NOT NULL,
  action        VARCHAR(40) NOT NULL,
  performed_by  INT UNSIGNED NULL,
  notes         VARCHAR(255) NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_queue_histories_queue (queue_id, created_at),
  KEY idx_queue_histories_business (business_id, created_at),
  CONSTRAINT fk_queue_histories_queue
    FOREIGN KEY (queue_id) REFERENCES queues (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_queue_histories_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_queue_histories_user
    FOREIGN KEY (performed_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 9. activity_logs
-- ------------------------------------------------------------
CREATE TABLE activity_logs (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id INT UNSIGNED NULL,
  user_id     INT UNSIGNED NULL,
  action      VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40) NULL,
  entity_id   BIGINT UNSIGNED NULL,
  description VARCHAR(255) NULL,
  ip_address  VARCHAR(64) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_activity_logs_business (business_id, created_at),
  KEY idx_activity_logs_user (user_id, created_at),
  CONSTRAINT fk_activity_logs_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_activity_logs_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 10. reviews (ulasan & rating pelanggan)
-- ------------------------------------------------------------
CREATE TABLE reviews (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id INT UNSIGNED NOT NULL,
  queue_id    BIGINT UNSIGNED NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  rating      TINYINT UNSIGNED NOT NULL,
  comment     VARCHAR(500) NULL,
  is_visible  TINYINT(1) NOT NULL DEFAULT 1,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reviews_queue (queue_id),
  KEY idx_reviews_business_created (business_id, created_at),
  KEY idx_reviews_customer (customer_id),
  CONSTRAINT fk_reviews_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_queue
    FOREIGN KEY (queue_id) REFERENCES queues (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_customer
    FOREIGN KEY (customer_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
