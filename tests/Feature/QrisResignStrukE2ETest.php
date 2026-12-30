<?php

namespace Tests\Feature;

use App\Models\MenuItem;
use App\Models\Pesanan;
use App\Models\QrisKasir;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * E2E untuk alur QRIS (redirect + polling + pembatalan/perubahan metode),
 * filter/relasi bagian karyawan + resign, serta data struk terpisah & omzet.
 */
class QrisResignStrukE2ETest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_e2e_qris_redirect_polling_lunas_dan_omzet_tidak_ganda(): void
    {
        QrisKasir::create([
            'merchant_label' => 'Seblak QRIS E2E',
            'foto' => '/uploads/qris/e2e.png',
            'aktif' => true,
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);

        $stokAwal = (int) MenuItem::find(1)->stok;
        $this->startCustomer('Pelanggan QRIS');

        $res = $this->postJson(route('customer.order.store'), [
            'orang' => [[
                'nama' => 'Andi',
                'level' => 0,
                'items' => [['id' => 1, 'qty' => 2]],
            ], [
                'nama' => 'Budi',
                'level' => 1,
                'items' => [['id' => 1, 'qty' => 1]],
            ]],
            'metode_bayar' => 'qris',
        ])->assertCreated()->assertJson(['ok' => true, 'metode_bayar' => 'qris']);

        $kode = $res->json('kode');
        $pesanan = Pesanan::where('kode', $kode)->firstOrFail();
        $this->assertSame(route('customer.qris', ['kode' => $kode]), $res->json('redirect_url'));
        $this->assertSame(route('customer.qris.status', ['kode' => $kode]), $res->json('status_url'));
        $this->assertSame('pending', $pesanan->status_pembayaran);
        $this->assertSame('baru', $pesanan->status_pesanan);
        $this->assertSame($stokAwal - 3, (int) MenuItem::find(1)->stok);
        $this->assertSame(2, $pesanan->racikan()->count());

        // Halaman QRIS menampilkan QR aktif dan URL status untuk polling.
        $this->get(route('customer.qris', ['kode' => $kode]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Qris')
                ->where('pesanan.kode', $kode)
                ->where('qrisAktif.merchant_label', 'Seblak QRIS E2E')
                ->where('statusUrl', route('customer.qris.status', ['kode' => $kode]))
                ->where('cancelUrl', route('customer.qris.cancel', ['kode' => $kode]))
                ->where('cashUrl', route('customer.qris.to_cash', ['kode' => $kode])));

        // Polling pending: stabil, tidak mengubah stok.
        $this->getJson(route('customer.qris.status', ['kode' => $kode]))
            ->assertOk()
            ->assertJson(['ok' => true, 'status_pembayaran' => 'pending', 'redirect_url' => null])
            ->assertJsonStructure(['kode', 'status_pesanan', 'metode_bayar', 'updated_at']);
        $this->assertSame($stokAwal - 3, (int) MenuItem::find(1)->stok);

        // Sesi tanpa identitas pelanggan -> 403 JSON; pelanggan lain -> 404 JSON.
        $sesiPelanggan = session()->all();
        $this->flushSession();
        $this->getJson(route('customer.qris.status', ['kode' => $kode]))
            ->assertForbidden()->assertJson(['ok' => false]);
        $pelangganLain = DB::table('pelanggan')->insertGetId(['nama_pelanggan' => 'Pelanggan Lain']);
        $this->withSession([
            'sbl_pelanggan_id' => $pelangganLain,
            'sbl_nama' => 'Pelanggan Lain',
            'sbl_tipe' => 'dine-in',
        ]);
        $this->getJson(route('customer.qris.status', ['kode' => $kode]))
            ->assertNotFound()->assertJson(['ok' => false]);
        $this->postJson(route('customer.qris.cancel', ['kode' => $kode]))
            ->assertNotFound()->assertJson(['ok' => false]);

        // Kasir memverifikasi lunas (wajib); status polling memberi redirect ke konfirmasi.
        $this->withSession($sesiPelanggan);
        $this->kasir(1)->post(route('kasir.lunas', $pesanan->id))->assertRedirect();
        $pesanan->refresh();
        $this->assertSame('lunas', $pesanan->status_pembayaran);
        $this->assertNotNull($pesanan->qris_dikonfirmasi_pada);

        $this->getJson(route('customer.qris.status', ['kode' => $kode]))
            ->assertOk()
            ->assertJson([
                'ok' => true,
                'status_pembayaran' => 'lunas',
                'redirect_url' => route('customer.success', ['kode' => $kode]),
            ]);

        // Redirect otomatis ke halaman konfirmasi; omzet lunas dihitung satu kali.
        $this->get(route('customer.qris', ['kode' => $kode]))
            ->assertRedirect(route('customer.success', ['kode' => $kode]));
        $this->get(route('customer.success', ['kode' => $kode]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Success')
                ->where('pesanan.status_pembayaran', 'lunas'));

        $omzetSebelum = \App\Support\OmzetReport::ringkasan()['hari_ini']['omzet'];
        $this->assertSame(1, \App\Support\OmzetReport::ringkasan()['hari_ini']['transaksi']);
        $this->assertEquals($pesanan->tot_harga, $omzetSebelum);
    }

    public function test_e2e_qris_batal_memulihkan_stok_sekali_dan_ubah_ke_tunai(): void
    {
        QrisKasir::create([
            'merchant_label' => 'Seblak QRIS E2E',
            'foto' => '/uploads/qris/e2e.png',
            'aktif' => true,
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);

        $stokAwal = (int) MenuItem::find(1)->stok;
        $this->startCustomer('Pelanggan Batal');
        $kode = $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 2]],
            'level' => 0,
            'metode_bayar' => 'qris',
        ])->assertCreated()->json('kode');

        $this->assertSame($stokAwal - 2, (int) MenuItem::find(1)->stok);
        // Retry/refresh pembatalan tidak boleh memulihkan stok dua kali.
        $this->postJson(route('customer.qris.cancel', ['kode' => $kode]))
            ->assertOk()->assertJson(['ok' => true]);
        $this->postJson(route('customer.qris.cancel', ['kode' => $kode]))
            ->assertOk()->assertJson(['ok' => true]);
        $this->assertSame($stokAwal, (int) MenuItem::find(1)->stok);
        $this->assertSame('batal', Pesanan::where('kode', $kode)->value('status_pembayaran'));

        // Pesanan baru: ubah metode QRIS -> Bayar di Kasir tanpa mengubah stok.
        $kode2 = $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 3]],
            'level' => 0,
            'metode_bayar' => 'qris',
        ])->assertCreated()->json('kode');
        $this->assertSame($stokAwal - 3, (int) MenuItem::find(1)->stok);

        $this->postJson(route('customer.qris.to_cash', ['kode' => $kode2]))
            ->assertOk()
            ->assertJson([
                'ok' => true,
                'redirect_url' => route('customer.success', ['kode' => $kode2]),
            ]);
        $this->assertSame('tunai', Pesanan::where('kode', $kode2)->value('metode_bayar'));
        $this->assertSame('pending', Pesanan::where('kode', $kode2)->value('status_pembayaran'));
        $this->assertSame($stokAwal - 3, (int) MenuItem::find(1)->stok);
    }

    public function test_e2e_filter_bagian_status_pencarian_dan_resign_tanpa_menghapus_snapshot(): void
    {
        $dapur = DB::table('bagian')->whereRaw('LOWER(nama) = ?', ['dapur'])->value('id');
        $kasirBagian = DB::table('bagian')->whereRaw('LOWER(nama) = ?', ['kasir'])->value('id');

        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Ibu Dapur', 'kode_karyawan' => 'KRY-DAPUR', 'bagian_id' => $dapur,
        ])->assertSessionHas('ok');
        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Kasir Dua', 'username' => 'kasirdua', 'bagian_id' => $kasirBagian,
        ])->assertSessionHas('ok');

        $dapurId = DB::table('kasir')->where('nama_kasir', 'Ibu Dapur')->value('id');
        $kasirId = DB::table('kasir')->where('nama_kasir', 'Kasir Dua')->value('id');

        // Buat transaksi dengan snapshot staf lama agar diuji tidak berubah saat resign.
        $idPelanggan = DB::table('pelanggan')->insertGetId([
            'nama_pelanggan' => 'Pelanggan Snapshot',
        ]);
        DB::table('pesanan')->insert([
            'kode' => 'SBL-20261229-9999',
            'id_pelanggan' => $idPelanggan,
            'nama_pelanggan' => 'Snapshot Test',
            'jumlah_orang' => 1,
            'tipe' => 'dine-in',
            'metode_bayar' => 'tunai',
            'tot_harga' => 10000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'selesai',
            'id_kasir' => $kasirId,
            'approved_by_type' => 'kasir',
            'approved_by_id' => $kasirId,
            'approved_by_name' => 'Kasir Dua',
            'approved_at' => now(),
            'dibuat_pada' => now(),
        ]);

        $this->admin()->get(route('owner.karyawan', ['bagian_id' => $dapur, 'status' => 'aktif', 'q' => 'KRY-DAPUR']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Owner/Karyawan')
                ->where('filter.bagian_id', (string) $dapur)
                ->where('filter.status', 'aktif')
                ->where('filter.q', 'KRY-DAPUR')
                ->has('karyawan', 1)
                ->where('karyawan.0.nama', 'Ibu Dapur')
                ->where('karyawan.0.bagian_nama', 'Dapur'));

        // Nonaktif/resign dengan tanggal + alasan; akses login kasir dicabut atomik.
        $this->admin()->post(route('owner.karyawan.toggle', ['table' => 'kasir', 'id' => $kasirId]), [
            'tanggal_resign' => '2026-12-20',
            'alasan_resign' => 'Pindah domisili',
        ])->assertSessionHas('ok');

        $row = DB::table('kasir')->where('id', $kasirId)->firstOrFail();
        $this->assertFalse((bool) $row->aktif);
        $this->assertSame('2026-12-20', $row->tanggal_resign);
        $this->assertSame('Pindah domisili', $row->alasan_resign);
        $this->post(route('staff.login.post'), ['username' => 'kasirdua', 'password' => '12345678'])
            ->assertSessionHasErrors('username');
        $this->assertSame('Kasir Dua', DB::table('pesanan')->where('kode', 'SBL-20261229-9999')->value('approved_by_name'));

        $this->admin()->get(route('owner.karyawan', ['status' => 'nonaktif']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('karyawan', 1)
                ->where('karyawan.0.tanggal_resign', '2026-12-20')
                ->where('karyawan.0.alasan_resign', 'Pindah domisili'));

        // Reaktivasi mengosongkan data resign; riwayat tetap utuh.
        $this->admin()->post(route('owner.karyawan.toggle', ['table' => 'kasir', 'id' => $kasirId]))
            ->assertSessionHas('ok');
        $aktifKembali = DB::table('kasir')->where('id', $kasirId)->firstOrFail();
        $this->assertTrue((bool) $aktifKembali->aktif);
        $this->assertNull($aktifKembali->tanggal_resign);
        $this->assertNull($aktifKembali->alasan_resign);
        $this->assertSame('Kasir Dua', DB::table('pesanan')->where('kode', 'SBL-20261229-9999')->value('approved_by_name'));
    }

    private function startCustomer(string $nama): void
    {
        $this->post(route('customer.start'), [
            'nama_panggilan' => $nama,
            'orang' => [$nama],
            'tipe' => 'dine-in',
            'meja' => 1,
        ])->assertRedirect(route('customer.menu'));
    }

    private function admin(): static
    {
        return $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'admin', 'nama' => 'Admin Utama', 'table' => 'pengguna'],
        ]);
    }

    private function kasir(int $id): static
    {
        return $this->withSession([
            'sbl_staf' => ['id' => $id, 'role' => 'kasir', 'nama' => 'Kasir Utama', 'table' => 'kasir'],
        ]);
    }
}

