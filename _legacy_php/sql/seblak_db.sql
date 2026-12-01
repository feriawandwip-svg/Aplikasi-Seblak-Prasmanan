DROP DATABASE IF EXISTS seblak_db;
CREATE DATABASE seblak_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE seblak_db;

CREATE TABLE kategori (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(50) NOT NULL,
    urutan INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE menu_item (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_kategori INT UNSIGNED NOT NULL,
    nama VARCHAR(100) NOT NULL,
    harga_satuan DECIMAL(10,2) NOT NULL DEFAULT 0,
    aktif TINYINT(1) NOT NULL DEFAULT 1,
    INDEX idx_menu_kategori (id_kategori),
    CONSTRAINT fk_menu_kategori FOREIGN KEY (id_kategori)
        REFERENCES kategori(id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE kuah (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(50) NOT NULL,
    harga DECIMAL(10,2) NOT NULL DEFAULT 0,
    aktif TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE level_pedas (
    level TINYINT UNSIGNED PRIMARY KEY CHECK (level BETWEEN 0 AND 5),
    nama_level VARCHAR(30) NOT NULL DEFAULT '',
    surcharge DECIMAL(10,2) NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE meja (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nomor_meja INT UNSIGNED NOT NULL,
    aktif TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uq_meja_nomor (nomor_meja)
) ENGINE=InnoDB;

CREATE TABLE kasir (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nama_kasir VARCHAR(80) NOT NULL,
    username VARCHAR(50) NOT NULL,
    password VARCHAR(255) NOT NULL,
    UNIQUE KEY uq_kasir_username (username)
) ENGINE=InnoDB;

CREATE TABLE dapur (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nama_koki VARCHAR(80) NOT NULL,
    username VARCHAR(50) NOT NULL,
    password VARCHAR(255) NOT NULL,
    UNIQUE KEY uq_dapur_username (username)
) ENGINE=InnoDB;

CREATE TABLE pengguna (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(80) NOT NULL,
    username VARCHAR(50) NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin','pemilik') NOT NULL DEFAULT 'admin',
    UNIQUE KEY uq_pengguna_username (username)
) ENGINE=InnoDB;

CREATE TABLE pelanggan (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nama_pelanggan VARCHAR(80) NOT NULL,
    id_meja INT UNSIGNED NULL,
    waktu_masuk DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pelanggan_meja (id_meja),
    CONSTRAINT fk_pelanggan_meja FOREIGN KEY (id_meja)
        REFERENCES meja(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE pesanan (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    kode VARCHAR(30) NOT NULL,
    id_pelanggan INT UNSIGNED NOT NULL,
    nama_pelanggan VARCHAR(80) NOT NULL,
    no_meja INT UNSIGNED NULL,
    id_kasir INT UNSIGNED NULL,
    id_dapur INT UNSIGNED NULL,
    tipe ENUM('dine-in','takeaway') NOT NULL DEFAULT 'dine-in',
    metode_bayar ENUM('tunai') NOT NULL DEFAULT 'tunai',
    id_kuah INT UNSIGNED NULL,
    level TINYINT UNSIGNED NOT NULL DEFAULT 0,
    harga_subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
    harga_kuah DECIMAL(10,2) NOT NULL DEFAULT 0,
    surcharge_level DECIMAL(10,2) NOT NULL DEFAULT 0,
    tot_harga DECIMAL(10,2) NOT NULL DEFAULT 0,
    status_pembayaran ENUM('pending','lunas','batal') NOT NULL DEFAULT 'pending',
    status_pesanan ENUM('baru','disetujui_kasir','disajikan','batal') NOT NULL DEFAULT 'baru',
    catatan VARCHAR(255) NULL,
    dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_pesanan_kode (kode),
    INDEX idx_pesanan_waktu (dibuat_pada),
    INDEX idx_pesanan_status (status_pesanan),
    INDEX idx_pesanan_idkuah (id_kuah),
    INDEX idx_pesanan_pelanggan (id_pelanggan),
    INDEX idx_pesanan_kasir (id_kasir),
    INDEX idx_pesanan_dapur (id_dapur),
    CONSTRAINT fk_pesanan_pelanggan FOREIGN KEY (id_pelanggan)
        REFERENCES pelanggan(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_pesanan_kasir FOREIGN KEY (id_kasir)
        REFERENCES kasir(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_pesanan_dapur FOREIGN KEY (id_dapur)
        REFERENCES dapur(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_pesanan_kuah FOREIGN KEY (id_kuah)
        REFERENCES kuah(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_pesanan_level FOREIGN KEY (level)
        REFERENCES level_pedas(level) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE pesanan_detail (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_pesanan INT UNSIGNED NOT NULL,
    id_menu_item INT UNSIGNED NULL,
    nama_barang VARCHAR(100) NOT NULL,
    harga_satuan DECIMAL(10,2) NOT NULL DEFAULT 0,
    qty INT UNSIGNED NOT NULL DEFAULT 1,
    subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
    INDEX idx_detail_pesanan (id_pesanan),
    INDEX idx_detail_menu (id_menu_item),
    CONSTRAINT fk_detail_pesanan FOREIGN KEY (id_pesanan)
        REFERENCES pesanan(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_detail_menu FOREIGN KEY (id_menu_item)
        REFERENCES menu_item(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE pesanan_log (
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