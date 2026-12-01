USE seblak_db;

-- Beralih ke pembayaran TUNAI DI KASIR saja.
-- Menghapus kolom bayar_online (pembayaran online) dan menyisakan
-- metode_bayar = 'tunai'. Aman tanpa menghapus data pesanan.

UPDATE pesanan SET metode_bayar = 'tunai';

ALTER TABLE pesanan
    MODIFY metode_bayar ENUM('tunai') NOT NULL DEFAULT 'tunai';

ALTER TABLE pesanan
    DROP COLUMN IF EXISTS bayar_online;
