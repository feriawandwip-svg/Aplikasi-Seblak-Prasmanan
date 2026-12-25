<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class SeblakSeeder extends Seeder
{
    /**
     * Kategori master (stabil by kode) sesuai pengelompokan bahan utama.
     *
     * @var array<int, array{kode: string, nama: string, urutan: int}>
     */
    private array $kategori = [
        ['kode' => 'SYR', 'nama' => 'Sayuran', 'urutan' => 1],
        ['kode' => 'KRP', 'nama' => 'Tepung, Aci, Kerupuk & Mie', 'urutan' => 2],
        ['kode' => 'JMR', 'nama' => 'Jamur & Tahu', 'urutan' => 3],
        ['kode' => 'PRT', 'nama' => 'Daging, Unggas & Tetelan', 'urutan' => 4],
        ['kode' => 'FRZ', 'nama' => 'Olahan Bakso, Sosis, Frozen/Surimi & Keju', 'urutan' => 5],
        ['kode' => 'TLR', 'nama' => 'Telur', 'urutan' => 6],
        ['kode' => 'MNM', 'nama' => 'Minuman & Pelengkap Kemasan', 'urutan' => 7],
    ];

    /**
     * Nama kategori lama yang dipetakan ke kode kategori agar ID tetap stabil.
     *
     * @var array<string, string>
     */
    private array $kategoriLama = [
        'SYR' => 'Sayuran & Jamur',
        'KRP' => 'Kerupuk & Makaroni Kering',
        'JMR' => 'Olahan Aci & Tepung', // repurpose id kategori ACI lama
        'PRT' => 'Protein Segar & Potongan Hewani',
        'FRZ' => 'Frozen Food & Olahan Ikan/Ayam/Sapi',
        'MNM' => 'Minuman & Pelengkap Kemasan',
    ];

    /**
     * Alias nama menu lama -> nama baru agar ID/riwayat pesanan tetap terjaga.
     *
     * @var array<string, string>
     */
    private array $menuLama = [
        'Sawi Hijau / Pakcoy' => 'Sawi Pakcoy',
        'Mie Kering / Mie Telur' => 'Mie',
        'Makaroni Pipa / Spiral' => 'Makaroni',
        'Siomay Mini' => 'Siomay Kering',
        'Cilok Kecil / Cireng Mini' => 'Cilok (5)',
        'Cuanki Lidah' => 'Cuanki (3)',
        'Cuanki Tahu' => 'Cirawang (2)',
        'Batagor Mini' => 'Pangsit Basah (1)',
        'Telur Ayam' => 'Telur Ceplok (1)',
        'Jamur Enoki' => 'Jamur Enoki',
        'Jamur Tiram' => 'Jamur Tiram',
        'Sayap / Tulang Ayam' => 'Tulang (2)',
        'Ceker Ayam' => 'Ceker (2)',
        'Tetelan Sapi / Ayam' => 'Bakso Besar Tetelan',
        'Bakso Sapi / Ayam' => 'Bakso (3)',
        'Sosis Ayam / Sapi' => 'Sosis (3)',
        'Fish Roll / Fish Cake' => 'Fish Roll (2)',
        'Chikuwa' => 'Chikuwa (3)',
        'Dumpling Keju / Ayam' => 'Dumpling Cheese (2)',
        'Kerupuk Bawang' => 'Kerupuk Bawang',
        'Kerupuk Mawar' => 'Kerupuk Mawar',
        'Kerupuk Mie' => 'Kerupuk Mie',
        'Kerupuk Jengkol / Kemplang' => 'Kerupuk Jengkol / Kemplang',
        'Kerupuk Udang / Warna-warni' => 'Kerupuk Udang / Warna-warni',
        'Es Jeruk Manis' => 'Es Jeruk',
        'Air Mineral Biasa' => 'Air Mineral',
    ];

    /**
     * Foto bawaan untuk tiap kuah.
     *
     * @var array<string, string>
     */
    private array $fotoKuah = [
        'Original' => '/images/kuah/original.jpg',
        'Tom Yam' => '/images/kuah/tom-yam.jpg',
        'Seblak Ceker' => '/images/kuah/seblak-ceker.jpg',
        'Mala' => '/images/kuah/mala.jpg',
    ];

    public function run(): void
    {
        $kategoriId = $this->seedKategori();

        // Item brosur (sumber utama) + item existing yang dipertahankan agar tidak duplikat/hilang.
        $items = [
            // 1. Sayuran
            ['SYR', 'Sawi Pakcoy', 2000, 'porsi'],
            ['SYR', 'Sawi Caisim', 2000, 'porsi'],
            ['SYR', 'Tauge', 1000, 'porsi'],
            ['SYR', 'Kol / Kubis', 1500, 'porsi'],
            ['SYR', 'Daun Bawang & Seledri', 1000, 'porsi'],

            // 2. Tepung, Aci, Kerupuk & Mie
            ['KRP', 'Mie', 3000, 'keping'],
            ['KRP', 'Kwetiauw', 3000, 'porsi'],
            ['KRP', 'Pilus', 3000, 'porsi'],
            ['KRP', 'Siomay Kering', 3000, 'porsi'],
            ['KRP', 'Cilok (5)', 3000, 'porsi'],
            ['KRP', 'Cireng (2)', 3000, 'porsi'],
            ['KRP', 'Cuanki (3)', 4000, 'porsi'],
            ['KRP', 'Cirawang (2)', 4000, 'porsi'],
            ['KRP', 'Pangsit Basah (1)', 4000, 'porsi'],
            // Existing kerupuk/makaroni dipertahankan (disesuaikan ke kategori ini)
            ['KRP', 'Kerupuk Bawang', 2000, 'porsi kecil'],
            ['KRP', 'Kerupuk Mawar', 2000, 'porsi kecil'],
            ['KRP', 'Kerupuk Mie', 2000, 'porsi kecil'],
            ['KRP', 'Kerupuk Jengkol / Kemplang', 2000, 'porsi kecil'],
            ['KRP', 'Kerupuk Udang / Warna-warni', 2000, 'porsi kecil'],
            ['KRP', 'Makaroni', 3000, 'porsi kecil'],

            // 3. Jamur & Tahu
            ['JMR', 'Tahu (7)', 3000, 'porsi'],
            ['JMR', 'Jamur Tiram', 3000, 'porsi'],
            ['JMR', 'Dimsum (1)', 3000, 'pcs'],
            ['JMR', 'Jamur Enoki', 4000, 'porsi'],

            // 4. Daging, Unggas & Tetelan
            ['PRT', 'Tulang (2)', 4000, 'porsi'],
            ['PRT', 'Ceker (2)', 5000, 'porsi'],
            ['PRT', 'Bakso Besar Tetelan', 6000, 'pcs'],
            ['PRT', 'Bakso Besar Mercon', 6000, 'pcs'],
            ['PRT', 'Telur Puyuh Rebus', 3000, 'tusuk'],

            // 5. Olahan Bakso, Sosis, Frozen/Surimi & Keju
            ['FRZ', 'Bakso (3)', 5000, 'porsi'],
            ['FRZ', 'Sosis (3)', 5000, 'porsi'],
            ['FRZ', 'Chikuwa (3)', 5000, 'porsi'],
            ['FRZ', 'Otak-otak (3)', 5000, 'porsi'],
            ['FRZ', 'Dumpling Cheese (2)', 5000, 'porsi'],
            ['FRZ', 'Dumpling Chicken (2)', 5000, 'porsi'],
            ['FRZ', 'Fish Roll (2)', 5000, 'porsi'],
            ['FRZ', 'Bakso Besar Keju', 6000, 'pcs'],
            // Existing item dipertahankan (disesuaikan kategori/harga bila perlu)
            ['FRZ', 'Crab Stick', 2500, 'biji'],
            ['FRZ', 'Bakso Ikan', 2000, 'biji'],

            // 6. Telur
            ['TLR', 'Telur Ceplok (1)', 4000, 'pcs'],

            // Minuman & pelengkap (tetap)
            ['MNM', 'Es Teh Manis', 3000, 'gelas'],
            ['MNM', 'Es Teh Tawar', 2000, 'gelas'],
            ['MNM', 'Es Jeruk', 4000, 'gelas'],
            ['MNM', 'Lemon Tea', 4000, 'gelas'],
            ['MNM', 'Air Mineral', 3000, 'botol'],
            ['MNM', 'Kemasan Bowl / Takeaway', 1000, 'pcs'],
        ];

        $this->renameMenuLama();

        foreach ($items as [$kode, $nama, $harga, $satuan]) {
            $existing = DB::table('menu_item')->where('nama', $nama)->first();

            // Kolom `foto` sengaja tidak diisi agar foto manual tidak tertimpa.
            $payload = [
                'id_kategori' => $kategoriId[$kode],
                'nama' => $nama,
                'harga_satuan' => $harga,
                'satuan' => $satuan,
                'aktif' => 1,
            ];

            if ($existing) {
                DB::table('menu_item')->where('id', $existing->id)->update($payload);
            } else {
                DB::table('menu_item')->insert($payload);
            }
        }

        // Catatan: sengaja TIDAK menghapus menu/kategori lain yang sudah ada
        // agar tidak merusak data/riwayat dan menghindari duplikasi destruktif.

        $this->seedKuahDanLainnya();
    }

    /**
     * @return array<string, int>
     */
    private function seedKategori(): array
    {
        $ids = [];

        foreach ($this->kategori as $kategori) {
            $existing = DB::table('kategori')->where('kode', $kategori['kode'])->first();

            // Kompatibilitas: kode ACI lama direpurpose menjadi JMR.
            if (! $existing && $kategori['kode'] === 'JMR') {
                $existing = DB::table('kategori')->where('kode', 'ACI')->first();
            }

            if (! $existing && isset($this->kategoriLama[$kategori['kode']])) {
                $existing = DB::table('kategori')->where('nama', $this->kategoriLama[$kategori['kode']])->first();
            }

            if (! $existing) {
                $existing = DB::table('kategori')->where('nama', $kategori['nama'])->first();
            }

            $payload = [
                'kode' => $kategori['kode'],
                'nama' => $kategori['nama'],
                'urutan' => $kategori['urutan'],
            ];

            if ($existing) {
                DB::table('kategori')->where('id', $existing->id)->update($payload);
                $ids[$kategori['kode']] = (int) $existing->id;
            } else {
                $ids[$kategori['kode']] = (int) DB::table('kategori')->insertGetId($payload);
            }
        }

        return $ids;
    }

    private function renameMenuLama(): void
    {
        foreach ($this->menuLama as $lama => $baru) {
            if ($lama === $baru) {
                continue;
            }
            if (DB::table('menu_item')->where('nama', $baru)->exists()) {
                continue;
            }

            DB::table('menu_item')->where('nama', $lama)->update(['nama' => $baru]);
        }
    }

    private function seedKuahDanLainnya(): void
    {
        if (DB::table('kuah')->count() === 0) {
            DB::table('kuah')->insert([
                ['nama' => 'Original', 'harga' => 0, 'aktif' => 1],
                ['nama' => 'Tom Yam', 'harga' => 3000, 'aktif' => 1],
                ['nama' => 'Seblak Ceker', 'harga' => 5000, 'aktif' => 1],
                ['nama' => 'Mala', 'harga' => 6000, 'aktif' => 1],
            ]);
        } elseif (! DB::table('kuah')->where('nama', 'Mala')->exists()) {
            DB::table('kuah')->insert(['nama' => 'Mala', 'harga' => 6000, 'aktif' => 1]);
        }

        foreach ($this->fotoKuah as $nama => $foto) {
            DB::table('kuah')->where('nama', $nama)->whereNull('foto')->update(['foto' => $foto]);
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

        if (DB::table('pengguna')->count() === 0) {
            DB::table('pengguna')->insert([
                ['nama' => 'Admin Utama', 'username' => 'admin', 'password' => '$2y$10$8TlrL4NkY2hTp43/FLPT7.vUIu2PGHS2.0NIdS.EJzc21emZefU.q', 'role' => 'admin'],
            ]);
        } else {
            DB::table('pengguna')->where('role', 'pemilik')->update(['role' => 'admin']);
        }

        if (Schema::hasTable('bagian') && DB::table('bagian')->count() === 0) {
            $sekarang = now();
            foreach (['Kasir', 'Dapur', 'Pelayanan'] as $namaBagian) {
                DB::table('bagian')->insert([
                    'nama' => $namaBagian,
                    'aktif' => 1,
                    'dibuat_pada' => $sekarang,
                    'diperbarui_pada' => $sekarang,
                ]);
            }
        }
    }
}
