<?php

namespace Tests\Feature;

use App\Models\Pesanan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OrderFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_customer_can_place_an_order_with_server_calculated_total(): void
    {
        $this->startCustomer();

        $response = $this->postJson(route('customer.order.store'), [
            'items' => [
                ['id' => 1, 'qty' => 2, 'harga' => 1],
            ],
            'kuah_id' => 1,
            'level' => 0,
        ]);

        $response->assertCreated()->assertJson(['ok' => true]);

        $pesanan = Pesanan::with('details')->firstOrFail();

        $this->assertSame(4000.0, (float) $pesanan->tot_harga);
        $this->assertSame('pending', $pesanan->status_pembayaran);
        $this->assertSame('baru', $pesanan->status_pesanan);
        $this->assertSame(2, (int) $pesanan->details->first()->qty);
        $this->assertSame(2000.0, (float) $pesanan->details->first()->harga_satuan);
        $this->assertDatabaseCount('pesanan_log', 1);
    }

    public function test_jenis_seblak_is_saved_and_restored_when_editing_without_legacy_rasa(): void
    {
        $this->startCustomer();

        $response = $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'kuah_id' => 1,
            'level' => 1,
            'jenis_seblak' => 'nyemek',
            'rasa' => 'pedas-manis',
        ])->assertCreated();

        $pesanan = Pesanan::firstOrFail();
        $this->assertSame('nyemek', $pesanan->jenis_seblak);
        $this->assertNull($pesanan->rasa);

        $this->get(route('customer.menu', ['edit' => $response->json('kode')]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Menu')
                ->where('editData.jenisSeblak', 'nyemek')
                ->missing('editData.rasa'));

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 2]],
            'level' => 2,
            'jenis_seblak' => 'kuah_banyak',
            'edit_kode' => $response->json('kode'),
        ])->assertOk()->assertJson(['ok' => true, 'edit' => true]);

        $pesanan->refresh();
        $this->assertSame('kuah_banyak', $pesanan->jenis_seblak);
        $this->assertNull($pesanan->rasa);
    }

    public function test_per_item_note_is_saved_and_kept_when_the_order_is_updated(): void
    {
        $this->startCustomer();

        $response = $this->postJson(route('customer.order.store'), [
            'items' => [
                ['id' => 1, 'qty' => 2, 'catatan' => 'Tanpa sawi'],
            ],
            'kuah_id' => 1,
            'level' => 0,
        ])->assertCreated();

        $kode = $response->json('kode');
        $pesanan = Pesanan::with('details')->firstOrFail();
        $this->assertSame('Tanpa sawi', $pesanan->details->first()->catatan);

        $this->postJson(route('customer.order.store'), [
            'items' => [
                ['id' => 1, 'qty' => 1, 'catatan' => 'Pedas ekstra'],
            ],
            'kuah_id' => 1,
            'level' => 2,
            'edit_kode' => $kode,
        ])->assertOk();

        $pesanan = Pesanan::with('details')->firstOrFail();
        $this->assertSame(1, $pesanan->details->count());
        $this->assertSame('Pedas ekstra', $pesanan->details->first()->catatan);
    }

    public function test_validation_errors_are_shown_in_indonesian(): void
    {
        $this->startCustomer();

        $response = $this->postJson(route('customer.order.store'), [
            'items' => [],
            'kuah_id' => 1,
            'level' => 0,
        ]);

        $response->assertUnprocessable()->assertJsonValidationErrors('items');
        $this->assertStringContainsString('wajib diisi', $response->json('errors.items.0'));
    }

    public function test_order_with_unknown_menu_item_is_rejected(): void
    {
        $this->startCustomer();

        $this->postJson(route('customer.order.store'), [
            'items' => [
                ['id' => 99999, 'qty' => 1],
            ],
            'kuah_id' => 1,
            'level' => 0,
        ])->assertUnprocessable();

        $this->assertDatabaseCount('pesanan', 0);
    }

    public function test_customer_cannot_edit_order_after_kasir_approves_it(): void
    {
        $this->startCustomer();
        $kode = $this->placeOrder();

        Pesanan::firstOrFail()->update([
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disetujui_kasir',
        ]);

        $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'kuah_id' => 1,
            'level' => 0,
            'edit_kode' => $kode,
        ])->assertStatus(409)->assertJson(['ok' => false]);
    }

    public function test_order_code_does_not_reuse_an_existing_code_after_deletion(): void
    {
        $this->startCustomer();

        $this->placeOrder();
        $deletedKode = $this->placeOrder();
        $lastKode = $this->placeOrder();

        Pesanan::where('kode', $deletedKode)->delete();

        $newKode = $this->placeOrder();

        $this->assertNotSame($lastKode, $newKode);
        $this->assertSame($this->sequence($lastKode) + 1, $this->sequence($newKode));
    }

    public function test_kasir_can_confirm_payment_and_finish_the_order(): void
    {
        $this->startCustomer();
        $this->placeOrder();
        $pesanan = Pesanan::firstOrFail();

        $this->actingAsStaff('kasir')
            ->post(route('kasir.lunas', $pesanan->id))
            ->assertSessionHas('ok');

        $pesanan->refresh();
        $this->assertSame('lunas', $pesanan->status_pembayaran);
        $this->assertSame('disetujui_kasir', $pesanan->status_pesanan);
        $this->assertSame(1, (int) $pesanan->id_kasir);

        $this->actingAsStaff('kasir')
            ->post(route('kasir.selesai', $pesanan->id))
            ->assertSessionHas('ok');

        $pesanan->refresh();
        $this->assertSame('disajikan', $pesanan->status_pesanan);
        $this->assertDatabaseCount('pesanan_log', 3);
    }

    public function test_admin_can_process_orders_without_violating_staff_foreign_keys(): void
    {
        $this->startCustomer();
        $this->placeOrder();
        $pesanan = Pesanan::firstOrFail();

        // Admin berasal dari tabel pengguna, bukan kasir.
        $this->actingAsStaff('admin')
            ->post(route('kasir.lunas', $pesanan->id))
            ->assertSessionHas('ok');

        $this->assertNull($pesanan->refresh()->id_kasir);

        $this->actingAsStaff('admin')
            ->post(route('kasir.selesai', $pesanan->id))
            ->assertSessionHas('ok');

        $this->assertSame('disajikan', $pesanan->refresh()->status_pesanan);
    }

    public function test_admin_approval_saves_staff_name_snapshot(): void
    {
        $this->startCustomer();
        $this->placeOrder();
        $pesanan = Pesanan::firstOrFail();

        $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'admin', 'nama' => 'Admin Utama', 'table' => 'pengguna'],
        ])->post(route('kasir.lunas', $pesanan->id))
            ->assertSessionHas('ok');

        $pesanan->refresh();
        $this->assertSame('lunas', $pesanan->status_pembayaran);
        $this->assertSame('Admin Utama', $pesanan->approved_by_name);
        $this->assertSame('pengguna', $pesanan->approved_by_type);
        $this->assertNotNull($pesanan->approved_at);
        $this->assertSame(2, $pesanan->logs()->count());
    }

    public function test_guest_is_redirected_to_staff_login(): void
    {
        $this->get(route('kasir.index'))->assertRedirect(route('staff.login'));
        $this->get(route('stok.index'))->assertRedirect(route('staff.login'));
    }

    public function test_staff_login_redirects_by_role(): void
    {
        $this->post(route('staff.login.post'), ['username' => 'kasir', 'password' => 'kasir123'])
            ->assertRedirect(route('kasir.index'));

        $this->post(route('staff.login.post'), ['username' => 'admin', 'password' => 'admin123'])
            ->assertRedirect(route('kasir.index'));

        $this->from(route('staff.login'))
            ->post(route('staff.login.post'), ['username' => 'pemilik', 'password' => 'pemilik123'])
            ->assertSessionHasErrors('username');
    }

    private function startCustomer(int $meja = 1): void
    {
        $this->post(route('customer.start'), [
            'nama' => 'Pelanggan Uji',
            'tipe' => 'dine-in',
            'meja' => $meja,
        ])->assertRedirect(route('customer.menu'));
    }

    private function placeOrder(): string
    {
        $response = $this->postJson(route('customer.order.store'), [
            'items' => [['id' => 1, 'qty' => 1]],
            'kuah_id' => 1,
            'level' => 0,
        ]);

        $response->assertCreated()->assertJson(['ok' => true]);

        return $response->json('kode');
    }

    private function actingAsStaff(string $role, int $id = 1): static
    {
        return $this->withSession([
            'sbl_staf' => ['id' => $id, 'role' => $role, 'nama' => 'Staf Uji', 'table' => 'kasir'],
        ]);
    }

    private function sequence(string $kode): int
    {
        return (int) substr($kode, -4);
    }
}
