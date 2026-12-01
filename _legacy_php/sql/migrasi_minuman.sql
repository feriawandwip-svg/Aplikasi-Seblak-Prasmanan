USE seblak_db;

-- Tambah kategori "Minuman" beserta daftar minuman & harganya.
-- Aman dijalankan berkali-kali (tidak menggandakan data).

INSERT INTO kategori (nama, urutan)
SELECT 'Minuman', 4 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM kategori WHERE nama = 'Minuman');

INSERT INTO menu_item (id_kategori, nama, harga_satuan)
SELECT k.id, d.nama, d.harga FROM (
    SELECT 'Es Teh Manis' AS nama, 4000 AS harga UNION ALL
    SELECT 'Es Teh Tawar', 3500 UNION ALL
    SELECT 'Es Jeruk Manis', 5000 UNION ALL
    SELECT 'Es Jeruk Original', 5000 UNION ALL
    SELECT 'Air Es', 2000 UNION ALL
    SELECT 'Air Mineral Dingin', 5000 UNION ALL
    SELECT 'Air Mineral Biasa', 4000
) d
JOIN kategori k ON k.nama = 'Minuman'
WHERE NOT EXISTS (SELECT 1 FROM menu_item m WHERE m.nama = d.nama);
