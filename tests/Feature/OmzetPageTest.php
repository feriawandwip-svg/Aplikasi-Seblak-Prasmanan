<?php

namespace Tests\Feature;

use App\Models\Pelanggan;
use App\Models\Pesanan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OmzetPageTest extends TestCase
{
    use RefreshDatabase;

    private int $urutan = 0;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
        $this->travelTo(Carbon::create(2026, 12, 13, 10, 0, 0));
    }

    public function test_omzet_page_is_available_to_kasir_admin_and_pemilik_but_not_dapur(): void
    {
        $this->get(route('omzet.index'))->assertRedirect(route('staff.login'));

        foreach (['kasir', 'admin', 'pemilik'] as $role) {
            $this->withSession($this->sesi($role))
                ->get(route('omzet.index'))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component('Staff/Omzet'));
        }

        $this->withSession($this->sesi('dapur'))
            ->get(route('omzet.index'))
            ->assertRedirect(route('dapur.index'));
    }

    public function test_omzet_only_counts_paid_orders_for_today_and_the_current_month(): void
    {
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Omzet', 'id_meja' => null]);

        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'tot_harga' => 50000,
            'dibuat_pada' => Carbon::create(2026, 12, 13, 9, 0, 0),
        ]);
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disetujui_kasir',
            'tot_harga' => 30000,
            'dibuat_pada' => Carbon::create(2026, 12, 13, 10, 0, 0),
        ]);
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'batal',
            'status_pesanan' => 'batal',
            'tot_harga' => 99999,
            'dibuat_pada' => Carbon::create(2026, 12, 13, 11, 0, 0),
        ]);
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
            'tot_harga' => 77777,
            'dibuat_pada' => Carbon::create(2026, 12, 13, 11, 30, 0),
        ]);
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'disajikan',
            'tot_harga' => 88888,
            'dibuat_pada' => Carbon::create(2026, 12, 13, 12, 0, 0),
        ]);
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'tot_harga' => 40000,
            'dibuat_pada' => Carbon::create(2026, 12, 12, 12, 0, 0),
        ]);
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'tot_harga' => 20000,
            'dibuat_pada' => Carbon::create(2026, 11, 20, 12, 0, 0),
        ]);

        $this->withSession($this->sesi('kasir'))
            ->get(route('omzet.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('Staff/Omzet');

                $props = $page->toArray()['props'];

                $this->assertSame('2026-12-13', $props['filters']['tanggal']);
                $this->assertSame('2026-12', $props['filters']['bulan']);

                $this->assertSame(80000.0, (float) $props['hari_ini']['omzet']);
                $this->assertSame(2, (int) $props['hari_ini']['transaksi']);
                $this->assertSame('2026-12-13', $props['hari_ini']['tanggal']);

                // 50rb + 30rb hari ini, 40rb kemarin (masih Desember).
                $this->assertSame(120000.0, (float) $props['bulan_ini']['omzet']);
                $this->assertSame(3, (int) $props['bulan_ini']['transaksi']);
                $this->assertSame('2026-12', $props['bulan_ini']['bulan']);

                $this->assertSame(80000.0, (float) $props['harian']['omzet']);
                $this->assertSame(2, (int) $props['harian']['transaksi']);
                $this->assertSame(120000.0, (float) $props['bulanan']['omzet']);

                $harian = collect($props['rekap_harian'])->firstWhere('tanggal', '2026-12-13');
                $this->assertNotNull($harian);
                $this->assertSame(80000.0, (float) $harian['omzet']);
                $this->assertSame(2, (int) $harian['transaksi']);
                $this->assertCount(13, $props['rekap_harian']);

                $desember = collect($props['rekap_bulanan'])->firstWhere('bulan', '2026-12');
                $this->assertNotNull($desember);
                $this->assertSame(120000.0, (float) $desember['omzet']);
                $this->assertSame(3, (int) $desember['transaksi']);

                $november = collect($props['rekap_bulanan'])->firstWhere('bulan', '2026-11');
                $this->assertNotNull($november);
                $this->assertSame(20000.0, (float) $november['omzet']);
                $this->assertSame(1, (int) $november['transaksi']);

                $this->assertCount(12, $props['rekap_bulanan']);
            });
    }

    public function test_filters_switch_the_daily_and_monthly_periods(): void
    {
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Filter', 'id_meja' => null]);
        $pesanan = $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'tot_harga' => 25000,
            'dibuat_pada' => Carbon::create(2026, 11, 20, 12, 0, 0),
        ]);
        $pesanan->details()->create([
            'nama_barang' => 'Ceker Ayam',
            'harga_satuan' => 5000,
            'qty' => 2,
            'subtotal' => 10000,
        ]);

        $this->withSession($this->sesi('admin'))
            ->get(route('omzet.index', ['tanggal' => '2026-11-20', 'bulan' => '2026-11']))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('Staff/Omzet');

                $props = $page->toArray()['props'];

                $this->assertSame('2026-11-20', $props['filters']['tanggal']);
                $this->assertSame('2026-11', $props['filters']['bulan']);

                $this->assertSame(25000.0, (float) $props['harian']['omzet']);
                $this->assertSame(1, (int) $props['harian']['transaksi']);
                $this->assertSame(25000.0, (float) $props['bulanan']['omzet']);
                $this->assertSame(1, (int) $props['bulanan']['transaksi']);

                $this->assertCount(30, $props['rekap_harian']);
                $this->assertCount(12, $props['rekap_bulanan']);

                $hari = collect($props['rekap_harian'])->firstWhere('tanggal', '2026-11-20');
                $this->assertNotNull($hari);
                $this->assertSame(25000.0, (float) $hari['omzet']);

                $this->assertSame('Ceker Ayam', $props['terlaris'][0]['nama_barang']);
                $this->assertSame(2, (int) $props['terlaris'][0]['total']);
                $this->assertSame(10000.0, (float) $props['terlaris'][0]['omzet']);
            });
    }

    public function test_invalid_or_future_filters_fall_back_to_today_and_the_current_month(): void
    {
        $this->withSession($this->sesi('pemilik'))
            ->get(route('omzet.index', ['tanggal' => '2026-11-31', 'bulan' => '2027-01']))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];

                $this->assertSame('2026-12-13', $props['filters']['tanggal']);
                $this->assertSame('2026-12', $props['filters']['bulan']);
            });

        $this->withSession($this->sesi('pemilik'))
            ->get(route('omzet.index', ['tanggal' => 'bukan-tanggal', 'bulan' => '2026-13']))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];

                $this->assertSame('2026-12-13', $props['filters']['tanggal']);
                $this->assertSame('2026-12', $props['filters']['bulan']);
            });
    }

    /**
     * @return array{id: int, role: string, nama: string, table: string}
     */
    private function sesi(string $role): array
    {
        return [
            'sbl_staf' => [
                'id' => $role === 'pemilik' ? 1 : 2,
                'role' => $role,
                'nama' => 'Staf '.ucfirst($role),
                'table' => $role === 'pemilik' ? 'pengguna' : ($role === 'dapur' ? 'dapur' : $role),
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
            'kode' => 'SBL-OMZET-'.str_pad((string) $this->urutan, 4, '0', STR_PAD_LEFT),
            'id_pelanggan' => $pelanggan->id,
            'nama_pelanggan' => $pelanggan->nama_pelanggan,
            'tipe' => 'dine-in',
            'no_meja' => 1,
            'metode_bayar' => 'tunai',
            'id_kuah' => 1,
            'level' => 0,
            'harga_subtotal' => 20000,
            'harga_kuah' => 0,
            'surcharge_level' => 0,
            'tot_harga' => 20000,
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ], $atribut));
    }
}
