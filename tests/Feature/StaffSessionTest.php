<?php

namespace Tests\Feature;

use App\Models\Pelanggan;
use App\Models\Pesanan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StaffSessionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_kasir_and_admin_can_be_active_together_in_one_session(): void
    {
        $this->loginAs('kasir', 'kasir123')->assertRedirect(route('kasir.index'));

        $admin = $this->loginAs('admin', 'admin123');
        $admin->assertRedirect(route('kasir.index'));
        $admin->assertSessionHas('sbl_staf', fn ($staf) => $staf['role'] === 'admin');
        $admin->assertSessionHas('sbl_staf_peran', function (array $peran) {
            return isset($peran['kasir'], $peran['admin'])
                && $peran['kasir']['role'] === 'kasir'
                && $peran['admin']['role'] === 'admin';
        });

        // Route kasir memakai identitas dengan hak yang sesuai (admin/kasir) tanpa error.
        $this->get(route('kasir.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Kasir')
                ->where('auth.staff.role', 'admin'));

        $this->get(route('omzet.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Omzet')
                ->where('auth.staff.role', 'admin'));
    }

    public function test_login_page_remains_accessible_while_a_session_is_active(): void
    {
        $this->loginAs('kasir', 'kasir123');

        $this->get(route('staff.login'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Login')
                ->where('sesiAktif.role', 'kasir')
                ->where('sesiAktif.nama', 'Kasir Utama'));
    }

    public function test_failed_login_does_not_replace_an_active_session(): void
    {
        $this->loginAs('kasir', 'kasir123');

        $this->from(route('staff.login'))
            ->post(route('staff.login.post'), [
                'username' => 'admin',
                'password' => 'kata-sandi-salah',
            ])
            ->assertRedirect(route('staff.login'))
            ->assertSessionHasErrors('username')
            ->assertSessionHas('sbl_staf', fn ($staf) => $staf['role'] === 'kasir');

        $this->get(route('kasir.index'))->assertOk();
    }

    public function test_logout_ends_every_staff_identity_on_the_device(): void
    {
        $this->loginAs('kasir', 'kasir123');
        $this->loginAs('admin', 'admin123');

        $this->post(route('staff.logout'))
            ->assertRedirect(route('staff.login'))
            ->assertSessionMissing('sbl_staf')
            ->assertSessionMissing('sbl_staf_peran');

        $this->get(route('kasir.index'))->assertRedirect(route('staff.login'));
    }

    public function test_kasir_identity_can_process_the_same_order_to_finish(): void
    {
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan Paralel', 'id_meja' => null]);
        $pesanan = Pesanan::create([
            'kode' => 'SBL-UJI-PARALEL',
            'id_pelanggan' => $pelanggan->id,
            'nama_pelanggan' => $pelanggan->nama_pelanggan,
            'tipe' => 'dine-in',
            'no_meja' => 1,
            'metode_bayar' => 'tunai',
            'id_kuah' => 1,
            'level' => 0,
            'jenis_seblak' => 'kuah',
            'tot_harga' => 20000,
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);

        $this->loginAs('kasir', 'kasir123');

        $this->post(route('kasir.lunas', $pesanan->id))->assertSessionHas('ok');
        $pesanan->refresh();
        $this->assertSame('lunas', $pesanan->status_pembayaran);
        $this->assertSame('disetujui_kasir', $pesanan->status_pesanan);
        $this->assertSame(session('sbl_staf.id'), $pesanan->id_kasir);

        $this->post(route('kasir.selesai', $pesanan->id))->assertSessionHas('ok');
        $pesanan->refresh();
        $this->assertSame('disajikan', $pesanan->status_pesanan);
        $this->assertSame('lunas', $pesanan->status_pembayaran);
    }

    public function test_login_throttle_is_keyed_per_username_so_other_staff_are_not_blocked(): void
    {
        for ($i = 0; $i < 6; $i++) {
            $this->from(route('staff.login'))->post(route('staff.login.post'), [
                'username' => 'admin',
                'password' => 'salah',
            ])->assertSessionHasErrors('username');
        }

        $this->post(route('staff.login.post'), [
            'username' => 'admin',
            'password' => 'admin123',
        ])->assertStatus(429);

        $this->loginAs('kasir', 'kasir123')->assertRedirect(route('kasir.index'));
    }

    public function test_legacy_pemilik_session_is_normalized_to_admin_without_losing_access(): void
    {
        $this->withSession([
            'sbl_staf' => ['id' => 2, 'role' => 'pemilik', 'nama' => 'Pemilik Lama', 'table' => 'pengguna'],
        ])->get(route('owner.karyawan'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Owner/Karyawan')
                ->where('auth.staff.role', 'admin'));

        $this->assertSame('admin', session('sbl_staf.role'));
        $this->assertSame('admin', session('sbl_staf_peran.admin.role'));
        $this->assertArrayNotHasKey('pemilik', session('sbl_staf_peran'));
    }

    private function loginAs(string $username, string $password)
    {
        return $this->post(route('staff.login.post'), [
            'username' => $username,
            'password' => $password,
        ]);
    }
}
