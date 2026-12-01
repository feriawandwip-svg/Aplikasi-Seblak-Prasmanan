USE seblak_db;

-- Tambah tabel akun admin & pemilik (role baru) beserta akun demo.
-- Aman dijalankan berkali-kali (tidak menggandakan data).

CREATE TABLE IF NOT EXISTS pengguna (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(80) NOT NULL,
    username VARCHAR(50) NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin','pemilik') NOT NULL DEFAULT 'admin',
    UNIQUE KEY uq_pengguna_username (username)
) ENGINE=InnoDB;

INSERT INTO pengguna (nama, username, password, role)
SELECT 'Admin Utama', 'admin', '$2y$10$8TlrL4NkY2hTp43/FLPT7.vUIu2PGHS2.0NIdS.EJzc21emZefU.q', 'admin'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pengguna WHERE username = 'admin');

INSERT INTO pengguna (nama, username, password, role)
SELECT 'Pemilik Seblak', 'pemilik', '$2y$10$zRILbRLmatisQYTRUWRpQuz1GpiigoYGEm1hte/N9cLtG3jcfdMt2', 'pemilik'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pengguna WHERE username = 'pemilik');
