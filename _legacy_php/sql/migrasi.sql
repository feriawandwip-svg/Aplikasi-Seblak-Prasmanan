USE seblak_db;

ALTER TABLE pesanan
    ADD COLUMN metode_bayar ENUM('tunai') NOT NULL DEFAULT 'tunai' AFTER tipe;

CREATE TABLE IF NOT EXISTS pesanan_log (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_pesanan INT UNSIGNED NOT NULL,
    status_pembayaran VARCHAR(20) NOT NULL DEFAULT '',
    status_pesanan VARCHAR(30) NOT NULL DEFAULT '',
    keterangan VARCHAR(100) NOT NULL DEFAULT '',
    dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_log_pesanan (id_pesanan),
    CONSTRAINT fk_log_pesanan FOREIGN KEY (id_pesanan)
        REFERENCES pesanan(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

INSERT INTO pesanan_log (id_pesanan, status_pembayaran, status_pesanan, keterangan)
SELECT id, status_pembayaran, status_pesanan, 'Riwayat sebelum migrasi'
FROM pesanan;