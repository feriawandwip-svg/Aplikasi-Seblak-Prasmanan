<?php

namespace Tests\Feature;

use App\Models\MenuItem;
use App\Models\Pelanggan;
use App\Models\Pesanan;
use App\Models\PesananDetail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MasterMenuTest extends TestCase
{
    use RefreshDatabase;

    /**
     * 6 kategori & 28 item "Tambahan Topping" sesuai brosur.
     *
     * @var array<string, array<int, array{0: string, 1: int, 2: string}>>
     */
    private array $master = [
        'Sayuran' => [
            ['Sawi Pakcoy', 2000, 'porsi'],
            ['Sawi Caisim', 2000, 'porsi'],
        ],
        'Tepung, Aci, Kerupuk & Mie' => [
            ['Mie', 3000, 'keping'],
            ['Pilus', 3000, 'porsi'],
            ['Siomay Kering', 3000, 'porsi'],
            ['Cilok (5)', 3000, 'porsi'],
            ['Cireng (2)', 3000, 'porsi'],
            ['Kwetiauw', 3000, 'porsi'],
            ['Cuanki (3)', 4000, 'porsi'],
            ['Cirawang (2)', 4000, 'porsi'],
            ['Pangsit Basah (1)', 4000, 'porsi'],
        ],
        'Jamur & Tahu' => [
            ['Tahu (7)', 3000, 'porsi'],
            ['Jamur Tiram', 3000, 'porsi'],
            ['Jamur Enoki', 4000, 'porsi'],
        ],
        'Daging, Unggas & Tetelan' => [
            ['Tulang (2)', 4000, 'porsi'],
            ['Ceker (2)', 5000, 'porsi'],
        ],
        'Olahan Bakso, Sosis, Frozen & Keju' => [
            ['Dimsum (1)', 3000, 'pcs'],
            ['Bakso (3)', 5000, 'porsi'],
            ['Sosis (3)', 5000, 'porsi'],
            ['Chikuwa (3)', 5000, 'porsi'],
            ['Otak-otak (3)', 5000, 'porsi'],
            ['Dumpling Cheese (2)', 5000, 'porsi'],
            ['Dumpling Chicken (2)', 5000, 'porsi'],
            ['Fish Roll (2)', 5000, 'porsi'],
            ['Bakso Besar Tetelan', 6000, 'pcs'],
            ['Bakso Besar Mercon', 6000, 'pcs'],
            ['Bakso Besar Keju', 6000, 'pcs'],
        ],
        'Telur' => [
            ['Telur Ceplok (1)', 4000, 'pcs'],
        ],
    ];

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_master_terdiri_dari_6_kategori_dan_28_topping_dengan_stok_siap_jual(): void
    {
        $kategoriAktif = DB::table('kategori')->where('aktif', 1)->orderBy('urutan')->get();
        $this->assertSame(array_keys($this->master), $kategoriAktif->pluck('nama')->all());

        $aktif = DB::table('menu_item')->where('aktif', 1)->get();
        $this->assertCount(28, $aktif);
        $this->assertSame(28, array_sum(array_map('count', $this->master)));

        $kategoriById = $kategoriAktif->pluck('nama', 'id');
        foreach ($kategoriAktif as $k) {
            $items = $aktif->where('id_kategori', $k->id)->values();
            $expected = collect($this->master[$k->nama]);
            $this->assertSame($expected->pluck('0')->all(), $items->pluck('nama')->all(), "Kategori {$k->nama}");
            $this->assertSame($expected->pluck('1')->all(), $items->map(fn ($m) => (int) $m->harga_satuan)->all());

            foreach ($items as $item) {
                $this->assertNotNull($item->stok);
                $this->assertGreaterThanOrEqual(20, (int) $item->stok);
                $this->assertLessThanOrEqual(50, (int) $item->stok);
                $this->assertNull($item->foto);
            }
        }

        // Kelompok porsi tampil utuh pada nama item.
        $this->assertDatabaseHas('menu_item', ['nama' => 'Cilok (5)', 'harga_satuan' => 3000, 'aktif' => 1]);
        $this->assertDatabaseHas('menu_item', ['nama' => 'Bakso (3)', 'harga_satuan' => 5000, 'aktif' => 1]);
        $this->assertDatabaseHas('menu_item', ['nama' => 'Ceker (2)', 'harga_satuan' => 5000, 'aktif' => 1]);
        $this->assertDatabaseHas('menu_item', ['nama' => 'Dimsum (1)', 'aktif' => 1]);
        $this->assertSame('FRZ', DB::table('kategori')->where('nama', 'Olahan Bakso, Sosis, Frozen & Keju')->value('kode'));
        $this->assertSame(
            (int) DB::table('kategori')->where('kode', 'FRZ')->value('id'),
            (int) DB::table('menu_item')->where('nama', 'Dimsum (1)')->value('id_kategori'),
        );
    }

    public function test_menu_pelanggan_dan_stok_menampilkan_6_kategori_28_item(): void
    {
        $this->withSession(['sbl_tipe' => 'dine-in', 'sbl_meja' => 1, 'sbl_pelanggan_id' => 1, 'sbl_nama' => 'Uji'])
            ->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];
                $this->assertCount(6, $props['kategori']);
                $this->assertSame(array_keys($this->master), array_column($props['kategori'], 'nama'));
                $this->assertCount(28, $props['menuFlat']);

                $semua = collect($props['kategori'])->flatMap(fn ($k) => $k['items']);
                $this->assertTrue($semua->contains('nama', 'Cilok (5)'));
                $this->assertTrue($semua->contains('nama', 'Bakso Besar Keju'));
                $this->assertTrue($semua->every(fn ($m) => $m['foto'] === null && $m['habis'] === false));
            });

        $this->withSession(['sbl_staf' => ['id' => 1, 'role' => 'admin', 'nama' => 'Admin Utama', 'table' => 'pengguna']])
            ->get(route('stok.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];
                $this->assertCount(6, $props['kategori']);
                $aktif = collect($props['kategori'])->flatMap(fn ($k) => $k['items'])->filter(fn ($m) => $m['aktif']);
                $this->assertCount(28, $aktif);
            });
    }

    public function test_item_lama_dinonaktifkan_bukan_dihapus_dan_pesanan_lama_tetap_utuh(): void
    {
        $lama = MenuItem::create([
            'id_kategori' => DB::table('kategori')->where('kode', 'SYR')->value('id'),
            'nama' => 'Tauge Warisan',
            'harga_satuan' => 1000,
            'satuan' => 'porsi',
            'stok' => 12,
            'aktif' => true,
            'foto' => '/images/menu/tauge-warisan.jpg',
        ]);

        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Lama', 'id_meja' => null]);
        $pesanan = Pesanan::create([
            'kode' => 'SBL-LEGACY-1',
            'id_pelanggan' => $pelanggan->id,
            'nama_pelanggan' => $pelanggan->nama_pelanggan,
            'tipe' => 'dine-in',
            'no_meja' => 1,
            'metode_bayar' => 'tunai',
            'level' => 0,
            'tot_harga' => 1000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);
        PesananDetail::create([
            'id_pesanan' => $pesanan->id,
            'id_menu_item' => $lama->id,
            'nama_barang' => 'Tauge Warisan',
            'harga_satuan' => 1000,
            'qty' => 1,
            'subtotal' => 1000,
        ]);

        // Jalankan ulang seeder pada database yang sudah berisi transaksi lama.
        $this->seed();
        $this->seed();

        $this->assertDatabaseHas('menu_item', ['id' => $lama->id, 'aktif' => 0, 'foto' => '/images/menu/tauge-warisan.jpg']);
        $this->assertSame(0, (int) DB::table('menu_item')->where('aktif', 1)->where('nama', 'Tauge Warisan')->count());
        $this->assertSame(28, (int) DB::table('menu_item')->where('aktif', 1)->count());
        $this->assertSame(6, (int) DB::table('kategori')->where('aktif', 1)->count());

        $detail = $pesanan->refresh()->details()->firstOrFail();
        $this->assertSame($lama->id, (int) $detail->id_menu_item);
        $this->assertSame('Tauge Warisan', $detail->nama_barang);
    }

    public function test_seeder_tidak_menimpa_stok_atau_foto_yang_sudah_diatur_staf(): void
    {
        $cilok = MenuItem::where('nama', 'Cilok (5)')->firstOrFail();
        $cilok->update(['stok' => 7, 'foto' => '/images/menu/cilok-manual.jpg']);

        $this->seed();

        $cilok->refresh();
        $this->assertSame(7, (int) $cilok->stok);
        $this->assertSame('/images/menu/cilok-manual.jpg', $cilok->foto);
        $this->assertTrue((bool) $cilok->aktif);

        // Kategori tidak aktif (mis. MNM lama) tetap ada di DB untuk integritas FK.
        DB::table('kategori')->insert(['kode' => 'MNM', 'nama' => 'Minuman & Pelengkap Kemasan', 'urutan' => 7, 'aktif' => 1]);
        $this->seed();
        $this->assertDatabaseHas('kategori', ['kode' => 'MNM', 'aktif' => 0]);

        $this->assertTrue(Hash::check('admin123', DB::table('pengguna')->where('username', 'admin')->value('password')));
    }
}
