<?php

namespace Tests\Feature;

use App\Models\MenuItem;
use App\Models\Pesanan;
use App\Models\QrisKasir;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PaymentMethodTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_checkout_menampilkan_qris_aktif_hanya_bila_tersedia(): void
    {
        $this->startCustomer();

        $this->get(route('customer.checkout'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Checkout')
                ->where('qrisAktif', null));

        $this->buatQrisAktif('Warung QRIS Uji');

        $this->get(route('customer.checkout'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Checkout')
                ->where('qrisAktif.merchant_label', 'Warung QRIS Uji')
                ->where('qrisAktif.foto', '/uploads/qris/uji.png')
                ->where('qrisAktif.catatan', 'Bayar sesuai total tagihan.'));
    }

    public function test_qris_ditolak_bila_tidak_ada_qris_aktif(): void
    {
        MenuItem::where('id', 1)->update(['stok' => 10, 'aktif' => true]);
        $this->startCustomer();

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
            'metode_bayar' => 'qris',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('metode_bayar')
            ->assertJsonPath('errors.metode_bayar.0', 'Pembayaran QRIS belum tersedia. Silakan pilih Bayar di Kasir atau hubungi kasir.');

        $this->assertDatabaseCount('pesanan', 0);
        $this->assertSame(10, (int) MenuItem::find(1)->stok);

        // QRIS nonaktif juga tidak dianggap tersedia.
        QrisKasir::create([
            'merchant_label' => 'QRIS Nonaktif',
            'foto' => '/uploads/qris/nonaktif.png',
            'aktif' => false,
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
            'metode_bayar' => 'qris',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('metode_bayar');

        $this->assertDatabaseCount('pesanan', 0);
    }

    public function test_pesanan_qris_tersimpan_pending_dan_tampil_di_halaman_sukses(): void
    {
        $this->buatQrisAktif('Warung QRIS Uji');
        $this->startCustomer();

        $respons = $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 2]],
            'kuah_id' => 1,
            'level' => 1,
            'metode_bayar' => 'qris',
        ])->assertCreated()->assertJson(['ok' => true]);

        $pesanan = Pesanan::firstOrFail();
        $this->assertSame('qris', $pesanan->metode_bayar);
        $this->assertSame('pending', $pesanan->status_pembayaran);
        $this->assertSame('baru', $pesanan->status_pesanan);
        $this->assertSame(route('customer.qris', ['kode' => $pesanan->kode]), $respons->json('redirect_url'));
        $this->assertSame(route('customer.qris.status', ['kode' => $pesanan->kode]), $respons->json('status_url'));

        // Pesanan QRIS pending selalu diarahkan ke halaman QRIS, bukan sukses.
        $this->get(route('customer.success', $respons->json('kode')))
            ->assertRedirect(route('customer.qris', ['kode' => $pesanan->kode]));

        $this->get(route('customer.qris', $respons->json('kode')))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Qris')
                ->where('pesanan.metode_bayar', 'qris')
                ->where('pesanan.status_pembayaran', 'pending')
                ->where('qrisAktif.merchant_label', 'Warung QRIS Uji'));

        $this->getJson(route('customer.qris.status', ['kode' => $pesanan->kode]))
            ->assertOk()
            ->assertJson([
                'ok' => true,
                'kode' => $pesanan->kode,
                'status_pembayaran' => 'pending',
                'redirect_url' => null,
            ])
            ->assertJsonStructure(['updated_at']);
    }

    public function test_payload_lama_tanpa_metode_bayar_default_tunai_dan_metode_tidak_valid_ditolak(): void
    {
        $this->startCustomer();

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
        ])->assertCreated();

        $this->assertSame('tunai', Pesanan::firstOrFail()->metode_bayar);

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
            'metode_bayar' => 'transfer',
        ])->assertStatus(422)->assertJsonValidationErrors('metode_bayar');

        $this->assertDatabaseCount('pesanan', 1);
    }

    public function test_edit_pesanan_menyimpan_perubahan_metode_pembayaran(): void
    {
        $this->buatQrisAktif('Warung QRIS Uji');
        $this->startCustomer();

        $kode = $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
            'metode_bayar' => 'tunai',
        ])->assertCreated()->json('kode');

        $this->assertSame('tunai', Pesanan::where('kode', $kode)->value('metode_bayar'));

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 2]],
            'level' => 1,
            'metode_bayar' => 'qris',
            'edit_kode' => $kode,
        ])->assertOk()->assertJson(['ok' => true, 'edit' => true]);

        $pesanan = Pesanan::where('kode', $kode)->firstOrFail();
        $this->assertSame('qris', $pesanan->metode_bayar);
        $this->assertSame('pending', $pesanan->status_pembayaran);
        $this->assertSame('baru', $pesanan->status_pesanan);
        $this->assertSame(1, $pesanan->details()->count());
        $this->assertSame(2, (int) $pesanan->details()->first()->qty);
    }

    public function test_kasir_memverifikasi_qris_pending_menjadi_lunas_dan_masuk_omzet(): void
    {
        $this->buatQrisAktif('Warung QRIS Uji');
        $this->startCustomer();

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
            'metode_bayar' => 'qris',
        ])->assertCreated();

        $pesanan = Pesanan::firstOrFail();
        $this->assertSame('pending', $pesanan->status_pembayaran);

        $this->withSession($this->sesi('kasir', 1))
            ->get(route('kasir.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($pesanan) {
                $page->component('Staff/Kasir');
                $props = $page->toArray()['props'];
                $pending = collect($props['pending'])->firstWhere('kode', $pesanan->kode);
                $this->assertNotNull($pending);
                $this->assertSame('qris', $pending['metode_bayar']);
            });

        $this->withSession($this->sesi('kasir', 1))
            ->get(route('omzet.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $props = $page->toArray()['props'];
                $this->assertSame(0.0, (float) $props['kpi']['omzet']);
                $this->assertSame(0, (int) $props['kpi']['transaksi']);
                $this->assertSame(1, (int) $props['kpi']['pending']);
            });

        $this->withSession($this->sesi('kasir', 1))
            ->post(route('kasir.lunas', $pesanan->id))
            ->assertSessionHas('ok');

        $pesanan->refresh();
        $this->assertSame('lunas', $pesanan->status_pembayaran);
        $this->assertSame('disetujui_kasir', $pesanan->status_pesanan);
        $this->assertSame('qris', $pesanan->metode_bayar);
        $this->assertSame(1, (int) $pesanan->approved_by_id);

        $this->withSession($this->sesi('kasir', 1))
            ->get(route('omzet.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($pesanan) {
                $props = $page->toArray()['props'];
                $this->assertSame((float) $pesanan->tot_harga, (float) $props['kpi']['omzet']);
                $this->assertSame(1, (int) $props['kpi']['transaksi']);
                $this->assertSame(0, (int) $props['kpi']['pending']);
                $this->assertNotNull(collect($props['transaksi_terakhir'])->firstWhere('kode', $pesanan->kode));
            });
    }

    private function buatQrisAktif(string $label): QrisKasir
    {
        return QrisKasir::create([
            'merchant_label' => $label,
            'foto' => '/uploads/qris/uji.png',
            'catatan' => 'Bayar sesuai total tagihan.',
            'aktif' => true,
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);
    }

    private function startCustomer(): void
    {
        $this->post(route('customer.start'), [
            'nama' => 'Pelanggan Uji',
            'tipe' => 'dine-in',
            'meja' => 1,
        ])->assertRedirect(route('customer.menu'));
    }

    /**
     * @return array{sbl_staf: array{id: int, role: string, nama: string, table: string}}
     */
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
