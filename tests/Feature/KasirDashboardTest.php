<?php

namespace Tests\Feature;

use App\Models\Pelanggan;
use App\Models\Pesanan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class KasirDashboardTest extends TestCase
{
    use RefreshDatabase;

    private int $urutan = 0;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_omzet_only_counts_paid_orders_and_matches_daily_and_monthly_totals(): void
    {
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Uji', 'id_meja' => null]);

        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'tot_harga' => 50000,
            'jenis_seblak' => 'nyemek',
            'rasa' => 'pedas-manis',
        ]);
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disetujui_kasir',
            'tot_harga' => 30000,
        ]);
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
            'tot_harga' => 20000,
        ]);
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'batal',
            'status_pesanan' => 'batal',
            'tot_harga' => 15000,
        ]);
        // Transaksi bulan lalu tidak boleh masuk omzet hari ini.
        $this->buatPesanan($pelanggan, [
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'tot_harga' => 40000,
            'dibuat_pada' => now()->subMonthNoOverflow()->startOfMonth(),
        ]);

        $response = $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'kasir', 'nama' => 'Staf Uji', 'table' => 'kasir'],
        ])->get(route('kasir.index'));

        $response->assertOk()->assertInertia(function (Assert $page) {
            $page->component('Staff/Kasir');

            $props = $page->toArray()['props'];
            $kpi = $props['kpi'];

            $this->assertSame(80000.0, (float) $kpi['omzet_harian']);
            $this->assertSame(80000.0, (float) $kpi['omzet']);
            $this->assertSame(2, (int) $kpi['transaksi_harian']);
            $this->assertSame(1, (int) $kpi['menunggu']);
            $this->assertSame(1, (int) $kpi['diproses']);
            $this->assertSame(1, (int) $kpi['selesai']);
            $this->assertSame(1, (int) $kpi['batal']);
            $this->assertSame(4, (int) $kpi['total_hari_ini']);
            $this->assertSame(80000.0, (float) $kpi['omzet_bulanan']);
            $this->assertSame(2, (int) $kpi['transaksi_bulanan']);

            $harian = collect($props['rekap_harian'])->firstWhere('tanggal', now()->toDateString());
            $this->assertNotNull($harian);
            $this->assertSame(80000.0, (float) $harian['omzet']);
            $this->assertSame(2, (int) $harian['transaksi']);

            $bulanan = collect($props['rekap_bulanan'])->firstWhere('bulan', now()->format('Y-m'));
            $this->assertNotNull($bulanan);
            $this->assertSame(80000.0, (float) $bulanan['omzet']);
            $this->assertSame(2, (int) $bulanan['transaksi']);
        });
    }

    public function test_order_racikan_and_toppings_are_exposed_to_the_kasir_dashboard(): void
    {
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Sari', 'id_meja' => null]);
        $pesanan = $this->buatPesanan($pelanggan, [
            'kode' => 'SBL-UJI-RACIKAN',
            'nama_pelanggan' => 'Sari',
            'tipe' => 'dine-in',
            'no_meja' => 4,
            'level' => 3,
            'jenis_seblak' => 'kuah',
            'rasa' => 'gurih-manis',
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
        ]);
        $pesanan->details()->create([
            'nama_barang' => 'Ceker Ayam',
            'harga_satuan' => 5000,
            'qty' => 2,
            'catatan' => 'Tanpa tulang',
            'subtotal' => 10000,
        ]);

        $response = $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'kasir', 'nama' => 'Staf Uji', 'table' => 'kasir'],
        ])->get(route('kasir.index'));

        $response->assertOk()->assertInertia(function (Assert $page) {
            $page->component('Staff/Kasir');

            $order = collect($page->toArray()['props']['pending'])->firstWhere('kode', 'SBL-UJI-RACIKAN');

            $this->assertNotNull($order);
            $this->assertSame('Sari', $order['nama_pelanggan']);
            $this->assertSame(4, (int) $order['no_meja']);
            $this->assertSame('kuah', $order['jenis_seblak']);
            $this->assertSame('gurih-manis', $order['rasa']);
            $this->assertSame(3, (int) $order['level']);
            $this->assertSame('Ceker Ayam', $order['details'][0]['nama_barang']);
            $this->assertSame(2, (int) $order['details'][0]['qty']);
            $this->assertSame('Tanpa tulang', $order['details'][0]['catatan']);
        });
    }

    /**
     * @param  array<string, mixed>  $atribut
     */
    private function buatPesanan(Pelanggan $pelanggan, array $atribut = []): Pesanan
    {
        $this->urutan++;

        return Pesanan::create(array_merge([
            'kode' => 'SBL-UJI-'.str_pad((string) $this->urutan, 4, '0', STR_PAD_LEFT),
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
