<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class SeblakSeeder extends Seeder
{
    /**
     * Master kategori standar UMKM seblak prasmanan.
     *
     * @var array<int, array{kode: string, nama: string, urutan: int}>
     */
    private array $kategori = [
        ['kode' => 'KRP', 'nama' => 'Kerupuk & Makaroni Kering', 'urutan' => 1],
        ['kode' => 'ACI', 'nama' => 'Olahan Aci & Tepung', 'urutan' => 2],
        ['kode' => 'FRZ', 'nama' => 'Frozen Food & Olahan Ikan/Ayam/Sapi', 'urutan' => 3],
        ['kode' => 'PRT', 'nama' => 'Protein Segar & Potongan Hewani', 'urutan' => 4],
        ['kode' => 'SYR', 'nama' => 'Sayuran & Jamur', 'urutan' => 5],
        ['kode' => 'MNM', 'nama' => 'Minuman & Pelengkap Kemasan', 'urutan' => 6],
    ];

    /**
     * Nama kategori lama yang dipetakan ke kode kategori baru agar ID tetap stabil.
     *
     * @var array<string, string>
     */
    private array $kategoriLama = [
        'KRP' => 'Karbo',
        'FRZ' => 'Protein & Topping',
        'SYR' => 'Sayur & Pelengkap',
        'MNM' => 'Minuman',
    ];

    /**
     * Nama menu lama yang diganti ke nama baru agar ID dan riwayat pesanan tetap terjaga.
     *
     * @var array<string, string>
     */
    private array $menuLama = [
        'Makaroni' => 'Makaroni Pipa / Spiral',
        'Mi Instan' => 'Mie Kering / Mie Telur',
        'Sosis' => 'Sosis Ayam / Sapi',
        'Bakso' => 'Bakso Sapi / Ayam',
        'Ceker' => 'Ceker Ayam',
        'Tulang Ayam' => 'Sayap / Tulang Ayam',
        'Siomay' => 'Siomay Mini',
        'Dumpling Keju' => 'Dumpling Keju / Ayam',
        'Sawi' => 'Sawi Hijau / Pakcoy',
        'Kol' => 'Kol / Kubis',
        'Es Jeruk Manis' => 'Es Jeruk',
        'Air Mineral Biasa' => 'Air Mineral',
    ];

    /**
     * Foto bawaan untuk tiap menu (relatif terhadap folder public).
     *
     * @var array<string, string>
     */
    private array $fotoMenu = [
        'Kerupuk Bawang' => '/images/menu/kerupuk-mawar.jpg',
        'Kerupuk Mawar' => '/images/menu/kerupuk-mawar.jpg',
        'Kerupuk Mie' => '/images/menu/kerupuk-mie.jpg',
        'Kerupuk Jengkol / Kemplang' => '/images/menu/kerupuk-mie.jpg',
        'Kerupuk Udang / Warna-warni' => '/images/menu/kerupuk-mawar.jpg',
        'Makaroni Pipa / Spiral' => '/images/menu/makaroni.jpg',
        'Mie Kering / Mie Telur' => '/images/menu/mi-instan.jpg',
        'Cuanki Lidah' => '/images/menu/siomay.jpg',
        'Cuanki Tahu' => '/images/menu/tahu.jpg',
        'Siomay Mini' => '/images/menu/siomay.jpg',
        'Batagor Mini' => '/images/menu/siomay.jpg',
        'Cilok Kecil / Cireng Mini' => '/images/menu/siomay.jpg',
        'Chikuwa' => '/images/menu/chikuwa.jpg',
        'Fish Roll / Fish Cake' => '/images/menu/fish-roll.jpg',
        'Crab Stick' => '/images/menu/crab-stick.jpg',
        'Bakso Ikan' => '/images/menu/bakso.jpg',
        'Bakso Sapi / Ayam' => '/images/menu/bakso.jpg',
        'Sosis Ayam / Sapi' => '/images/menu/sosis.jpg',
        'Dumpling Keju / Ayam' => '/images/menu/dumpling-keju.jpg',
        'Telur Ayam' => '/images/menu/telur-ayam.jpg',
        'Telur Puyuh Rebus' => '/images/menu/telur-puyuh.jpg',
        'Ceker Ayam' => '/images/menu/ceker.jpg',
        'Sayap / Tulang Ayam' => '/images/menu/tulang-ayam.jpg',
        'Sawi Hijau / Pakcoy' => '/images/menu/sawi.jpg',
        'Kol / Kubis' => '/images/menu/kol.jpg',
        'Tauge' => '/images/menu/tauge.jpg',
        'Jamur Enoki' => '/images/menu/jamur-enoki.jpg',
        'Jamur Tiram' => '/images/menu/jamur-tiram.jpg',
        'Es Teh Manis' => '/images/menu/es-teh-manis.jpg',
        'Es Teh Tawar' => '/images/menu/es-teh-tawar.jpg',
        'Es Jeruk' => '/images/menu/es-jeruk-manis.jpg',
        'Lemon Tea' => '/images/menu/es-teh-manis.jpg',
        'Air Mineral' => '/images/menu/air-mineral-biasa.jpg',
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

        $items = [
            ['KRP', 'Kerupuk Bawang', 2000, 'porsi kecil'],
            ['KRP', 'Kerupuk Mawar', 2000, 'porsi kecil'],
            ['KRP', 'Kerupuk Mie', 2000, 'porsi kecil'],
            ['KRP', 'Kerupuk Jengkol / Kemplang', 2000, 'porsi kecil'],
            ['KRP', 'Kerupuk Udang / Warna-warni', 2000, 'porsi kecil'],
            ['KRP', 'Makaroni Pipa / Spiral', 3000, 'porsi kecil'],
            ['KRP', 'Mie Kering / Mie Telur', 3000, 'keping'],
            ['ACI', 'Cuanki Lidah', 1500, 'biji'],
            ['ACI', 'Cuanki Tahu', 1500, 'biji'],
            ['ACI', 'Siomay Mini', 1500, 'porsi kecil'],
            ['ACI', 'Batagor Mini', 1500, 'porsi kecil'],
            ['ACI', 'Cilok Kecil / Cireng Mini', 2000, 'porsi kecil'],
            ['FRZ', 'Chikuwa', 2000, 'biji'],
            ['FRZ', 'Fish Roll / Fish Cake', 2500, 'biji'],
            ['FRZ', 'Crab Stick', 2500, 'biji'],
            ['FRZ', 'Bakso Ikan', 2000, 'biji'],
            ['FRZ', 'Bakso Sapi / Ayam', 2500, 'biji'],
            ['FRZ', 'Sosis Ayam / Sapi', 2500, 'potong'],
            ['FRZ', 'Dumpling Keju / Ayam', 3500, 'biji'],
            ['PRT', 'Telur Ayam', 3500, 'butir'],
            ['PRT', 'Telur Puyuh Rebus', 3000, 'tusuk'],
            ['PRT', 'Ceker Ayam', 3500, 'potong'],
            ['PRT', 'Sayap / Tulang Ayam', 4500, 'potong'],
            ['PRT', 'Tetelan Sapi / Ayam', 5000, 'porsi kecil'],
            ['SYR', 'Sawi Hijau / Pakcoy', 1500, 'porsi'],
            ['SYR', 'Kol / Kubis', 1500, 'porsi'],
            ['SYR', 'Tauge', 1000, 'porsi'],
            ['SYR', 'Daun Bawang & Seledri', 1000, 'porsi'],
            ['SYR', 'Jamur Enoki', 3000, 'porsi'],
            ['SYR', 'Jamur Tiram', 2500, 'porsi'],
            ['MNM', 'Es Teh Manis', 3000, 'gelas'],
            ['MNM', 'Es Teh Tawar', 2000, 'gelas'],
            ['MNM', 'Es Jeruk', 4000, 'gelas'],
            ['MNM', 'Lemon Tea', 4000, 'gelas'],
            ['MNM', 'Air Mineral', 3000, 'botol'],
            ['MNM', 'Kemasan Bowl / Takeaway', 1000, 'pcs'],
        ];

        $this->renameMenuLama();

        $namaBaru = [];
        foreach ($items as [$kode, $nama, $harga, $satuan]) {
            $namaBaru[] = $nama;
            $existing = DB::table('menu_item')->where('nama', $nama)->first();
            $foto = $existing && $existing->foto ? $existing->foto : ($this->fotoMenu[$nama] ?? null);

            $payload = [
                'id_kategori' => $kategoriId[$kode],
                'nama' => $nama,
                'harga_satuan' => $harga,
                'satuan' => $satuan,
                'foto' => $foto,
                'aktif' => 1,
            ];

            if ($existing) {
                DB::table('menu_item')->where('id', $existing->id)->update($payload);
            } else {
                DB::table('menu_item')->insert($payload);
            }
        }

        // Menu lama yang tidak lagi ada di master dihapus; detail pesanan tetap aman
        // karena foreign key id_menu_item memakai nullOnDelete dan menyimpan nama & harga.
        DB::table('menu_item')->whereNotIn('nama', $namaBaru)->delete();

        // Hapus kategori lama yang sudah tidak memiliki menu.
        $kodeBaru = array_column($this->kategori, 'kode');
        DB::table('kategori')
            ->where(fn ($query) => $query->whereNull('kode')->orWhereNotIn('kode', $kodeBaru))
            ->whereNotExists(fn ($query) => $query->from('menu_item')->whereColumn('menu_item.id_kategori', 'kategori.id'))
            ->delete();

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

    /**
     * @return array<string, int>
     */
    private function seedKategori(): array
    {
        $ids = [];

        foreach ($this->kategori as $kategori) {
            $existing = DB::table('kategori')->where('kode', $kategori['kode'])->first();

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
            if (DB::table('menu_item')->where('nama', $baru)->exists()) {
                continue;
            }

            DB::table('menu_item')->where('nama', $lama)->update(['nama' => $baru]);
        }
    }
}
