USE seblak_db;

-- Penyederhanaan alur status pesanan:
--   sebelum: baru -> disetujui_kasir -> dimasak -> selesai_dimasak -> disajikan
--   sesudah: baru -> disetujui_kasir -> disajikan
-- Pesanan yang masih di tahap antara dikembalikan ke antrean dapur
-- agar cukup diselesaikan dengan satu klik "Selesai".

UPDATE pesanan
   SET status_pesanan = 'disetujui_kasir'
 WHERE status_pesanan IN ('dimasak', 'selesai_dimasak');

INSERT INTO pesanan_log (id_pesanan, status_pembayaran, status_pesanan, keterangan)
SELECT p.id, p.status_pembayaran, p.status_pesanan, 'Dikembalikan ke antrean (penyederhanaan status)'
  FROM pesanan p
 WHERE p.status_pesanan = 'disetujui_kasir'
   AND NOT EXISTS (
       SELECT 1 FROM pesanan_log l WHERE l.id_pesanan = p.id
   );

ALTER TABLE pesanan
    MODIFY status_pesanan ENUM('baru','disetujui_kasir','disajikan','batal') NOT NULL DEFAULT 'baru';
