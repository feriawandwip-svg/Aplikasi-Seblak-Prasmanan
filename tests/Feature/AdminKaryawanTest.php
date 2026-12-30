<?php

namespace Tests\Feature;

use App\Models\Bagian;
use App\Models\Pelanggan;
use App\Models\Pesanan;
use App\Models\RiwayatSistem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminKaryawanTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_migration_maps_existing_pemilik_accounts_to_admin_without_changing_credentials(): void
    {
        $hash = Hash::make('pemilik123');
        DB::table('pengguna')->insert([
            'nama' => 'Pemilik Lama',
            'username' => 'legacyowner',
            'password' => $hash,
            'role' => 'pemilik',
        ]);

        $migrasi = require database_path('migrations/2026_12_23_000000_merge_pemilik_into_admin.php');
        $migrasi->up();

        $row = DB::table('pengguna')->where('username', 'legacyowner')->firstOrFail();
        $this->assertSame('admin', $row->role);
        $this->assertSame('Pemilik Lama', $row->nama);
        $this->assertSame($hash, $row->password);

        $this->post(route('staff.login.post'), ['username' => 'legacyowner', 'password' => 'pemilik123'])
            ->assertRedirect(route('kasir.index'))
            ->assertSessionHas('sbl_staf', fn ($staf) => $staf['role'] === 'admin');

        $this->get(route('owner.karyawan'))->assertOk();
    }

    public function test_manajemen_karyawan_and_history_are_admin_only(): void
    {
        $this->kasir(1, 'Kasir Utama')
            ->get(route('owner.karyawan'))
            ->assertRedirect(route('kasir.index'));
        $this->kasir(1, 'Kasir Utama')
            ->get(route('owner.history'))
            ->assertRedirect(route('kasir.index'));

        $this->admin()
            ->get(route('owner.karyawan'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Owner/Karyawan')
                ->where('kata_sandi_awal', '12345678')
                ->has('karyawan'));

        $this->admin()
            ->get(route('owner.history'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Staff/Owner/History'));
    }

    public function test_admin_creates_karyawan_with_automatic_kasir_login_and_default_password(): void
    {
        $bagian = Bagian::firstOrFail();

        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Dina Kartika',
            'username' => 'dina',
            'kontak' => '081234567890',
            'alamat' => 'Jl. Pedas No. 7',
            'catatan' => 'Kontak darurat: 081111',
            'tanggal_masuk' => '2026-12-01',
            'bagian_id' => $bagian->id,
            'kode_karyawan' => 'KR-101',
        ])->assertSessionHas('ok');

        $karyawan = DB::table('kasir')->where('username', 'dina')->firstOrFail();
        $this->assertSame('Dina Kartika', $karyawan->nama_kasir);
        $this->assertSame('081234567890', $karyawan->kontak);
        $this->assertSame('Jl. Pedas No. 7', $karyawan->alamat);
        $this->assertSame('Kontak darurat: 081111', $karyawan->catatan);
        $this->assertSame('2026-12-01', $karyawan->tanggal_masuk);
        $this->assertSame($bagian->id, (int) $karyawan->bagian_id);
        $this->assertSame('KR-101', $karyawan->kode_karyawan);
        $this->assertTrue((bool) $karyawan->aktif);
        $this->assertTrue(Hash::check('12345678', $karyawan->password));

        $this->post(route('staff.logout'));
        $this->post(route('staff.login.post'), ['username' => 'dina', 'password' => '12345678'])
            ->assertRedirect(route('kasir.index'))
            ->assertSessionHas('sbl_staf', fn ($staf) => $staf['role'] === 'kasir' && $staf['nama'] === 'Dina Kartika');

        // Karyawan baru hanya mendapat akses kasir, bukan manajemen admin.
        $this->get(route('owner.karyawan'))->assertRedirect(route('kasir.index'));
        $this->get(route('staff.password'))->assertOk();
    }

    public function test_username_karyawan_wajib_unik_di_semua_akun(): void
    {
        $bagianKasir = Bagian::whereRaw('LOWER(nama) = ?', ['kasir'])->value('id');

        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Admin Kembar', 'username' => 'admin', 'bagian_id' => $bagianKasir,
        ])->assertSessionHasErrors('username');

        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Kasir Kembar', 'username' => 'kasir', 'bagian_id' => $bagianKasir,
        ])->assertSessionHasErrors('username');

        $this->assertDatabaseMissing('kasir', ['username' => 'admin']);
        $this->assertSame(1, DB::table('kasir')->where('username', 'kasir')->count());
        $this->assertSame('Kasir Utama', DB::table('kasir')->where('username', 'kasir')->value('nama_kasir'));
    }

    public function test_non_kasir_karyawan_tidak_memerlukan_username_dan_tidak_dibuatkan_akun_login(): void
    {
        $bagianDapur = Bagian::whereRaw('LOWER(nama) = ?', ['dapur'])->value('id');

        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Dewi Dapur',
            'bagian_id' => $bagianDapur,
            'username' => 'harus_diabaikan',
            'kontak' => '08001',
        ])->assertSessionHas('ok');

        $karyawan = DB::table('kasir')->where('nama_kasir', 'Dewi Dapur')->firstOrFail();
        $this->assertNull($karyawan->username);
        $this->assertNull($karyawan->password);
        $this->assertSame((int) $bagianDapur, (int) $karyawan->bagian_id);

        // Tidak bisa login karena memang tidak punya akun.
        $this->from(route('staff.login'))
            ->post(route('staff.login.post'), ['username' => 'harus_diabaikan', 'password' => '12345678'])
            ->assertSessionHasErrors('username');
    }

    public function test_memindahkan_karyawan_kasir_ke_non_kasir_mencabut_akun_login_dengan_aman(): void
    {
        $bagianKasir = Bagian::whereRaw('LOWER(nama) = ?', ['kasir'])->value('id');
        $bagianDapur = Bagian::whereRaw('LOWER(nama) = ?', ['dapur'])->value('id');

        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Rina Pindah',
            'username' => 'rina',
            'bagian_id' => $bagianKasir,
        ])->assertSessionHas('ok');

        $karyawan = DB::table('kasir')->where('username', 'rina')->firstOrFail();
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Rina', 'id_meja' => null]);
        $pesanan = Pesanan::create([
            'kode' => 'SBL-RINA-1',
            'id_pelanggan' => $pelanggan->id,
            'nama_pelanggan' => $pelanggan->nama_pelanggan,
            'tipe' => 'dine-in',
            'no_meja' => 1,
            'metode_bayar' => 'tunai',
            'id_kasir' => $karyawan->id,
            'level' => 0,
            'tot_harga' => 15000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disetujui_kasir',
            'approved_by_type' => 'kasir',
            'approved_by_id' => $karyawan->id,
            'approved_by_name' => 'Rina Pindah',
            'approved_at' => now(),
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);

        $this->admin()->post(route('owner.karyawan.update', ['table' => 'kasir', 'id' => $karyawan->id]), [
            'nama' => 'Rina Pindah',
            'bagian_id' => $bagianDapur,
            'username' => 'rina_harus_kosong',
            'aktif' => true,
        ])->assertSessionHas('ok');

        $setelah = DB::table('kasir')->where('id', $karyawan->id)->firstOrFail();
        $this->assertNull($setelah->username);
        $this->assertNull($setelah->password);
        $this->assertSame((int) $bagianDapur, (int) $setelah->bagian_id);

        // Snapshot riwayat persetujuan tetap aman.
        $this->assertSame('Rina Pindah', $pesanan->fresh()->approved_by_name);
        $this->assertSame($karyawan->id, $pesanan->fresh()->approved_by_id);

        $this->from(route('staff.login'))
            ->post(route('staff.login.post'), ['username' => 'rina', 'password' => '12345678'])
            ->assertSessionHasErrors('username');
    }

    public function test_memindahkan_non_kasir_ke_kasir_mewajibkan_username_dan_membuat_akun_default(): void
    {
        $bagianKasir = Bagian::whereRaw('LOWER(nama) = ?', ['kasir'])->value('id');
        $bagianPelayan = Bagian::whereRaw('LOWER(nama) = ?', ['pelayanan'])->value('id');

        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Tono Pelayan',
            'bagian_id' => $bagianPelayan,
        ])->assertSessionHas('ok');

        $karyawan = DB::table('kasir')->where('nama_kasir', 'Tono Pelayan')->firstOrFail();
        $this->assertNull($karyawan->username);

        // Pindah ke Kasir tanpa username harus gagal.
        $this->admin()->from(route('owner.karyawan'))->post(route('owner.karyawan.update', ['table' => 'kasir', 'id' => $karyawan->id]), [
            'nama' => 'Tono Pelayan',
            'bagian_id' => $bagianKasir,
            'username' => '',
        ])->assertSessionHasErrors('username');

        $this->admin()->post(route('owner.karyawan.update', ['table' => 'kasir', 'id' => $karyawan->id]), [
            'nama' => 'Tono Pelayan',
            'bagian_id' => $bagianKasir,
            'username' => 'tono',
            'aktif' => true,
        ])->assertSessionHas('ok');

        $setelah = DB::table('kasir')->where('id', $karyawan->id)->firstOrFail();
        $this->assertSame('tono', $setelah->username);
        $this->assertNotNull($setelah->password);
        $this->assertTrue(Hash::check('12345678', $setelah->password));

        $this->post(route('staff.logout'));
        $this->post(route('staff.login.post'), ['username' => 'tono', 'password' => '12345678'])
            ->assertRedirect(route('kasir.index'));

        // Toggle (resign) bekerja untuk akun kasir dengan tanggal resign wajib.
        $this->admin()->post(route('owner.karyawan.toggle', ['table' => 'kasir', 'id' => $karyawan->id]))
            ->assertSessionHasErrors('tanggal_resign');
        $this->admin()->post(route('owner.karyawan.toggle', ['table' => 'kasir', 'id' => $karyawan->id]), [
            'tanggal_resign' => now()->toDateString(),
            'alasan_resign' => 'Selesai kontrak',
        ])->assertSessionHas('ok');
        $nonaktif = DB::table('kasir')->where('id', $karyawan->id)->firstOrFail();
        $this->assertFalse((bool) $nonaktif->aktif);
        $this->assertSame(now()->toDateString(), $nonaktif->tanggal_resign);
        $this->assertSame('Selesai kontrak', $nonaktif->alasan_resign);
    }

    public function test_toggle_karyawan_non_login_menyimpan_resign(): void
    {
        $bagianDapur = Bagian::whereRaw('LOWER(nama) = ?', ['dapur'])->value('id');
        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Non Login', 'bagian_id' => $bagianDapur,
        ])->assertSessionHas('ok');
        $karyawan = DB::table('kasir')->where('nama_kasir', 'Non Login')->firstOrFail();

        $this->admin()->post(route('owner.karyawan.toggle', ['table' => 'kasir', 'id' => $karyawan->id]))
            ->assertSessionHasErrors('tanggal_resign');
        $this->admin()->post(route('owner.karyawan.toggle', ['table' => 'kasir', 'id' => $karyawan->id]), [
            'tanggal_resign' => now()->toDateString(),
        ])->assertSessionHas('ok');
        $this->assertFalse((bool) DB::table('kasir')->where('id', $karyawan->id)->value('aktif'));
        $this->assertSame(now()->toDateString(), DB::table('kasir')->where('id', $karyawan->id)->value('tanggal_resign'));
    }

    public function test_admin_cannot_set_edit_or_reset_karyawan_password(): void
    {
        $bagianKasir = Bagian::whereRaw('LOWER(nama) = ?', ['kasir'])->value('id');
        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Budi Sah', 'username' => 'budi', 'bagian_id' => $bagianKasir,
        ])->assertSessionHas('ok');

        $karyawan = DB::table('kasir')->where('username', 'budi')->firstOrFail();
        $hashAwal = $karyawan->password;

        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Budi Lain', 'username' => 'budilain', 'password' => 'rahasia123',
        ])->assertSessionHasErrors('password');
        $this->assertDatabaseMissing('kasir', ['username' => 'budilain']);

        $this->admin()->post(route('owner.karyawan.update', ['table' => 'kasir', 'id' => $karyawan->id]), [
            'nama' => 'Budi Sah', 'username' => 'budi', 'password' => 'rahasia123', 'password_confirmation' => 'rahasia123',
        ])->assertSessionHasErrors('password');

        $this->admin()->post("/owner/karyawan/kasir/{$karyawan->id}/reset-password", [
            'password' => 'rahasia123', 'password_confirmation' => 'rahasia123',
        ])->assertNotFound();

        $this->admin()->post(route('owner.karyawan.update', ['table' => 'kasir', 'id' => $karyawan->id]), [
            'nama' => 'Budi Santoso', 'username' => 'budi_santoso', 'kontak' => '081999', 'bagian_id' => $bagianKasir,
        ])->assertSessionHas('ok');

        $setelah = DB::table('kasir')->where('id', $karyawan->id)->firstOrFail();
        $this->assertSame('Budi Santoso', $setelah->nama_kasir);
        $this->assertSame('budi_santoso', $setelah->username);
        $this->assertSame($hashAwal, $setelah->password);
        $this->assertTrue(Hash::check('12345678', $setelah->password));

        $this->admin()->get(route('owner.karyawan'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('karyawan.0.nama', 'Budi Santoso')
                ->missing('karyawan.0.password'));
    }

    public function test_deleting_karyawan_deletes_login_account_and_keeps_approval_snapshot(): void
    {
        $bagianKasir = Bagian::whereRaw('LOWER(nama) = ?', ['kasir'])->value('id');
        $this->admin()->post(route('owner.karyawan.store'), [
            'nama' => 'Sari Kasir', 'username' => 'sari', 'bagian_id' => $bagianKasir,
        ])->assertSessionHas('ok');

        $karyawan = DB::table('kasir')->where('username', 'sari')->firstOrFail();
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Uji Snapshot', 'id_meja' => null]);
        $pesanan = Pesanan::create([
            'kode' => 'SBL-SNAPSHOT-1',
            'id_pelanggan' => $pelanggan->id,
            'nama_pelanggan' => $pelanggan->nama_pelanggan,
            'tipe' => 'dine-in',
            'no_meja' => 1,
            'metode_bayar' => 'tunai',
            'id_kasir' => $karyawan->id,
            'level' => 0,
            'tot_harga' => 20000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disetujui_kasir',
            'approved_by_type' => 'kasir',
            'approved_by_id' => $karyawan->id,
            'approved_by_name' => 'Sari Kasir',
            'approved_at' => now(),
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);
        RiwayatSistem::create([
            'waktu' => now(),
            'user_type' => 'kasir',
            'user_id' => $karyawan->id,
            'user_name' => 'Sari Kasir',
            'role' => 'kasir',
            'aksi' => 'approve_order',
            'modul' => 'pesanan',
            'ref_type' => 'pesanan',
            'ref_id' => $pesanan->id,
            'keterangan' => 'Menyetujui pesanan SBL-SNAPSHOT-1',
        ]);

        $this->admin()->delete(route('owner.karyawan.destroy', ['table' => 'kasir', 'id' => $karyawan->id]))
            ->assertSessionHas('ok');

        $this->assertDatabaseMissing('kasir', ['id' => $karyawan->id]);
        $this->assertNull($pesanan->fresh()->id_kasir);
        $this->assertSame('Sari Kasir', $pesanan->fresh()->approved_by_name);
        $this->assertSame('kasir', $pesanan->fresh()->approved_by_type);
        $this->assertSame('Sari Kasir', RiwayatSistem::where('ref_id', $pesanan->id)->firstOrFail()->user_name);

        $this->from(route('staff.login'))
            ->post(route('staff.login.post'), ['username' => 'sari', 'password' => '12345678'])
            ->assertSessionHasErrors('username');

        $this->admin()->get(route('owner.history'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('approvals.0.approved_by_name', 'Sari Kasir'));
    }

    public function test_kasir_can_change_own_password_with_verification(): void
    {
        $this->post(route('staff.login.post'), ['username' => 'kasir', 'password' => 'kasir123'])
            ->assertRedirect(route('kasir.index'));

        $this->from(route('staff.password'))->post(route('staff.password.update'), [
            'current_password' => 'salah', 'password' => 'kasirBaru99', 'password_confirmation' => 'kasirBaru99',
        ])->assertSessionHasErrors('current_password');

        $this->from(route('staff.password'))->post(route('staff.password.update'), [
            'current_password' => 'kasir123', 'password' => 'tanpaangka', 'password_confirmation' => 'tanpaangka',
        ])->assertSessionHasErrors('password');

        $this->from(route('staff.password'))->post(route('staff.password.update'), [
            'current_password' => 'kasir123', 'password' => 'kasirBaru99', 'password_confirmation' => 'beda',
        ])->assertSessionHasErrors('password');

        $this->post(route('staff.password.update'), [
            'current_password' => 'kasir123', 'password' => 'kasirBaru99', 'password_confirmation' => 'kasirBaru99',
        ])->assertSessionHas('ok');

        $row = DB::table('kasir')->where('username', 'kasir')->firstOrFail();
        $this->assertTrue(Hash::check('kasirBaru99', $row->password));
        $this->assertFalse(Hash::check('kasir123', $row->password));

        $this->post(route('staff.logout'));
        $this->post(route('staff.login.post'), ['username' => 'kasir', 'password' => 'kasirBaru99'])
            ->assertRedirect(route('kasir.index'));
    }

    public function test_admin_can_change_own_password_with_verification(): void
    {
        $this->post(route('staff.login.post'), ['username' => 'admin', 'password' => 'admin123'])
            ->assertRedirect(route('kasir.index'));

        $this->post(route('staff.password.update'), [
            'current_password' => 'admin123', 'password' => 'adminBaru99', 'password_confirmation' => 'adminBaru99',
        ])->assertSessionHas('ok');

        $row = DB::table('pengguna')->where('username', 'admin')->firstOrFail();
        $this->assertTrue(Hash::check('adminBaru99', $row->password));
        $this->assertSame('admin', $row->role);

        $this->post(route('staff.logout'));
        $this->post(route('staff.login.post'), ['username' => 'admin', 'password' => 'adminBaru99'])
            ->assertRedirect(route('kasir.index'))
            ->assertSessionHas('sbl_staf', fn ($staf) => $staf['role'] === 'admin');
    }

    private function admin(): static
    {
        return $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'admin', 'nama' => 'Admin Utama', 'table' => 'pengguna'],
        ]);
    }

    private function kasir(int $id, string $nama): static
    {
        return $this->withSession([
            'sbl_staf' => ['id' => $id, 'role' => 'kasir', 'nama' => $nama, 'table' => 'kasir'],
        ]);
    }
}
