<?php

namespace Tests\Feature;

use App\Models\Bagian;
use App\Models\Kategori;
use App\Models\Meja;
use App\Models\MenuItem;
use App\Models\Pelanggan;
use App\Models\Pesanan;
use App\Models\PesananDetail;
use App\Support\OmzetReport;
use Database\Seeders\SyntheticDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class BackendHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
        Cache::flush();
        config(['telemetry.enabled' => false]);
    }

    public function test_checkout_menyimpan_snapshot_dan_memotong_stok_secara_atomik(): void
    {
        $item = MenuItem::findOrFail(1);
        $stokAwal = (int) $item->stok;

        $this->startCustomer();
        $res = $this->postJson(route('customer.order.store'), [
            'orang' => [[
                'nama' => 'Rani',
                'level' => 2,
                'jenis_seblak' => 'nyemek',
                'items' => [['id' => 1, 'qty' => 3, 'catatan' => 'tanpa sayur']],
            ]],
            'catatan' => 'Meja uji',
        ])->assertCreated()->assertJson(['ok' => true]);

        $pesanan = Pesanan::with('details', 'racikan')->firstOrFail();
        $detail = $pesanan->details->first();

        $this->assertSame($stokAwal - 3, (int) $item->fresh()->stok);
        $this->assertSame('Sawi Pakcoy', $detail->nama_barang);
        $this->assertSame(2000.0, (float) $detail->harga_satuan);
        $this->assertSame(6000.0, (float) $detail->subtotal);
        $this->assertSame('Rani', $pesanan->racikan->first()->nama_orang);
        $this->assertSame(2, (int) $pesanan->racikan->first()->level);
        $this->assertSame('nyemek', $pesanan->racikan->first()->jenis_seblak);
        $this->assertSame(6000.0, (float) $pesanan->tot_harga);
        $this->assertSame($res->json('kode'), $pesanan->kode);
    }

    public function test_stok_habis_menolak_checkout_dengan_409_tanpa_mengubah_data(): void
    {
        MenuItem::where('id', 1)->update(['stok' => 1, 'aktif' => true]);

        $this->startCustomer();
        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
        ])->assertCreated();

        $this->assertSame(0, (int) MenuItem::find(1)->stok);
        $this->assertFalse((bool) MenuItem::find(1)->aktif);

        // Checkout kedua bersamaan/setelah stok habis wajib ditolak jelas.
        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
        ])->assertStatus(409)->assertJson(['ok' => false, 'kode' => 'stok_habis']);

        $this->assertDatabaseCount('pesanan', 1);
        $this->assertSame(0, (int) MenuItem::find(1)->stok);
    }

    public function test_checkout_gagal_sebagian_di_rollback_penuh(): void
    {
        MenuItem::where('id', 1)->update(['stok' => 5, 'aktif' => true]);
        MenuItem::where('id', 2)->update(['stok' => 0, 'aktif' => true]);

        $this->startCustomer();
        $this->postJson(route('customer.order.store'), [
            'items' => [
                ['id' => 1, 'qty' => 2],
                ['id' => 2, 'qty' => 1],
            ],
            'level' => 0,
        ])->assertStatus(409)->assertJson(['ok' => false, 'kode' => 'stok_habis']);

        // Stok item pertama tidak boleh terpotong sebagian.
        $this->assertSame(5, (int) MenuItem::find(1)->stok);
        $this->assertDatabaseCount('pesanan', 0);
        $this->assertDatabaseCount('pesanan_detail', 0);
        $this->assertDatabaseCount('pesanan_racikan', 0);
    }

    public function test_dua_pelanggan_berebut_stok_terakhir_tidak_oversell(): void
    {
        MenuItem::where('id', 1)->update(['stok' => 1, 'aktif' => true]);

        $this->startCustomer(meja: 1);
        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
        ])->assertCreated()->assertJson(['ok' => true]);

        // Pelanggan lain (sesi terpisah) mencoba item terakhir yang sama.
        $this->flushSession();
        $this->startCustomer(meja: 2);
        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
        ])->assertStatus(409)->assertJson(['ok' => false, 'kode' => 'stok_habis']);

        $this->assertDatabaseCount('pesanan', 1);
        $this->assertSame(0, (int) MenuItem::find(1)->stok);
        $this->assertFalse((bool) MenuItem::find(1)->aktif);
    }

    public function test_edit_dan_batal_pesanan_mengembalikan_stok_bersih(): void
    {
        MenuItem::where('id', 1)->update(['stok' => 10, 'aktif' => true]);
        MenuItem::where('id', 2)->update(['stok' => 10, 'aktif' => true]);

        $this->startCustomer();
        $kode = $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 3]],
            'level' => 0,
        ])->assertCreated()->json('kode');
        $this->assertSame(7, (int) MenuItem::find(1)->stok);

        // Edit kuantitas: delta -2 harus mengembalikan 2 stok.
        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
            'edit_kode' => $kode,
        ])->assertOk()->assertJson(['ok' => true, 'edit' => true]);
        $this->assertSame(9, (int) MenuItem::find(1)->stok);

        // Edit mengganti item: item lama kembali penuh, item baru terpotong.
        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 2, 'qty' => 2]],
            'level' => 1,
            'edit_kode' => $kode,
        ])->assertOk();
        $this->assertSame(10, (int) MenuItem::find(1)->stok);
        $this->assertSame(8, (int) MenuItem::find(2)->stok);

        $pesanan = Pesanan::where('kode', $kode)->firstOrFail();
        $this->withSession($this->sesi('kasir', 1))
            ->post(route('kasir.batal', $pesanan->id))
            ->assertSessionHas('ok');

        $this->assertSame(10, (int) MenuItem::find(2)->stok);
        $this->assertSame('batal', $pesanan->fresh()->status_pembayaran);
    }

    public function test_kunci_qr_meja_nonaktif_menolak_checkout_dengan_409(): void
    {
        // Masuk lewat tautan QR meja 2 agar kunci sesi sbl_tipe_locked/sbl_meja_locked aktif.
        $this->get(route('customer.index', ['meja' => 2]))->assertOk();
        $this->post(route('customer.start'), [
            'nama' => 'Pelanggan QR',
            'tipe' => 'dine-in',
        ])->assertRedirect(route('customer.menu'));
        $this->assertSame(2, session('sbl_meja_locked'));

        Meja::where('nomor_meja', 2)->update(['aktif' => 0]);

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
        ])->assertStatus(409)->assertJson(['ok' => false, 'kode' => 'qr_lock_conflict']);

        $this->assertDatabaseCount('pesanan', 0);
    }

    public function test_input_berbahaya_checkout_ditolak_validasi(): void
    {
        $this->startCustomer();

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
            'tot_harga' => 1,
            'status_pembayaran' => 'lunas',
        ])->assertStatus(422)->assertJsonValidationErrors('payload');

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 999999, 'qty' => 1]],
            'level' => 0,
        ])->assertStatus(422);

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 99,
        ])->assertStatus(422);

        $this->assertDatabaseCount('pesanan', 0);
    }

    public function test_snapshot_lunas_dan_omzet_tidak_berubah_setelah_mutasi_master(): void
    {
        $this->startCustomer();
        $this->postJson(route('customer.order.store'), [
            'orang' => [[
                'nama' => 'Pembeli Snapshot',
                'level' => 1,
                'jenis_seblak' => 'kuah_banyak',
                'items' => [['id' => 1, 'qty' => 2]],
            ]],
        ])->assertCreated();

        $pesanan = Pesanan::with('details')->firstOrFail();
        $kasirId = DB::table('kasir')->where('username', 'kasir')->value('id');

        $this->withSession($this->sesi('kasir', $kasirId))
            ->post(route('kasir.lunas', $pesanan->id))
            ->assertSessionHas('ok');

        $pesanan->refresh();
        $omzetAwal = (float) OmzetReport::harian(now())['omzet'];
        $this->assertSame((float) $pesanan->tot_harga, $omzetAwal);
        $this->assertSame('Kasir Utama', $pesanan->approved_by_name);
        $this->assertSame($kasirId, (int) $pesanan->approved_by_id);

        // 1) Ubah nama & harga topping dari /stok.
        $item = MenuItem::findOrFail(1);
        $this->admin()->put(route('stok.menu.update', $item->id), [
            'id_kategori' => $item->id_kategori,
            'nama' => 'Nama Baru Setelah Lunas',
            'harga_satuan' => 99999,
            'stok' => 10,
            'satuan' => 'porsi',
        ])->assertSessionHas('ok');

        // 2) Reorder kategori.
        $ids = Kategori::orderBy('urutan')->pluck('id')->reverse()->values()->all();
        $this->admin()->post(route('stok.kategori.reorder'), ['ids' => $ids])->assertSessionHas('ok');

        // 3) Hapus karyawan kasir penyetuju.
        $this->admin()->delete(route('owner.karyawan.destroy', ['table' => 'kasir', 'id' => $kasirId]))
            ->assertSessionHas('ok');

        // 4) Baris lama dengan kolom rasa tetap dihitung dalam omzet historis.
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Lama', 'id_meja' => null]);
        $legacyId = DB::table('pesanan')->insertGetId([
            'kode' => 'SBL-LAMA-1',
            'id_pelanggan' => $pelanggan->id,
            'nama_pelanggan' => 'Pelanggan Lama',
            'jumlah_orang' => 1,
            'tipe' => 'dine-in',
            'no_meja' => 1,
            'metode_bayar' => 'tunai',
            'rasa' => 'Pedas Manis',
            'level' => 1,
            'jenis_seblak' => null,
            'harga_subtotal' => 12000,
            'harga_kuah' => 0,
            'surcharge_level' => 0,
            'tot_harga' => 12000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);

        $detail = PesananDetail::where('id_pesanan', $pesanan->id)->firstOrFail();
        $this->assertSame('Sawi Pakcoy', $detail->nama_barang);
        $this->assertSame(2000.0, (float) $detail->harga_satuan);
        $this->assertSame(4000.0, (float) $pesanan->fresh()->tot_harga);
        $this->assertSame('Kasir Utama', $pesanan->fresh()->approved_by_name);
        $this->assertSame($kasirId, (int) $pesanan->fresh()->approved_by_id);
        $this->assertNull($pesanan->fresh()->id_kasir);

        $ringkasanHariIni = OmzetReport::harian(now());
        $this->assertSame($omzetAwal + 12000.0, (float) $ringkasanHariIni['omzet']);
        $this->assertSame(2, (int) $ringkasanHariIni['transaksi']); // pesanan lunas + baris lama

        $terlaris = OmzetReport::itemTerlaris(now()->startOfDay(), now()->endOfDay(), 5);
        $this->assertTrue($terlaris->contains(fn ($row) => $row['nama_barang'] === 'Sawi Pakcoy' && (float) $row['omzet'] === 4000.0));
        $this->assertDatabaseHas('pesanan', ['id' => $legacyId, 'rasa' => 'Pedas Manis']);
    }

    public function test_otorisasi_server_side_menolak_peran_tidak_berhak(): void
    {
        // Guest JSON -> 401 JSON, bukan redirect halaman.
        $this->getJson(route('omzet.index'))->assertStatus(401)->assertJson(['ok' => false]);
        $this->getJson(route('owner.karyawan'))->assertStatus(401);

        // Kasir bukan admin pada endpoint admin.
        $this->withSession($this->sesi('kasir', 1))
            ->getJson(route('owner.karyawan'))
            ->assertStatus(403);

        $this->withSession($this->sesi('kasir', 1))
            ->postJson(route('owner.karyawan.store'), ['nama' => 'X'])
            ->assertStatus(403);

        // Kasir tetap dapat reorder kategori, tetapi payload invalid ditolak 422.
        $this->withSession($this->sesi('kasir', 1))
            ->post(route('stok.kategori.reorder'), ['ids' => [1, 2, 3, 4, 5, 6]])
            ->assertSessionHas('ok');

        $this->withSession($this->sesi('kasir', 1))
            ->postJson(route('stok.kategori.reorder'), ['ids' => [9999]])
            ->assertStatus(422);

        // Endpoint admin dengan sesi admin sah tetap berjalan.
        $this->admin()->get(route('owner.karyawan'))->assertOk();
    }

    public function test_rate_limit_login_staff_aktif(): void
    {
        Cache::flush();
        for ($i = 0; $i < 6; $i++) {
            $this->from(route('staff.login'))
                ->post(route('staff.login.post'), ['username' => 'tidak_ada', 'password' => 'salah'])
                ->assertRedirect();
        }

        $this->from(route('staff.login'))
            ->post(route('staff.login.post'), ['username' => 'tidak_ada', 'password' => 'salah'])
            ->assertStatus(429);
    }

    public function test_pencabutan_karyawan_atomik_dan_sesi_lama_ditolak_saat_strict(): void
    {
        config(['seblak.strict_session_check' => true]);

        $bagianKasir = Bagian::whereRaw('LOWER(nama) = ?', ['kasir'])->value('id');
        $bagianDapur = Bagian::whereRaw('LOWER(nama) = ?', ['dapur'])->value('id');

        $admin = ['id' => 1, 'role' => 'admin', 'nama' => 'Admin Utama', 'table' => 'pengguna'];
        $this->withSession(['sbl_staf' => $admin])
            ->post(route('owner.karyawan.store'), [
                'nama' => 'Kasir Dicabut',
                'username' => 'dicabut',
                'bagian_id' => $bagianKasir,
            ])->assertSessionHas('ok');

        $karyawan = DB::table('kasir')->where('username', 'dicabut')->firstOrFail();
        $sesiKasir = ['id' => (int) $karyawan->id, 'role' => 'kasir', 'nama' => 'Kasir Dicabut', 'table' => 'kasir'];

        // Sesi sah yang tersimpan di DB boleh mengakses /kasir.
        $this->withSession(['sbl_staf' => $sesiKasir])->get(route('kasir.index'))->assertOk();

        // Pindah ke non-Kasir: akun login dicabut dan identitas sesi pada request
        // admin dihapus dalam transaksi yang sama.
        $response = $this->withSession([
            'sbl_staf' => $admin,
            'sbl_staf_peran' => ['admin' => $admin, 'kasir' => $sesiKasir],
        ])->post(route('owner.karyawan.update', ['table' => 'kasir', 'id' => $karyawan->id]), [
            'nama' => 'Kasir Dicabut',
            'bagian_id' => $bagianDapur,
        ]);
        $response->assertSessionHas('ok');
        $response->assertSessionHas('sbl_staf_peran', fn ($peran) => ! isset($peran['kasir']));

        $row = DB::table('kasir')->where('id', $karyawan->id)->firstOrFail();
        $this->assertNull($row->username);
        $this->assertNull($row->password);

        // Simulasikan perangkat kasir lain dengan cookie lama yang hanya membawa
        // identitas kasir (tanpa sisa sesi admin dari request sebelumnya).
        $this->flushSession();
        $this->withSession(['sbl_staf' => $sesiKasir])
            ->getJson(route('kasir.index'))
            ->assertStatus(401);

        // Penghapusan karyawan juga mencabut sesi lama.
        $this->flushSession();
        $this->withSession(['sbl_staf' => $admin])
            ->delete(route('owner.karyawan.destroy', ['table' => 'kasir', 'id' => $karyawan->id]))
            ->assertSessionHas('ok');

        $this->flushSession();
        $this->withSession(['sbl_staf' => $sesiKasir])
            ->getJson(route('kasir.index'))
            ->assertStatus(401);
    }

    public function test_telemetri_opt_in_export_json_dan_csv_tanpa_data_sensitif(): void
    {
        $dir = storage_path('framework/testing');
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $logPath = $dir.'/telemetry-'.uniqid().'.log';
        $jsonOut = $dir.'/telemetry-'.uniqid().'.json';
        $csvOut = $dir.'/telemetry-'.uniqid().'.csv';

        try {
            // Nonaktif bawaan: tidak ada file log yang dibuat.
            config(['telemetry.enabled' => false, 'telemetry.path' => $logPath]);
            $this->getJson(route('api.menu'))->assertOk();
            $this->assertFileDoesNotExist($logPath);

            // Aktifkan via config/env.
            config(['telemetry.enabled' => true]);

            $this->startCustomer();
            MenuItem::where('id', 1)->update(['stok' => 0, 'aktif' => true]);

            // Konflik stok checkout (409) tercatat.
            $this->postJson(route('customer.order.store'), [
                'items' => [['id' => 1, 'qty' => 1]],
                'level' => 0,
            ])->assertStatus(409);

            // Polling katalog: perubahan lalu empty (versi sama).
            $versi = $this->withHeaders(['X-Sbl-Poll' => '1', 'X-Sbl-Versi' => 'versi-lama'])
                ->getJson(route('api.menu'))
                ->assertOk()
                ->json('versi');

            $this->withHeaders(['X-Sbl-Poll' => '1', 'X-Sbl-Versi' => $versi, 'X-Sbl-Retry' => '1'])
                ->getJson(route('api.menu'))
                ->assertOk();

            // Event klien (poll gagal / retry) tervalidasi whitelist.
            $this->postJson(route('api.telemetry'), [
                'event' => 'poll_fail',
                'surface' => 'menu_katalog',
                'status' => 0,
                'attempt' => 2,
            ])->assertStatus(202);
            $this->postJson(route('api.telemetry'), [
                'event' => 'checkout_fail',
                'surface' => 'checkout',
                'status' => 0,
                'attempt' => 2,
                'kode' => 'network',
            ])->assertStatus(202);
            $this->postJson(route('api.telemetry'), [
                'event' => 'bebas',
                'surface' => 'menu_katalog',
            ])->assertStatus(422);

            // Login dengan kata sandi asli tidak boleh membocorkan kredensial.
            $this->post(route('staff.login.post'), [
                'username' => 'admin',
                'password' => 'admin123',
            ]);

            $this->assertFileExists($logPath);
            $content = (string) file_get_contents($logPath);
            $this->assertStringNotContainsString('admin123', $content);
            $this->assertStringNotContainsString('kasir123', $content);
            $this->assertStringNotContainsString('password', $content);
            $this->assertStringContainsString('"latency_ms"', $content);

            $lines = array_values(array_filter(array_map('trim', explode("\n", $content))));
            $records = array_map(fn ($l) => json_decode($l, true), $lines);
            $this->assertNotEmpty($records);
            $this->assertTrue(collect($records)->every(fn ($r) => is_array($r) && isset($r['event'], $r['ts'])));

            $http = collect($records)->where('event', 'http.request');
            $menuPoll = $http->first(fn ($r) => ($r['route'] ?? null) === 'api.menu' && ($r['outcome'] ?? null) === 'empty');
            $this->assertNotNull($menuPoll);
            $this->assertTrue((bool) $menuPoll['poll']);
            $this->assertSame('katalog_poll', $menuPoll['poll_mode']);
            $this->assertTrue((bool) $menuPoll['retry']);

            $checkoutConflict = $http->first(fn ($r) => ($r['route'] ?? null) === 'customer.order.store' && ($r['outcome'] ?? null) === 'conflict');
            $this->assertNotNull($checkoutConflict);
            $this->assertSame('checkout', $checkoutConflict['surface']);

            $this->assertNotNull(collect($records)->first(fn ($r) => ($r['event'] ?? null) === 'checkout.stock_exhausted'));
            $this->assertNotNull(collect($records)->first(fn ($r) => ($r['event'] ?? null) === 'client.poll_fail'));

            Artisan::call('seblak:telemetry-export', ['--format' => 'json', '--out' => $jsonOut]);
            $summary = json_decode((string) file_get_contents($jsonOut), true);
            $this->assertIsArray($summary);
            $this->assertGreaterThan(0, $summary['total_records']);
            $this->assertGreaterThan(0, $summary['http']['requests']);
            $this->assertGreaterThanOrEqual(2, $summary['http']['polling']['requests']);
            $this->assertArrayHasKey('empty', $summary['http']['polling']['outcomes']);
            $this->assertGreaterThanOrEqual(1, $summary['checkout']['stock_exhausted']);
            $this->assertGreaterThanOrEqual(1, $summary['checkout']['failed']);

            Artisan::call('seblak:telemetry-export', ['--format' => 'csv', '--out' => $csvOut]);
            $csv = (string) file_get_contents($csvOut);
            $this->assertStringContainsString('category,metric,key,count', $csv);
            $this->assertStringContainsString('checkout,stock_exhausted', $csv);
            $this->assertStringContainsString('http,polling_requests', $csv);
        } finally {
            foreach ([$logPath, $jsonOut, $csvOut] as $f) {
                if (is_file($f)) {
                    @unlink($f);
                }
            }
        }
    }

    public function test_seeder_dan_factory_sintetis_terisolasi_dan_idempoten(): void
    {
        // Data non-sintetis yang sudah ada tidak boleh tersentuh.
        $this->startCustomer();
        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'level' => 0,
        ])->assertCreated();
        $nonSintetis = Pesanan::firstOrFail()->id;

        $this->assertStringStartsWith('Pelanggan Uji ', Pelanggan::factory()->create()->nama_pelanggan);
        $this->assertStringStartsWith('SBL-UJI-', Pesanan::factory()->lunas()->create()->kode);

        Artisan::call('db:seed', ['--class' => SyntheticDataSeeder::class, '--force' => true]);
        $jumlah = Pesanan::where('kode', 'like', 'SBL-UJI-%')->count();
        $this->assertSame(60, $jumlah);

        // Jalankan ulang: hanya data sintetis diganti, jumlah tetap 60.
        Artisan::call('db:seed', ['--class' => SyntheticDataSeeder::class, '--force' => true]);
        $this->assertSame(60, Pesanan::where('kode', 'like', 'SBL-UJI-%')->count());
        $this->assertDatabaseHas('pesanan', ['id' => $nonSintetis]);
        $this->assertTrue(Pesanan::where('kode', 'like', 'SBL-UJI-%')->where('status_pembayaran', 'pending')->exists());
        $this->assertTrue(Pesanan::where('kode', 'like', 'SBL-UJI-%')->where('status_pembayaran', 'lunas')->exists());
    }

    private function startCustomer(int $meja = 1, string $tipe = 'dine-in'): void
    {
        $this->post(route('customer.start'), [
            'nama' => 'Pelanggan Uji',
            'tipe' => $tipe,
            'meja' => $meja,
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

    private function admin(): static
    {
        return $this->withSession($this->sesi('admin', 1));
    }
}
