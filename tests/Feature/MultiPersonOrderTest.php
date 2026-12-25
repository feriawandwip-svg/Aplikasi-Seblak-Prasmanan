<?php

namespace Tests\Feature;

use App\Models\LevelPedas;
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

    public function test_qr_takeaway_menampilkan_form_awal_dengan_tipe_takeaway(): void
    {
        $this->get(route('customer.index', ['tipe' => 'takeaway']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Index')
                ->where('scan.qr', true)
                ->where('scan.locked', true)
                ->where('scan.sumber', 'QR Kasir')
                ->where('prefill.tipe', 'takeaway')
                ->where('prefill.meja', null));

        $this->assertSame('takeaway', session('sbl_tipe'));
        $this->assertNull(session('sbl_meja'));
        $this->assertSame('takeaway', session('sbl_tipe_locked'));
        $this->assertNull(session('sbl_meja_locked'));

        $this->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Menu')
                ->where('scanLocked', true)
                ->where('tipe', 'takeaway')
                ->where('needsProfile', true)
                ->where('orang', []));
    }

    public function test_qr_meja_menampilkan_nomor_meja_read_only_di_form_awal(): void
    {
        $this->get(route('customer.index', ['meja' => 2]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Index')
                ->where('scan.qr', true)
                ->where('scan.locked', true)
                ->where('scan.sumber', 'QR Meja')
                ->where('prefill.tipe', 'dine-in')
                ->where('prefill.meja', 2));

        $this->assertSame('dine-in', session('sbl_tipe'));
        $this->assertSame(2, session('sbl_meja'));
        $this->assertSame('dine-in', session('sbl_tipe_locked'));
        $this->assertSame(2, session('sbl_meja_locked'));

        $this->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Menu')
                ->where('scanLocked', true)
                ->where('tipe', 'dine-in')
                ->where('meja', 2)
                ->where('needsProfile', true));
    }

    public function test_qr_takeaway_menolak_perubahan_tipe_saat_simpan_data(): void
    {
        $this->get(route('customer.index', ['tipe' => 'takeaway']));

        $this->from(route('customer.index'))->post(route('customer.start'), [
            'nama_panggilan' => 'Solo',
            'tipe' => 'dine-in',
            'meja' => 5,
            'orang' => ['Solo'],
        ])->assertRedirect(route('customer.index'))
            ->assertSessionHasErrors('tipe');

        $this->assertSame('takeaway', session('sbl_tipe'));
        $this->assertNull(session('sbl_meja'));
        $this->assertSame('takeaway', session('sbl_tipe_locked'));
    }

    public function test_qr_meja_menolak_perubahan_tipe_saat_simpan_data(): void
    {
        $this->get(route('customer.index', ['meja' => 2]));

        $this->from(route('customer.index'))->post(route('customer.start'), [
            'nama_panggilan' => 'Budi',
            'tipe' => 'takeaway',
            'meja' => null,
            'orang' => ['Budi'],
        ])->assertRedirect(route('customer.index'))
            ->assertSessionHasErrors('tipe');

        $this->assertSame('dine-in', session('sbl_tipe'));
        $this->assertSame(2, session('sbl_meja'));
        $this->assertSame('dine-in', session('sbl_tipe_locked'));
        $this->assertSame(2, session('sbl_meja_locked'));
    }

    public function test_pembuatan_pesanan_memakai_kunci_qr_bukan_sesi_yang_diubah(): void
    {
        $this->get(route('customer.index', ['meja' => 2]));
        $this->post(route('customer.start'), [
            'nama_panggilan' => 'Budi',
            'tipe' => 'dine-in',
            'orang' => ['Budi'],
        ])->assertRedirect(route('customer.menu'));

        $pelangganId = session('sbl_pelanggan_id');

        $this->withSession([
            'sbl_pelanggan_id' => $pelangganId,
            'sbl_nama' => 'Budi',
            'sbl_panggilan' => 'Budi',
            'sbl_orang' => ['Budi'],
            'sbl_tipe' => 'takeaway',
            'sbl_meja' => null,
            'sbl_tipe_locked' => 'dine-in',
            'sbl_meja_locked' => 2,
            'sbl_qr' => true,
        ])->postJson(route('customer.order.store'), [
            'orang' => [
                ['nama' => 'Budi', 'kuah_id' => 1, 'level' => 0, 'items' => [['id' => 1, 'qty' => 1]]],
            ],
        ])->assertCreated();

        $pesanan = Pesanan::firstOrFail();
        $this->assertSame('dine-in', $pesanan->tipe);
        $this->assertSame(2, (int) $pesanan->no_meja);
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

    public function test_kasir_receives_grouped_person_details_and_can_finish_order(): void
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
            'sbl_staf' => ['id' => 1, 'role' => 'kasir', 'nama' => 'Kasir Uji', 'table' => 'kasir'],
        ])->post(route('kasir.selesai', $pesanan->id))->assertSessionHas('ok');

        $this->assertSame('disajikan', $pesanan->refresh()->status_pesanan);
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

    public function test_submit_satu_orang_memakai_nama_panggilan_sebagai_orang_pertama(): void
    {
        $this->post(route('customer.start'), [
            'nama_panggilan' => 'Solo',
            'tipe' => 'takeaway',
        ])->assertRedirect(route('customer.menu'));

        $this->assertSame('Solo', session('sbl_nama'));
        $this->assertSame(['Solo'], session('sbl_orang'));
        $this->assertSame('Solo', Pelanggan::firstOrFail()->nama_pelanggan);
    }

    public function test_nama_panggilan_tersimpan_tanpa_meja_manual_dan_dipakai_kasir(): void
    {
        $this->post(route('customer.start'), [
            'nama_panggilan' => 'Mbak Rina',
            'tipe' => 'dine-in',
            'orang' => ['Budi', 'Ani'],
        ])->assertRedirect(route('customer.menu'));

        $this->assertSame('Mbak Rina', session('sbl_nama'));
        $this->assertSame('Mbak Rina', session('sbl_panggilan'));
        $this->assertSame(['Budi', 'Ani'], session('sbl_orang'));
        $this->assertNull(session('sbl_meja'));
        $this->assertSame('Mbak Rina', Pelanggan::firstOrFail()->nama_pelanggan);

        $this->postJson(route('customer.order.store'), [
            'orang' => [
                ['nama' => 'Budi', 'kuah_id' => 1, 'level' => 0, 'items' => [['id' => 1, 'qty' => 1]]],
                ['nama' => 'Ani', 'kuah_id' => 1, 'level' => 0, 'items' => [['id' => 2, 'qty' => 1]]],
            ],
        ])->assertCreated();

        $pesanan = Pesanan::with('racikan')->firstOrFail();
        $this->assertSame('Mbak Rina', $pesanan->nama_pelanggan);
        $this->assertNull($pesanan->no_meja);
        $this->assertSame(['Budi', 'Ani'], $pesanan->racikan->pluck('nama_orang')->all());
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

    public function test_order_can_be_placed_without_kuah_and_rasa_and_edited_safely(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'dine-in', 'meja' => 4, 'orang' => ['Budi', 'Ani'],
        ]);

        $kode = $this->postJson(route('customer.order.store'), [
            'orang' => [
                ['nama' => 'Budi', 'level' => 0, 'jenis_seblak' => 'nyemek', 'items' => [['id' => 1, 'qty' => 2]]],
                ['nama' => 'Ani', 'level' => 2, 'jenis_seblak' => 'kuah', 'items' => [['id' => 2, 'qty' => 1]]],
            ],
        ])->assertCreated()->assertJson(['ok' => true])->json('kode');

        $pesanan = Pesanan::with(['racikan.details'])->firstOrFail();
        $this->assertNull($pesanan->id_kuah);
        $this->assertNull($pesanan->rasa);
        $this->assertSame(0.0, (float) $pesanan->harga_kuah);
        $this->assertSame(2, $pesanan->racikan->count());
        $this->assertTrue($pesanan->racikan->every(fn ($r) => $r->id_kuah === null && $r->rasa === null && (float) $r->harga_kuah === 0.0));

        $budi = $pesanan->racikan->firstWhere('nama_orang', 'Budi');
        $surchargeBudi = (float) LevelPedas::where('level', 0)->value('surcharge');
        $this->assertSame(
            round((float) MenuItem::findOrFail(1)->harga_satuan * 2 + $surchargeBudi, 2),
            (float) $budi->tot_harga,
        );

        $this->get(route('customer.menu', ['edit' => $kode]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Menu')
                ->where('editData.kode', $kode)
                ->where('editData.orang.0.kuahId', null)
                ->where('editData.orang.0.rasa', null));

        $this->postJson(route('customer.order.store'), [
            'edit_kode' => $kode,
            'orang' => [
                ['nama' => 'Budi', 'level' => 1, 'jenis_seblak' => 'kuah', 'items' => [['id' => 1, 'qty' => 1]]],
            ],
        ])->assertOk()->assertJson(['ok' => true, 'edit' => true]);

        $this->assertNull($pesanan->fresh()->id_kuah);
        $this->assertSame(1, $pesanan->fresh()->racikan->count());
    }

    public function test_kuah_banyak_is_accepted_and_restored_on_edit(): void
    {
        $this->post(route('customer.start'), [
            'tipe' => 'dine-in', 'meja' => 6, 'orang' => ['Budi'],
        ]);

        $kode = $this->postJson(route('customer.order.store'), [
            'orang' => [
                ['nama' => 'Budi', 'level' => 3, 'jenis_seblak' => 'kuah_banyak', 'items' => [['id' => 1, 'qty' => 1]]],
            ],
        ])->assertCreated()->assertJson(['ok' => true])->json('kode');

        $this->assertSame('kuah_banyak', Pesanan::firstOrFail()->jenis_seblak);

        $this->get(route('customer.menu', ['edit' => $kode]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('editData.jenisSeblak', 'kuah_banyak')
                ->where('editData.orang.0.jenisSeblak', 'kuah_banyak'));
    }
}
