USE seblak_db;

INSERT INTO kategori (id, nama, urutan) VALUES
(1, 'Karbo', 1),
(2, 'Protein & Topping', 2),
(3, 'Sayur & Pelengkap', 3),
(4, 'Minuman', 4);

INSERT INTO menu_item (id_kategori, nama, harga_satuan) VALUES
(1, 'Kerupuk Mawar', 2000),
(1, 'Kerupuk Mie', 2000),
(1, 'Makaroni', 3000),
(1, 'Kwetiau', 5000),
(1, 'Mi Instan', 4000),
(2, 'Sosis', 4000),
(2, 'Bakso', 4000),
(2, 'Ceker', 5000),
(2, 'Tulang Ayam', 6000),
(2, 'Siomay', 3000),
(2, 'Dumpling Keju', 4000),
(3, 'Sawi', 2000),
(3, 'Kol', 2000),
(3, 'Jamur Enoki', 4000),
(3, 'Tahu', 3000);

INSERT INTO menu_item (id_kategori, nama, harga_satuan) VALUES
(4, 'Es Teh Manis', 4000),
(4, 'Es Teh Tawar', 3500),
(4, 'Es Jeruk Manis', 5000),
(4, 'Es Jeruk Original', 5000),
(4, 'Air Es', 2000),
(4, 'Air Mineral Dingin', 5000),
(4, 'Air Mineral Biasa', 4000);

INSERT INTO kuah (nama, harga) VALUES
('Original', 0),
('Tom Yam', 3000),
('Seblak Ceker', 5000);

INSERT INTO level_pedas (level, nama_level, surcharge) VALUES
(0, 'Tidak Pedas', 0),
(1, 'Sedikit Pedas', 0),
(2, 'Sedang', 0),
(3, 'Pedes', 0),
(4, 'Sangat Pedas', 0),
(5, 'Maut', 0);

INSERT INTO meja (nomor_meja) VALUES
(1), (2), (3), (4), (5), (6), (7), (8), (9), (10);

INSERT INTO kasir (nama_kasir, username, password) VALUES
('Kasir Utama', 'kasir', '$2y$10$RdhJdfqCl96EsnOMc0Oxee0WYUdTONla/kmVdyfgReCPj7F8msIrO');

INSERT INTO dapur (nama_koki, username, password) VALUES
('Koki Seblak', 'dapur', '$2y$10$97s548m3GCtYsXWgoq5jk.0/7.b//N.bb4QoWfPnLY5aWK41b1TlS');

INSERT INTO pengguna (nama, username, password, role) VALUES
('Admin Utama', 'admin', '$2y$10$8TlrL4NkY2hTp43/FLPT7.vUIu2PGHS2.0NIdS.EJzc21emZefU.q', 'admin'),
('Pemilik Seblak', 'pemilik', '$2y$10$zRILbRLmatisQYTRUWRpQuz1GpiigoYGEm1hte/N9cLtG3jcfdMt2', 'pemilik');