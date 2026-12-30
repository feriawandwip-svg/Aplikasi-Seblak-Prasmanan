<?php

namespace Tests\Feature;

use App\Models\JenisKuah;
use App\Models\LevelPedas;
use App\Models\MenuItem;
use App\Models\Pesanan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MasterMenuStokPembayaranTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_crud_master_jenis_dan_level_diizinkan_admin_dan_kasir_serta_ditolak_dapur(): void
    {
        foreach (['admin', 'kasir'] as $role) {
            $sesi = $this->sesi($role, 1);

            $this->withSession($sesi)->post(route('stok.jenis-kuah.store'), [
                'nama' => 'Kuah Uji '.$role,
                'kode' => 'uji_'.$role,
                'harga_tambahan' => 2000,
                'urutan' => 99,
                'aktif' => true,
            ])->assertSessionHas('ok');

            $jenis = JenisKuah::where('kode', 'uji_'.$role)->firstOrFail();
            $this->assertSame(2000.0, (float) $jenis->harga_tambahan);

            $this->withSession($sesi)->put(route('stok.jenis-kuah.update', $jenis->id), [
                'nama' => 'Kuah Uji Edit',
                'harga_tambahan' => 3500,
                'urutan' => 98,
            ])->assertSessionHas('ok');
            $this->assertSame(3500.0, (float) $jenis->fresh()->harga_tambahan);

            $this->withSession($sesi)->post(route('stok.level-pedas.store'), [
                'level' => 77 + ($role === 'admin' ? 0 : 1),
                'nama_level' => 'Level Uji',
                'surcharge' => 1500,
                'urutan' => 98,
                'aktif' => true,
            ])->assertSessionHas('ok');

            $level = LevelPedas::where('nama_level', 'Level Uji')->orderByDesc('level')->firstOrFail();
            $this->withSession($sesi)->put(route('stok.level-pedas.update', $level->level), [
                'nama_level' => 'Level Uji Edit',
                'surcharge' => 2500,
            ])->assertSessionHas('ok');
            $this->assertSame(2500.0, (float) $level->fresh()->surcharge);

            $this->withSession($sesi)->delete(route('stok.level-pedas.destroy', $level->level))
                ->assertSessionHas('ok');
            $this->withSession($sesi)->delete(route('stok.jenis-kuah.destroy', $jenis->id))
                ->assertSessionHas('ok');
        }

        $this->flushSession();
        $sesiDapur = ['sbl_staf' => ['id' => 1, 'role' => 'dapur', 'nama' => 'Staf Dapur', 'table' => 'kasir']];
        $this->withSession($sesiDapur)
            ->post(route('stok.jenis-kuah.store'), ['nama' => 'Dilarang', 'kode' => 'dilarang'])
            ->assertRedirect();
        $this->withSession($sesiDapur)
            ->post(route('stok.level-pedas.store'), ['level' => 99, 'nama_level' => 'Dilarang'])
            ->assertRedirect();
        $this->assertDatabaseMissing('jenis_kuah', ['kode' => 'dilarang']);
    }

    public function test_stok_blank_screen_tidak_terjadi_dan_alur_menu_kategori_foto_berjalan(): void
    {
        Storage::fake('public');

        foreach (['admin', 'kasir'] as $role) {
            $this->withSession($this->sesi($role, 1))
                ->get(route('stok.index'))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('Staff/Stok')
                    ->has('kategori')
                    ->has('jenisKuah')
                    ->has('levelPedas'));
        }

        $sesi = $this->sesi('kasir', 1);
        $this->withSession($sesi)->post(route('stok.kategori.store'), ['nama' => 'Kategori Uji'])
            ->assertSessionHas('ok');
        $kat = \App\Models\Kategori::where('nama', 'Kategori Uji')->firstOrFail();

        $this->withSession($sesi)->post(route('stok.menu.store'), [
            'id_kategori' => $kat->id,
            'nama' => 'Menu Uji Foto',
            'harga_satuan' => 9000,
            'satuan' => 'porsi',
            'stok' => 5,
            'foto' => UploadedFile::fake()->create('menu-uji.jpg', 10, 'image/jpeg'),
        ])->assertSessionHas('ok');
        $menu = MenuItem::where('nama', 'Menu Uji Foto')->firstOrFail();
        $this->assertNotEmpty($menu->foto);

        $this->withSession($sesi)->put(route('stok.menu.update', $menu->id), [
            'id_kategori' => $kat->id,
            'nama' => 'Menu Uji Edit',
            'harga_satuan' => 9500,
            'satuan' => 'cup',
            'stok' => 3,
        ])->assertSessionHas('ok');
        $this->assertSame('Menu Uji Edit', $menu->fresh()->nama);
        $this->assertNotEmpty($menu->fresh()->foto);

        $this->withSession($sesi)->delete(route('stok.menu.foto.destroy', $menu->id))
            ->assertSessionHas('ok');
        $this->assertNull($menu->fresh()->foto);
        $this->assertDatabaseHas('menu_item', ['id' => $menu->id, 'nama' => 'Menu Uji Edit']);

        $this->withSession($sesi)->delete(route('stok.menu.destroy', $menu->id))
            ->assertSessionHas('ok');
        $this->assertDatabaseMissing('menu_item', ['id' => $menu->id]);
        $this->withSession($sesi)->delete(route('stok.kategori.destroy', $kat->id))
            ->assertSessionHas('ok');
    }

    public function test_konfirmasi_bayar_menyimpan_jumlah_bayar_dan_kembalian_tanpa_menggandakan_omzet(): void
    {
        $this->post(route('customer.start'), ['nama' => 'Pelanggan Uji', 'tipe' => 'dine-in', 'meja' => 1])
            ->assertRedirect(route('customer.menu'));
        MenuItem::where('id', 1)->update(['stok' => 20, 'aktif' => true]);

        $kode = $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 2]],
            'level' => 0,
            'metode_bayar' => 'tunai',
        ])->assertCreated()->json('kode');

        $pesanan = Pesanan::where('kode', $kode)->firstOrFail();
        $total = (float) $pesanan->tot_harga;

        $this->withSession($this->sesi('kasir', 1))
            ->post(route('kasir.lunas', $pesanan->id), ['jumlah_bayar' => $total - 1])
            ->assertSessionHasErrors('jumlah_bayar');

        $bayar = $total + 5000;
        $this->withSession($this->sesi('kasir', 1))
            ->post(route('kasir.lunas', $pesanan->id), ['jumlah_bayar' => $bayar])
            ->assertSessionHas('ok');

        $pesanan->refresh();
        $this->assertSame('lunas', $pesanan->status_pembayaran);
        $this->assertEquals(round($bayar, 2), (float) $pesanan->jumlah_bayar);
        $this->assertEquals(5000.0, (float) $pesanan->kembalian);

        $this->withSession($this->sesi('kasir', 1))
            ->get(route('omzet.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($total) {
                $props = $page->toArray()['props'];
                $this->assertEquals(round($total, 2), (float) $props['kpi']['omzet']);
                $this->assertSame(1, (int) $props['kpi']['transaksi']);
            });
    }

    public function test_tab_query_tidak_mengubah_kontrak_props_dan_pengelolaan_meja_tetap_di_qr(): void
    {
        foreach (['/stok', '/stok?tab=jenis-kuah', '/stok?tab=level-pedas'] as $uri) {
            $this->withSession($this->sesi('kasir', 1))
                ->get($uri)
                ->assertOk()
                ->assertInertia(function (Assert $page) {
                    $page->component('Staff/Stok');
                    $props = $page->toArray()['props'];
                    foreach (['staf', 'kategori', 'katalogVersi', 'kuah', 'jenisKuah', 'levelPedas', 'meja'] as $kunci) {
                        $this->assertArrayHasKey($kunci, $props);
                    }
                });
        }

        $this->withSession($this->sesi('kasir', 1))
            ->get(route('qr.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Qr')
                ->has('mejaData')
                ->has('mejaList'));

        $this->withSession($this->sesi('kasir', 1))
            ->post(route('qr.meja.store'), ['nomor_meja' => 999])
            ->assertSessionHas('ok');
        $this->assertDatabaseHas('meja', ['nomor_meja' => 999]);

        $meja = \App\Models\Meja::where('nomor_meja', 999)->firstOrFail();
        $this->withSession($this->sesi('kasir', 1))
            ->put(route('qr.meja.update', $meja->id), ['nomor_meja' => 998])
            ->assertSessionHas('ok');
        $this->withSession($this->sesi('kasir', 1))
            ->delete(route('qr.meja.destroy', $meja->id))
            ->assertSessionHas('ok');
        $this->assertDatabaseMissing('meja', ['id' => $meja->id]);
    }

    public function test_qr_tab_tambah_massal_edit_status_dan_url_qr_tetap_aman(): void
    {
        foreach (['/qr', '/qr?tab=qr-meja', '/qr?tab=daftar-meja', '/qr#daftar-meja'] as $uri) {
            $this->withSession($this->sesi('admin', 1))
                ->get($uri)
                ->assertOk()
                ->assertInertia(function (Assert $page) {
                    $page->component('Staff/Qr');
                    $props = $page->toArray()['props'];
                    foreach (['meja', 'mode', 'mejaList', 'mejaData', 'url', 'urlTakeaway'] as $kunci) {
                        $this->assertArrayHasKey($kunci, $props);
                    }
                    $this->assertStringEndsWith('/menu?tipe=takeaway', $props['urlTakeaway']);
                    $this->assertStringEndsWith('/menu?meja='.$props['meja'], $props['url']);
                });
        }

        $sebelum = \App\Models\Meja::pluck('nomor_meja')->map(fn ($n) => (int) $n)->all();

        // Validasi jumlah minimal 1.
        $this->withSession($this->sesi('kasir', 1))
            ->post(route('qr.meja.generate'), ['jumlah' => 0])
            ->assertSessionHasErrors('jumlah');

        // Tambah massal: nomor berurutan, tanpa duplikasi.
        $this->withSession($this->sesi('kasir', 1))
            ->post(route('qr.meja.generate'), ['jumlah' => 3])
            ->assertSessionHas('ok');
        $sesudah = \App\Models\Meja::pluck('nomor_meja')->map(fn ($n) => (int) $n)->all();
        $baru = array_values(array_diff($sesudah, $sebelum));
        $this->assertCount(3, $baru);
        $this->assertSame(count($sesudah), count(array_unique($sesudah)));
        sort($baru);
        $this->assertSame(range($baru[0], $baru[0] + 2), $baru);

        $meja = \App\Models\Meja::where('nomor_meja', $baru[0])->firstOrFail();
        $nomorBaru = max($sesudah) + 7;

        // Ubah nomor meja + status sekaligus; URL QR mengikuti nomor baru.
        $this->withSession($this->sesi('admin', 1))
            ->put(route('qr.meja.update', $meja->id), ['nomor_meja' => $nomorBaru, 'aktif' => false])
            ->assertSessionHas('ok');
        $this->assertDatabaseHas('meja', ['id' => $meja->id, 'nomor_meja' => $nomorBaru, 'aktif' => false]);

        // Toggle status Aktif/Nonaktif.
        $this->withSession($this->sesi('kasir', 1))
            ->post(route('qr.meja.toggle', $meja->id))
            ->assertSessionHas('ok');
        $this->assertDatabaseHas('meja', ['id' => $meja->id, 'aktif' => true]);
        $this->withSession($this->sesi('kasir', 1))
            ->get(route('qr.index', ['meja' => $nomorBaru]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('meja', $nomorBaru)
                ->where('url', url('/menu?meja='.$nomorBaru))
                ->where('urlTakeaway', url('/menu?tipe=takeaway')));

        $this->withSession($this->sesi('admin', 1))
            ->post(route('qr.meja.toggle', $meja->id))
            ->assertSessionHas('ok');
        $this->assertDatabaseHas('meja', ['id' => $meja->id, 'aktif' => false]);

        // Proteksi hapus bila meja terkait transaksi.
        $this->withSession($this->sesi('kasir', 1))
            ->post(route('qr.meja.toggle', $meja->id));
        $this->withSession($this->sesi('kasir', 1))
            ->post(route('qr.meja.store'), ['nomor_meja' => 777])
            ->assertSessionHas('ok');
        $terpakai = \App\Models\Meja::where('nomor_meja', 777)->firstOrFail();
        $pelanggan = \App\Models\Pelanggan::create([
            'nama_pelanggan' => 'Uji Meja',
            'id_meja' => $terpakai->id,
        ]);
        \App\Models\Pesanan::create([
            'kode' => 'QR-UJI-1',
            'id_pelanggan' => $pelanggan->id,
            'nama_pelanggan' => 'Uji Meja',
            'jumlah_orang' => 1,
            'no_meja' => 777,
            'tot_harga' => 0,
            'status_pembayaran' => 'belum_bayar',
            'status_pesanan' => 'diproses',
        ]);
        $this->withSession($this->sesi('admin', 1))
            ->delete(route('qr.meja.destroy', $terpakai->id))
            ->assertSessionHas('error');
        $this->assertDatabaseHas('meja', ['id' => $terpakai->id]);
    }

    public function test_checkout_pelanggan_meja_takeaway_dan_fallback_master_tanpa_blank_screen(): void
    {
        $pelanggan = \App\Models\Pelanggan::create(['nama_pelanggan' => 'Uji Checkout']);

        foreach ([
            ['sbl_tipe' => 'dine-in', 'sbl_meja' => 1],
            ['sbl_tipe' => 'takeaway', 'sbl_meja' => null],
        ] as $konteks) {
            $this->withSession([
                'sbl_pelanggan_id' => $pelanggan->id,
                'sbl_nama' => 'Uji Checkout',
                'sbl_orang' => ['Uji Checkout'],
            ] + $konteks)
                ->get(route('customer.checkout'))
                ->assertOk()
                ->assertInertia(function (Assert $page) use ($konteks) {
                    $page->component('Customer/Checkout');
                    $props = $page->toArray()['props'];
                    foreach (['nama', 'panggilan', 'qr', 'lockedTipe', 'tipe', 'meja', 'menuFlat', 'katalogVersi', 'jenisKuahList', 'levelList', 'levelMap', 'kuahList', 'qrisAktif'] as $kunci) {
                        $this->assertArrayHasKey($kunci, $props);
                    }
                    $this->assertSame($konteks['sbl_tipe'], $props['tipe']);
                    $this->assertNotEmpty($props['jenisKuahList']);
                    $this->assertNotEmpty($props['levelList']);
                    $this->assertNotEmpty($props['levelMap']);
                });
        }

        // Master kosong/nonaktif semua tetap memberi fallback aman (tanpa menghapus data).
        \App\Models\JenisKuah::query()->update(['aktif' => false]);
        \App\Models\LevelPedas::query()->update(['aktif' => false]);

        $this->withSession([
            'sbl_pelanggan_id' => $pelanggan->id,
            'sbl_nama' => 'Uji Checkout',
            'sbl_tipe' => 'dine-in',
            'sbl_meja' => 1,
        ])
            ->get(route('customer.checkout'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Checkout')
                ->has('jenisKuahList', 3)
                ->has('levelList', 6)
                ->where('jenisKuahList.0.kode', 'nyemek')
                ->where('levelList.0.level', 0));

        $this->withSession([
            'sbl_pelanggan_id' => $pelanggan->id,
            'sbl_nama' => 'Uji Checkout',
            'sbl_tipe' => 'dine-in',
            'sbl_meja' => 1,
        ])
            ->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Menu')
                ->has('jenisKuahList', 3)
                ->has('levelList', 6));
    }

    /** @return array{sbl_staf: array{id: int, role: string, nama: string, table: string}} */
    private function sesi(string $role, int $id): array
    {
        return [
            'sbl_staf' => [
                'id' => $id,
                'role' => $role,
                'nama' => $role === 'admin' ? 'Admin Utama' : 'Kasir Utama',
                'table' => $role === 'admin' ? 'pengguna' : 'kasir',
            ],
        ];
    }
}
