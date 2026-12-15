<?php

namespace Tests\Feature;

use App\Models\MenuItem;
use App\Models\Pelanggan;
use App\Models\Pesanan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MultiPersonOrderTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_qr_takeaway_goes_straight_to_menu_with_takeaway_type(): void
    {
        $this->get(route('customer.index', ['tipe' => 'takeaway']))
            ->assertRedirect(route('customer.menu'));

        $this->assertSame('takeaway', session('sbl_tipe'));
        $this->assertNull(session('sbl_meja'));

        $this->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Menu')
                ->where('tipe', 'takeaway')
                ->where('needsProfile', true)
                ->where('orang', []));
    }

    public function test_qr_meja_goes_straight_to_menu_with_table_number(): void
    {
        $this->get(route('customer.index', ['meja' => 2]))
            ->assertRedirect(route('customer.menu'));

        $this->assertSame('dine-in', session('sbl_tipe'));
        $this->assertSame(2, session('sbl_meja'));

        $this->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Menu')
                ->where('tipe', 'dine-in')
                ->where('meja', 2)
                ->where('needsProfile', true));
    }

    public function test_menu_accepts_qr_parameters_directly(): void
    {
        $this->get(route('customer.menu', ['meja' => 3]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Menu')
                ->where('meja', 3)
                ->where('tipe', 'dine-in'));

        $this->get(route('customer.menu', ['tipe' => 'takeaway']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('tipe', 'takeaway')
                ->where('meja', null));
    }

    public function test_customer_can_save_multiple_people_before_ordering(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'dine-in',
            'meja' => 4,
            'orang' => ['Budi', 'Ani', 'Citra'],
        ])->assertRedirect(route('customer.menu'));

        $this->assertSame(['Budi', 'Ani', 'Citra'], session('sbl_orang'));
        $this->assertSame(3, session('sbl_jumlah_orang'));
        $this->assertSame('Budi', session('sbl_nama'));

        $this->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsProfile', false)
                ->where('orang', ['Budi', 'Ani', 'Citra'])
                ->where('jumlahOrang', 3));
    }

    public function test_customer_can_update_people_count_and_names_mid_session(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'dine-in', 'meja' => 4, 'orang' => ['Budi'],
        ]);

        $this->post(route('customer.start'), [
            'tipe' => 'takeaway', 'meja' => null, 'orang' => ['Budi', 'Ani'],
        ])->assertRedirect(route('customer.menu'));

        $this->assertSame(['Budi', 'Ani'], session('sbl_orang'));
        $this->assertSame('takeaway', session('sbl_tipe'));
        $this->assertNull(session('sbl_meja'));
        $this->assertDatabaseCount('pelanggan', 1);
        $this->assertSame('Budi', Pelanggan::firstOrFail()->nama_pelanggan);
        $this->assertNull(Pelanggan::firstOrFail()->id_meja);
    }

    public function test_multi_person_order_saves_one_recipe_and_total_per_person(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'dine-in', 'meja' => 5, 'orang' => ['Budi', 'Ani'],
        ]);

        $this->postJson(route('customer.order.store'), [
            'orang' => [
                [
                    'nama' => 'Budi', 'kuah_id' => 1, 'level' => 2,
                    'jenis_seblak' => 'nyemek', 'rasa' => 'gurih',
                    'items' => [['id' => 1, 'qty' => 2]],
                ],
                [
                    'nama' => 'Ani', 'kuah_id' => 2, 'level' => 4,
                    'jenis_seblak' => 'kuah', 'rasa' => 'pedas-manis',
                    'items' => [['id' => 2, 'qty' => 1, 'catatan' => 'Tanpa sawi']],
                ],
            ],
        ])->assertCreated()->assertJson(['ok' => true]);

        $pesanan = Pesanan::with(['racikan.details'])->firstOrFail();
        $this->assertSame(2, (int) $pesanan->jumlah_orang);
        $this->assertSame('Budi', $pesanan->nama_pelanggan);
        $this->assertSame('nyemek', $pesanan->jenis_seblak);
        $this->assertSame(2, $pesanan->racikan->count());

        $budi = $pesanan->racikan->firstWhere('nama_orang', 'Budi');
        $ani = $pesanan->racikan->firstWhere('nama_orang', 'Ani');

        $this->assertSame('nyemek', $budi->jenis_seblak);
        $this->assertSame(1, (int) $budi->id_kuah);
        $this->assertSame(2, (int) $budi->level);
        $this->assertCount(1, $budi->details);
        $this->assertSame(2, (int) $budi->details->first()->qty);
        $this->assertSame($pesanan->id, (int) $budi->details->first()->id_pesanan);

        $this->assertSame('kuah', $ani->jenis_seblak);
        $this->assertSame(2, (int) $ani->id_kuah);
        $this->assertSame(4, (int) $ani->level);
        $this->assertSame('Tanpa sawi', $ani->details->first()->catatan);

        $this->assertSame(
            round((float) $budi->tot_harga + (float) $ani->tot_harga, 2),
            (float) $pesanan->tot_harga,
        );
        $this->assertSame(
            round((float) $budi->harga_subtotal + (float) $ani->harga_subtotal, 2),
            (float) $pesanan->harga_subtotal,
        );

        $hargaBudi = (float) MenuItem::findOrFail(1)->harga_satuan * 2;
        $hargaAni = (float) MenuItem::findOrFail(2)->harga_satuan;
        $this->assertSame(round($hargaBudi, 2), (float) $budi->harga_subtotal);
        $this->assertSame(round($hargaAni, 2), (float) $ani->harga_subtotal);
    }

    public function test_single_person_payload_still_creates_one_racikan(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'takeaway', 'meja' => null, 'orang' => ['Solo'],
        ]);

        $this->postJson(route('customer.order.store'), [
            'orang' => [[
                'nama' => 'Solo', 'kuah_id' => 1, 'level' => 0,
                'items' => [['id' => 1, 'qty' => 1]],
            ]],
        ])->assertCreated();

        $pesanan = Pesanan::with('racikan')->firstOrFail();
        $this->assertSame(1, (int) $pesanan->jumlah_orang);
        $this->assertCount(1, $pesanan->racikan);
        $this->assertSame('Solo', $pesanan->racikan->first()->nama_orang);
        $this->assertNull($pesanan->no_meja);
    }

    public function test_multi_person_order_can_be_edited_and_replaces_previous_people(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'dine-in', 'meja' => 6, 'orang' => ['Budi', 'Ani'],
        ]);

        $kode = $this->postJson(route('customer.order.store'), [
            'orang' => [
                ['nama' => 'Budi', 'kuah_id' => 1, 'level' => 0, 'items' => [['id' => 1, 'qty' => 1]]],
                ['nama' => 'Ani', 'kuah_id' => 1, 'level' => 0, 'items' => [['id' => 2, 'qty' => 1]]],
            ],
        ])->assertCreated()->json('kode');

        $this->postJson(route('customer.order.store'), [
            'edit_kode' => $kode,
            'orang' => [
                ['nama' => 'Budi', 'kuah_id' => 2, 'level' => 3, 'items' => [['id' => 1, 'qty' => 3]]],
            ],
        ])->assertOk();

        $pesanan = Pesanan::with('racikan.details')->firstOrFail();
        $this->assertSame(1, (int) $pesanan->jumlah_orang);
        $this->assertCount(1, $pesanan->racikan);
        $this->assertSame('Budi', $pesanan->racikan->first()->nama_orang);
        $this->assertSame(3, (int) $pesanan->racikan->first()->details->first()->qty);
        $this->assertSame(1, $pesanan->details()->count());
    }

    public function test_edit_page_returns_all_people_from_an_existing_order(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'dine-in', 'meja' => 7, 'orang' => ['Budi', 'Ani'],
        ]);

        $kode = $this->postJson(route('customer.order.store'), [
            'orang' => [
                ['nama' => 'Budi', 'kuah_id' => 1, 'level' => 1, 'jenis_seblak' => 'nyemek', 'items' => [['id' => 1, 'qty' => 1]]],
                ['nama' => 'Ani', 'kuah_id' => 2, 'level' => 2, 'jenis_seblak' => 'kuah', 'items' => [['id' => 2, 'qty' => 1]]],
            ],
        ])->assertCreated()->json('kode');

        $this->get(route('customer.menu', ['edit' => $kode]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('editData.orang.0.nama', 'Budi')
                ->where('editData.orang.1.nama', 'Ani')
                ->where('editData.orang.0.jenisSeblak', 'nyemek')
                ->where('editData.orang.1.jenisSeblak', 'kuah')
                // Kunci lama tetap tersedia untuk kompatibilitas.
                ->where('editData.jenisSeblak', 'nyemek'));
    }

    public function test_kasir_and_dapur_receive_grouped_person_details(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'dine-in', 'meja' => 8, 'orang' => ['Budi', 'Ani'],
        ]);

        $this->postJson(route('customer.order.store'), [
            'orang' => [
                ['nama' => 'Budi', 'kuah_id' => 1, 'level' => 0, 'items' => [['id' => 1, 'qty' => 1]]],
                ['nama' => 'Ani', 'kuah_id' => 1, 'level' => 0, 'items' => [['id' => 2, 'qty' => 1]]],
            ],
        ])->assertCreated();

        $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'kasir', 'nama' => 'Kasir Uji', 'table' => 'kasir'],
        ])->get(route('kasir.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Kasir')
                ->where('pending.0.racikan.0.nama_orang', 'Budi')
                ->where('pending.0.racikan.1.nama_orang', 'Ani')
                ->where('pending.0.jumlah_orang', 2));

        $pesanan = Pesanan::firstOrFail();
        $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'kasir', 'nama' => 'Kasir Uji', 'table' => 'kasir'],
        ])->post(route('kasir.lunas', $pesanan->id))->assertSessionHas('ok');

        $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'dapur', 'nama' => 'Koki Uji', 'table' => 'dapur'],
        ])->get(route('dapur.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Dapur')
                ->where('orders.0.racikan.0.nama_orang', 'Budi')
                ->where('orders.0.racikan.1.nama_orang', 'Ani'));
    }

    public function test_qr_page_exposes_takeaway_and_table_urls(): void
    {
        $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => 'kasir', 'nama' => 'Kasir Uji', 'table' => 'kasir'],
        ])->get(route('qr.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Staff/Qr')
                ->where('url', url('/menu?meja=1'))
                ->where('urlTakeaway', url('/menu?tipe=takeaway')));
    }

    public function test_every_person_name_is_required_before_ordering(): void
    {
        $this->from(route('customer.index'))->post(route('customer.start'), [
            'tipe' => 'takeaway',
            'orang' => ['Budi', '   '],
        ])->assertRedirect(route('customer.index'))
            ->assertSessionHasErrors('orang');

        $this->assertDatabaseCount('pelanggan', 0);
        $this->assertNull(session('sbl_orang'));
    }

    public function test_success_page_and_checkout_expose_all_people(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'dine-in', 'meja' => 9, 'orang' => ['Budi', 'Ani'],
        ]);

        $kode = $this->postJson(route('customer.order.store'), [
            'orang' => [
                ['nama' => 'Budi', 'kuah_id' => 1, 'level' => 0, 'items' => [['id' => 1, 'qty' => 1]]],
                ['nama' => 'Ani', 'kuah_id' => 1, 'level' => 2, 'items' => [['id' => 2, 'qty' => 2]]],
            ],
        ])->assertCreated()->json('kode');

        $this->get(route('customer.checkout'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Checkout')
                ->where('orang', ['Budi', 'Ani'])
                ->has('kuahList'));

        $this->get(route('customer.success', $kode))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Success')
                ->where('pesanan.jumlah_orang', 2)
                ->has('pesanan.racikan', 2)
                ->where('pesanan.racikan.0.nama_orang', 'Budi')
                ->where('pesanan.racikan.1.nama_orang', 'Ani')
                ->where('pesanan.racikan.0.details.0.nama_barang', MenuItem::findOrFail(1)->nama));
    }
}
