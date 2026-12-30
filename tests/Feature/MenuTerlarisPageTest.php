<?php

namespace Tests\Feature;

use App\Models\Pelanggan;
use App\Models\Pesanan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MenuTerlarisPageTest extends TestCase
{
    use RefreshDatabase;

    private int $urutan = 0;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
        $this->travelTo(Carbon::create(2026, 12, 13, 10, 0, 0));
    }

    public function test_menu_terlaris_page_is_available_to_kasir_and_admin_and_requires_staff_auth(): void
    {
        $this->get(route('menu-terlaris.index'))->assertRedirect(route('staff.login'));

        foreach (['kasir', 'admin'] as $role) {
            $this->withSession($this->sesi($role))
                ->get(route('menu-terlaris.index'))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component('Staff/MenuTerlaris'));
        }
    }

    public function test_default_period_only_counts_paid_orders_and_ranks_items_jenis_seblak_and_level(): void
    {
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Terlaris', 'id_meja' => null]);

        $utama = $this->buatPesanan($pelanggan, [
            'id_kuah' => 1,
            'jenis_seblak' => 'nyemek',
            'rasa' => 'pedas-manis',
            'level' => 3,
            'tot_harga' => 60000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'dibuat_pada' => Carbon::create(2026, 12, 13, 9, 0, 0),
        ]);
        $this->tambahDetail($utama, 'Ceker Ayam', 5000, 3);
        $this->tambahDetail($utama, 'Mi Instan', 4000, 1);

        $kedua = $this->buatPesanan($pelanggan, [
            'id_kuah' => 1,
            'jenis_seblak' => 'nyemek',
            'rasa' => 'pedas-manis',
            'level' => 3,
            'tot_harga' => 30000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'dibuat_pada' => Carbon::create(2026, 12, 12, 9, 0, 0),
        ]);
        $this->tambahDetail($kedua, 'Ceker Ayam', 5000, 1);
        $this->tambahDetail($kedua, 'Bakso', 4000, 2);

        // Pesanan batal dan belum dibayar tidak boleh masuk peringkat.
        $batal = $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'batal',
            'status_pesanan' => 'batal',
            'tot_harga' => 99000,
            'dibuat_pada' => Carbon::create(2026, 12, 13, 10, 0, 0),
        ]);
        $this->tambahDetail($batal, 'Ceker Ayam', 5000, 10);

        $pending = $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
            'tot_harga' => 88000,
            'dibuat_pada' => Carbon::create(2026, 12, 13, 10, 30, 0),
        ]);
        $this->tambahDetail($pending, 'Bakso', 4000, 10);

        $this->withSession($this->sesi('kasir'))
            ->get(route('menu-terlaris.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('Staff/MenuTerlaris');

                $props = $page->toArray()['props'];

                $this->assertSame('bulan-ini', $props['filters']['periode']);
                $this->assertSame('item', $props['filters']['kategori']);
                $this->assertSame('Bulan ini', $props['periode_label']);
                $this->assertArrayNotHasKey('rasa', $props);

                $this->assertSame(90000.0, (float) $props['ringkasan']['omzet']);
                $this->assertSame(2, (int) $props['ringkasan']['transaksi']);
                $this->assertSame(7, (int) $props['ringkasan']['porsi']);
                $this->assertSame(3, (int) $props['ringkasan']['varian']);

                $this->assertSame('Ceker Ayam', $props['items'][0]['nama_barang']);
                $this->assertSame(4, (int) $props['items'][0]['total']);
                $this->assertSame(2, (int) $props['items'][0]['transaksi']);
                $this->assertSame(20000.0, (float) $props['items'][0]['omzet']);

                $this->assertSame('Bakso', $props['items'][1]['nama_barang']);
                $this->assertSame(2, (int) $props['items'][1]['total']);

                $this->assertSame('Nyemek', $props['kuah'][0]['nama']);
                $this->assertSame(2, (int) $props['kuah'][0]['total']);
                $this->assertSame(90000.0, (float) $props['kuah'][0]['omzet']);

                $this->assertSame(3, (int) $props['level'][0]['level']);
                $this->assertSame(2, (int) $props['level'][0]['total']);
            });
    }

    public function test_legacy_rasa_category_query_falls_back_to_item_and_legacy_kuah_rows_are_counted_safely(): void
    {
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Lama', 'id_meja' => null]);

        $lama = $this->buatPesanan($pelanggan, [
            'id_kuah' => 2,
            'jenis_seblak' => null,
            'rasa' => 'gurih',
            'level' => 2,
            'tot_harga' => 45000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'dibuat_pada' => Carbon::create(2026, 12, 13, 9, 0, 0),
        ]);
        $this->tambahDetail($lama, 'Ceker Ayam', 5000, 2);

        $baru = $this->buatPesanan($pelanggan, [
            'jenis_seblak' => 'kuah_banyak',
            'level' => 4,
            'tot_harga' => 25000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'dibuat_pada' => Carbon::create(2026, 12, 13, 9, 30, 0),
        ]);
        $this->tambahDetail($baru, 'Tahu', 3000, 1);

        $this->withSession($this->sesi('kasir'))
            ->get(route('menu-terlaris.index', ['kategori' => 'rasa']))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];

                $this->assertSame('item', $props['filters']['kategori']);
                $this->assertArrayNotHasKey('rasa', $props);
                $this->assertSame(70000.0, (float) $props['ringkasan']['omzet']);
                $this->assertSame(2, (int) $props['ringkasan']['transaksi']);

                $jenis = collect($props['kuah'])->mapWithKeys(fn ($r) => [$r['nama'] => $r['total']]);
                $this->assertSame(1, (int) $jenis['Kuah Banyak']);
                $this->assertSame(1, (int) $jenis['Belum tercatat (lama)']);
            });
    }

    public function test_period_filter_switches_between_today_this_month_and_all_time(): void
    {
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Periode', 'id_meja' => null]);

        $hariIni = $this->buatPesanan($pelanggan, [
            'tot_harga' => 20000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'dibuat_pada' => Carbon::create(2026, 12, 13, 9, 0, 0),
        ]);
        $this->tambahDetail($hariIni, 'Tahu', 3000, 2);

        $bulanLalu = $this->buatPesanan($pelanggan, [
            'tot_harga' => 15000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'dibuat_pada' => Carbon::create(2026, 11, 20, 9, 0, 0),
        ]);
        $this->tambahDetail($bulanLalu, 'Sosis', 4000, 5);

        $this->withSession($this->sesi('admin'))
            ->get(route('menu-terlaris.index', ['periode' => 'hari-ini']))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];

                $this->assertSame('hari-ini', $props['filters']['periode']);
                $this->assertSame('Hari ini', $props['periode_label']);
                $this->assertSame(20000.0, (float) $props['ringkasan']['omzet']);
                $this->assertSame(1, (int) $props['ringkasan']['transaksi']);
                $this->assertSame('Tahu', $props['items'][0]['nama_barang']);
                $this->assertSame(2, (int) $props['items'][0]['total']);
            });

        $this->withSession($this->sesi('admin'))
            ->get(route('menu-terlaris.index', ['periode' => 'semua']))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];

                $this->assertSame('semua', $props['filters']['periode']);
                $this->assertSame('Semua waktu', $props['periode_label']);
                $this->assertSame(35000.0, (float) $props['ringkasan']['omzet']);
                $this->assertSame(2, (int) $props['ringkasan']['transaksi']);
                $this->assertSame('Sosis', $props['items'][0]['nama_barang']);
                $this->assertSame(5, (int) $props['items'][0]['total']);
            });

        $this->withSession($this->sesi('admin'))
            ->get(route('menu-terlaris.index', ['periode' => 'bukan-periode']))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];

                $this->assertSame('bulan-ini', $props['filters']['periode']);
                $this->assertSame(20000.0, (float) $props['ringkasan']['omzet']);
            });
    }

    /**
     * @return array{id: int, role: string, nama: string, table: string}
     */
    private function sesi(string $role): array
    {
        return [
            'sbl_staf' => [
                'id' => 2,
                'role' => $role,
                'nama' => 'Staf '.ucfirst($role),
                'table' => $role === 'admin' ? 'pengguna' : $role,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $atribut
     */
    private function buatPesanan(Pelanggan $pelanggan, array $atribut = []): Pesanan
    {
        $this->urutan++;

        return Pesanan::create(array_merge([
            'kode' => 'SBL-TERLARIS-'.str_pad((string) $this->urutan, 4, '0', STR_PAD_LEFT),
            'id_pelanggan' => $pelanggan->id,
            'nama_pelanggan' => $pelanggan->nama_pelanggan,
            'tipe' => 'dine-in',
            'no_meja' => 1,
            'metode_bayar' => 'tunai',
            'id_kuah' => null,
            'level' => 0,
            'rasa' => null,
            'harga_subtotal' => 0,
            'harga_kuah' => 0,
            'surcharge_level' => 0,
            'tot_harga' => 20000,
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ], $atribut));
    }

    private function tambahDetail(Pesanan $pesanan, string $nama, int $harga, int $qty): void
    {
        $pesanan->details()->create([
            'nama_barang' => $nama,
            'harga_satuan' => $harga,
            'qty' => $qty,
            'subtotal' => $harga * $qty,
        ]);
    }
}
