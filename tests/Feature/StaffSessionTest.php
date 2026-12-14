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

    public function test_kasir_and_dapur_can_be_active_together_in_one_session(): void
    {
        $this->loginAs('kasir', 'kasir123')->assertRedirect(route('kasir.index'));

        $dapur = $this->loginAs('dapur', 'dapur123');
        $dapur->assertRedirect(route('dapur.index'));
        $dapur->assertSessionHas('sbl_staf', fn ($staf) => $staf['role'] === 'dapur');
        $dapur->assertSessionHas('sbl_staf_peran', function (array $peran) {
            return isset($peran['kasir'], $peran['dapur'])
                && $peran['kasir']['role'] === 'kasir'
                && $peran['dapur']['role'] === 'dapur';
        });

        // Tab/route kasir memakai identitas kasir meski login terakhir dapur.
        $this->get(route('kasir.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Kasir')
                ->where('auth.staff.role', 'kasir'));

        // Halaman dapur memakai identitas dapur, bukan identitas terakhir.
        $this->get(route('dapur.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Dapur')
                ->where('auth.staff.role', 'dapur'));

        // Membuka salah satu dasbor tidak mengubah identitas utama sesi.
        $this->assertSame('dapur', session('sbl_staf.role'));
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
                'username' => 'dapur',
                'password' => 'kata-sandi-salah',
            ])
            ->assertRedirect(route('staff.login'))
            ->assertSessionHasErrors('username')
            ->assertSessionHas('sbl_staf', fn ($staf) => $staf['role'] === 'kasir');

        $this->get(route('kasir.index'))->assertOk();
        $this->get(route('dapur.index'))->assertRedirect(route('kasir.index'));
    }

    public function test_kasir_only_session_cannot_open_kitchen_dashboard(): void
    {
        $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'kasir', 'nama' => 'Kasir Utama', 'table' => 'kasir'],
            'sbl_staf_peran' => [
                'kasir' => ['id' => 1, 'role' => 'kasir', 'nama' => 'Kasir Utama', 'table' => 'kasir'],
            ],
        ]);

        $this->get(route('dapur.index'))->assertRedirect(route('kasir.index'));
        $this->get(route('kasir.index'))->assertOk();
    }

    public function test_dapur_only_session_cannot_open_cashier_dashboard(): void
    {
        $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'dapur', 'nama' => 'Koki Seblak', 'table' => 'dapur'],
            'sbl_staf_peran' => [
                'dapur' => ['id' => 1, 'role' => 'dapur', 'nama' => 'Koki Seblak', 'table' => 'dapur'],
            ],
        ]);

        $this->get(route('kasir.index'))->assertRedirect(route('dapur.index'));
        $this->get(route('dapur.index'))->assertOk();
    }

    public function test_logout_ends_every_staff_identity_on_the_device(): void
    {
        $this->loginAs('kasir', 'kasir123');
        $this->loginAs('dapur', 'dapur123');

        $this->post(route('staff.logout'))
            ->assertRedirect(route('staff.login'))
            ->assertSessionMissing('sbl_staf')
            ->assertSessionMissing('sbl_staf_peran');

        $this->get(route('kasir.index'))->assertRedirect(route('staff.login'));
        $this->get(route('dapur.index'))->assertRedirect(route('staff.login'));
    }

    public function test_kasir_and_dapur_identities_can_update_the_same_order(): void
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
        $this->loginAs('dapur', 'dapur123');

        // Aksi kasir memakai identitas kasir walau login terakhir adalah dapur.
        $this->post(route('kasir.lunas', $pesanan->id))->assertSessionHas('ok');
        $pesanan->refresh();
        $this->assertSame('lunas', $pesanan->status_pembayaran);
        $this->assertSame('disetujui_kasir', $pesanan->status_pesanan);
        // id_kasir terisi dari identitas kasir, bukan identitas login terakhir (dapur).
        $this->assertSame(session('sbl_staf_peran.kasir.id'), $pesanan->id_kasir);

        // Aksi dapur langsung membaca status terbaru dari database yang sama.
        $this->post(route('dapur.selesai', $pesanan->id))->assertSessionHas('ok');
        $pesanan->refresh();
        $this->assertSame('disajikan', $pesanan->status_pesanan);
        $this->assertSame('lunas', $pesanan->status_pembayaran);
        $this->assertSame(session('sbl_staf_peran.dapur.id'), $pesanan->id_dapur);
    }

    public function test_login_throttle_is_keyed_per_username_so_other_staff_are_not_blocked(): void
    {
        // Enam percobaan gagal untuk akun dapur dari IP yang sama.
        for ($i = 0; $i < 6; $i++) {
            $this->from(route('staff.login'))->post(route('staff.login.post'), [
                'username' => 'dapur',
                'password' => 'salah',
            ])->assertSessionHasErrors('username');
        }

        // Percobaan berikutnya untuk akun yang sama diblokir sementara.
        $this->post(route('staff.login.post'), [
            'username' => 'dapur',
            'password' => 'dapur123',
        ])->assertStatus(429);

        // Kasir dari IP yang sama tetap dapat masuk karena kunci limit berbeda.
        $this->loginAs('kasir', 'kasir123')->assertRedirect(route('kasir.index'));
    }

    public function test_admin_and_pemilik_login_still_follow_their_roles(): void
    {
        $this->loginAs('admin', 'admin123')->assertRedirect(route('kasir.index'));

        $this->get(route('dapur.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('auth.staff.role', 'admin'));

        $this->post(route('staff.logout'));

        $this->loginAs('pemilik', 'pemilik123')->assertRedirect(route('kasir.index'));

        $this->get(route('dapur.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('auth.staff.role', 'pemilik'));
    }

    private function loginAs(string $username, string $password)
    {
        return $this->post(route('staff.login.post'), [
            'username' => $username,
            'password' => $password,
        ]);
    }
}
