-- Tambah harga layanan tanpa menghapus data yang sudah ada.
ALTER TABLE services
  ADD COLUMN price DECIMAL(12,2) NULL COMMENT 'harga layanan dalam Rupiah' AFTER description;
