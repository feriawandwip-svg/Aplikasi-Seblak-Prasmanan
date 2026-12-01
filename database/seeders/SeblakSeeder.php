<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class SeblakSeeder extends Seeder
{
    public function run(): void
    {
        if (DB::table('kategori')->count() === 0) {
            DB::table('kategori')->insert([
                ['id' => 1, 'nama' => 'Karbo', 'urutan' => 1],
                ['id' => 2, 'nama' => 'Protein & Topping', 'urutan' => 2],
                ['id' => 3, 'nama' => 'Sayur & Pelengkap', 'urutan' => 3],
                ['id' => 4, 'nama' => 'Minuman', 'urutan' => 4],
            ]);
        }

        if (DB::table('menu_item')->count() === 0) {
            DB::table('menu_item')->insert([
                ['id_kategori' => 1, 'nama' => 'Kerupuk Mawar', 'harga_satuan' => 2000, 'aktif' => 1],
                ['id_kategori' => 1, 'nama' => 'Kerupuk Mie', 'harga_satuan' => 2000, 'aktif' => 1],
                ['id_kategori' => 1, 'nama' => 'Makaroni', 'harga_satuan' => 3000, 'aktif' => 1],
                ['id_kategori' => 1, 'nama' => 'Kwetiau', 'harga_satuan' => 5000, 'aktif' => 1],
                ['id_kategori' => 1, 'nama' => 'Mi Instan', 'harga_satuan' => 4000, 'aktif' => 1],
                ['id_kategori' => 2, 'nama' => 'Sosis', 'harga_satuan' => 4000, 'aktif' => 1],
                ['id_kategori' => 2, 'nama' => 'Bakso', 'harga_satuan' => 4000, 'aktif' => 1],
                ['id_kategori' => 2, 'nama' => 'Ceker', 'harga_satuan' => 5000, 'aktif' => 1],
                ['id_kategori' => 2, 'nama' => 'Tulang Ayam', 'harga_satuan' => 6000, 'aktif' => 1],
                ['id_kategori' => 2, 'nama' => 'Siomay', 'harga_satuan' => 3000, 'aktif' => 1],
                ['id_kategori' => 2, 'nama' => 'Dumpling Keju', 'harga_satuan' => 4000, 'aktif' => 1],
                ['id_kategori' => 3, 'nama' => 'Sawi', 'harga_satuan' => 2000, 'aktif' => 1],
                ['id_kategori' => 3, 'nama' => 'Kol', 'harga_satuan' => 2000, 'aktif' => 1],
                ['id_kategori' => 3, 'nama' => 'Jamur Enoki', 'harga_satuan' => 4000, 'aktif' => 1],
                ['id_kategori' => 3, 'nama' => 'Tahu', 'harga_satuan' => 3000, 'aktif' => 1],
                ['id_kategori' => 4, 'nama' => 'Es Teh Manis', 'harga_satuan' => 4000, 'aktif' => 1],
                ['id_kategori' => 4, 'nama' => 'Es Teh Tawar', 'harga_satuan' => 3500, 'aktif' => 1],
                ['id_kategori' => 4, 'nama' => 'Es Jeruk Manis', 'harga_satuan' => 5000, 'aktif' => 1],
                ['id_kategori' => 4, 'nama' => 'Es Jeruk Original', 'harga_satuan' => 5000, 'aktif' => 1],
                ['id_kategori' => 4, 'nama' => 'Air Es', 'harga_satuan' => 2000, 'aktif' => 1],
                ['id_kategori' => 4, 'nama' => 'Air Mineral Dingin', 'harga_satuan' => 5000, 'aktif' => 1],
                ['id_kategori' => 4, 'nama' => 'Air Mineral Biasa', 'harga_satuan' => 4000, 'aktif' => 1],
            ]);
        }

        if (DB::table('kuah')->count() === 0) {
            DB::table('kuah')->insert([
                ['nama' => 'Original', 'harga' => 0, 'aktif' => 1],
                ['nama' => 'Tom Yam', 'harga' => 3000, 'aktif' => 1],
                ['nama' => 'Seblak Ceker', 'harga' => 5000, 'aktif' => 1],
            ]);
        }

        if (DB::table('level_pedas')->count() === 0) {
            DB::table('level_pedas')->insert([
                ['level' => 0, 'nama_level' => 'Tidak Pedas', 'surcharge' => 0],
                ['level' => 1, 'nama_level' => 'Sedikit Pedas', 'surcharge' => 0],
                ['level' => 2, 'nama_level' => 'Sedang', 'surcharge' => 0],
                ['level' => 3, 'nama_level' => 'Pedas', 'surcharge' => 0],
                ['level' => 4, 'nama_level' => 'Sangat Pedas', 'surcharge' => 0],
                ['level' => 5, 'nama_level' => 'Maut', 'surcharge' => 0],
            ]);
        }

        if (DB::table('meja')->count() === 0) {
            $rows = [];
            for ($i = 1; $i <= 10; $i++) {
                $rows[] = ['nomor_meja' => $i, 'aktif' => 1];
            }
            DB::table('meja')->insert($rows);
        }

        if (DB::table('kasir')->count() === 0) {
            DB::table('kasir')->insert([
                'nama_kasir' => 'Kasir Utama', 'username' => 'kasir',
                'password' => '$2y$10$RdhJdfqCl96EsnOMc0Oxee0WYUdTONla/kmVdyfgReCPj7F8msIrO',
            ]);
        }

        if (DB::table('dapur')->count() === 0) {
            DB::table('dapur')->insert([
                'nama_koki' => 'Koki Seblak', 'username' => 'dapur',
                'password' => '$2y$10$97s548m3GCtYsXWgoq5jk.0/7.b//N.bb4QoWfPnLY5aWK41b1TlS',
            ]);
        }

        if (DB::table('pengguna')->count() === 0) {
            DB::table('pengguna')->insert([
                ['nama' => 'Admin Utama', 'username' => 'admin', 'password' => '$2y$10$8TlrL4NkY2hTp43/FLPT7.vUIu2PGHS2.0NIdS.EJzc21emZefU.q', 'role' => 'admin'],
                ['nama' => 'Pemilik Seblak', 'username' => 'pemilik', 'password' => '$2y$10$zRILbRLmatisQYTRUWRpQuz1GpiigoYGEm1hte/N9cLtG3jcfdMt2', 'role' => 'pemilik'],
            ]);
        }
    }
}
