<?php

namespace Tests\Feature;

use App\Models\Kategori;
use App\Models\MenuItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MenuStokSyncTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_api_menu_menjadi_sumber_data_yang_sama_dengan_stok_dan_menu(): void
    {
        $respon = $this->getJson(route('api.menu'))->assertOk();
        $this->assertStringContainsString('no-store', (string) $respon->headers->get('Cache-Control'));
        $api = $respon->json();

        $this->assertCount(6, $api['kategori']);
        $this->assertCount(28, $api['menuFlat']);
        $this->assertNotEmpty($api['versi']);

        $this->withSession($this->sesiPelanggan())
            ->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($api) {
                $props = $page->component('Customer/Menu')->toArray()['props'];
                $this->assertSame($api['versi'], $props['katalogVersi']);
                $this->assertSame(array_column($api['kategori'], 'id'), array_column($props['kategori'], 'id'));
                $this->assertSame(array_column($api['kategori'], 'nama'), array_column($props['kategori'], 'nama'));
                $this->assertSame($api['menuFlat'], $props['menuFlat']);
            });

        $this->actingAsStaff()
            ->get(route('stok.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($api) {
                $props = $page->toArray()['props'];
                $this->assertSame($api['versi'], $props['katalogVersi']);
                $this->assertSame(array_column($api['kategori'], 'id'), array_column($props['kategori'], 'id'));
                $this->assertSame(array_column($api['kategori'], 'nama'), array_column($props['kategori'], 'nama'));
            });
    }

    public function test_perubahan_nama_harga_kategori_stok_dan_status_di_stok_langsung_tercermin_di_api_dan_menu(): void
    {
        $item = MenuItem::where('nama', 'Cilok (5)')->firstOrFail();
        $kategoriTujuan = Kategori::where('kode', 'TLR')->firstOrFail();
        $versiAwal = $this->getJson(route('api.menu'))->json('versi');

        $payload = [
            'id_kategori' => $kategoriTujuan->id,
            'nama' => 'Cilok (5) Pedas',
            'harga_satuan' => 3500,
            'satuan' => 'porsi',
            'stok' => 3,
        ];

        $this->actingAsStaff('admin')
            ->put(route('stok.menu.update', $item->id), $payload)
            ->assertRedirect()
            ->assertSessionHas('ok');

        $api = $this->getJson(route('api.menu'))->assertOk()->json();
        $this->assertNotSame($versiAwal, $api['versi']);
        $this->assertCount(28, $api['menuFlat']);
        $this->assertSame('Cilok (5) Pedas', $api['menuFlat'][$item->id]['nama']);
        $this->assertEquals(3500, $api['menuFlat'][$item->id]['harga']);
        $this->assertFalse($api['menuFlat'][$item->id]['habis']);

        $telur = collect($api['kategori'])->firstWhere('kode', 'TLR');
        $this->assertTrue(collect($telur['items'])->contains('id', $item->id));
        $this->assertFalse(collect(collect($api['kategori'])->firstWhere('kode', 'KRP')['items'])->contains('id', $item->id));

        $this->withSession($this->sesiPelanggan())
            ->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($item) {
                $props = $page->toArray()['props'];
                $this->assertSame('Cilok (5) Pedas', $props['menuFlat'][$item->id]['nama']);
                $this->assertEquals(3500, $props['menuFlat'][$item->id]['harga']);
                $this->assertArrayNotHasKey('Cilok (5)', array_column($props['menuFlat'], 'nama', 'nama'));
            });

        // Stok 0 otomatis menyembunyikan item di /menu & /api/menu dan menolak pesanan.
        $this->actingAsStaff('admin')
            ->put(route('stok.menu.update', $item->id), array_merge($payload, ['stok' => 0]))
            ->assertSessionHas('ok');

        $apiHabis = $this->getJson(route('api.menu'))->json();
        $this->assertArrayNotHasKey($item->id, $apiHabis['menuFlat']);
        $this->assertCount(27, $apiHabis['menuFlat']);

        $this->withSession($this->sesiPelanggan())
            ->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('menuFlat', function ($flat) use ($item) {
                $flat = is_array($flat) ? $flat : $flat->all();

                return ! array_key_exists($item->id, $flat) && count($flat) === 27;
            }));

        $this->withSession($this->sesiPelanggan() + ['sbl_pelanggan_id' => 1])
            ->postJson(route('customer.order.store'), [
                'level' => 0,
                'items' => [['id' => $item->id, 'qty' => 1]],
            ])
            ->assertStatus(409);

        // Stok diisi lagi -> item langsung tersedia kembali.
        $this->actingAsStaff('admin')
            ->put(route('stok.menu.update', $item->id), array_merge($payload, ['stok' => 5]))
            ->assertSessionHas('ok');

        $apiAktif = $this->getJson(route('api.menu'))->json();
        $this->assertArrayHasKey($item->id, $apiAktif['menuFlat']);
        $this->assertCount(28, $apiAktif['menuFlat']);
    }

    public function test_kategori_dan_menu_baru_dari_stok_langsung_muncul_di_api_dan_menu(): void
    {
        $this->actingAsStaff('admin')
            ->post(route('stok.kategori.store'), ['kode' => 'UJI', 'nama' => 'Tambahan Uji', 'urutan' => 9])
            ->assertSessionHas('ok');

        $kategori = Kategori::where('kode', 'UJI')->firstOrFail();

        $this->actingAsStaff('admin')
            ->post(route('stok.menu.store'), [
                'id_kategori' => $kategori->id,
                'nama' => 'Topping Uji (2)',
                'harga_satuan' => 4500,
                'satuan' => 'porsi',
                'stok' => 10,
            ])
            ->assertSessionHas('ok');

        $menu = MenuItem::where('nama', 'Topping Uji (2)')->firstOrFail();

        $api = $this->getJson(route('api.menu'))->assertOk()->json();
        $this->assertCount(7, $api['kategori']);
        $this->assertCount(29, $api['menuFlat']);
        $this->assertSame('Topping Uji (2)', $api['menuFlat'][$menu->id]['nama']);
        $this->assertEquals(4500, $api['menuFlat'][$menu->id]['harga']);
        $this->assertSame(
            $kategori->id,
            collect($api['kategori'])->firstWhere('id', $kategori->id)['id'],
        );

        $this->withSession($this->sesiPelanggan())
            ->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($kategori, $menu) {
                $props = $page->toArray()['props'];
                $this->assertCount(7, $props['kategori']);
                $this->assertSame('Topping Uji (2)', $props['menuFlat'][$menu->id]['nama']);
                $this->assertTrue(collect($props['kategori'])->contains('id', $kategori->id));
            });
    }

    public function test_menu_dine_in_tanpa_nomor_meja_tidak_mengirim_text_meja_null(): void
    {
        $this->withSession([
            'sbl_tipe' => 'dine-in',
            'sbl_nama' => 'Pelanggan Uji',
            'sbl_orang' => ['Pelanggan Uji'],
            'sbl_pelanggan_id' => 1,
        ])
            ->get(route('customer.menu'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Menu')
                ->where('tipe', 'dine-in')
                ->where('meja', null)
                ->where('qr', false));
    }

    /**
     * @return array<string, mixed>
     */
    private function sesiPelanggan(): array
    {
        return [
            'sbl_tipe' => 'dine-in',
            'sbl_meja' => 1,
            'sbl_nama' => 'Pelanggan Uji',
            'sbl_orang' => ['Pelanggan Uji'],
            'sbl_pelanggan_id' => 1,
        ];
    }

    private function actingAsStaff(string $role = 'kasir'): static
    {
        return $this->withSession([
            'sbl_staf' => ['id' => 1, 'role' => $role, 'nama' => 'Staf Uji', 'table' => $role === 'admin' ? 'pengguna' : 'kasir'],
        ]);
    }
}
