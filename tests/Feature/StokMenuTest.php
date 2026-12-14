<?php

namespace Tests\Feature;

use App\Models\Kategori;
use App\Models\MenuItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StokMenuTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_kasir_can_add_menu_with_initial_stock_and_no_photo(): void
    {
        $kategori = Kategori::orderBy('urutan')->firstOrFail();

        $this->actingAsStaff('kasir')
            ->post(route('stok.menu.store'), [
                'id_kategori' => $kategori->id,
                'nama' => 'Seblak Uji Stok',
                'harga_satuan' => 15000,
                'satuan' => 'porsi kecil',
                'stok' => 8,
            ])
            ->assertRedirect()
            ->assertSessionHas('ok');

        $menu = MenuItem::where('nama', 'Seblak Uji Stok')->firstOrFail();

        $this->assertSame($kategori->id, $menu->id_kategori);
        $this->assertSame(15000.0, (float) $menu->harga_satuan);
        $this->assertSame('porsi kecil', $menu->satuan);
        $this->assertSame(8, $menu->stok);
        $this->assertTrue($menu->aktif);
        $this->assertNull($menu->foto);
    }

    public function test_menu_with_zero_stock_is_created_as_unavailable(): void
    {
        $kategori = Kategori::firstOrFail();

        $this->actingAsStaff('kasir')
            ->post(route('stok.menu.store'), [
                'id_kategori' => $kategori->id,
                'nama' => 'Menu Stok Kosong',
                'harga_satuan' => 5000,
                'stok' => 0,
            ])
            ->assertSessionHas('ok');

        $menu = MenuItem::where('nama', 'Menu Stok Kosong')->firstOrFail();

        $this->assertSame(0, $menu->stok);
        $this->assertFalse($menu->aktif);

        $this->actingAsStaff('kasir')
            ->get(route('stok.index'))
            ->assertInertia(function (Assert $page) use ($menu) {
                $page->component('Staff/Stok');

                $props = $page->toArray()['props'];
                $item = collect($props['kategori'])
                    ->flatMap(fn ($kategori) => $kategori['items'])
                    ->firstWhere('id', $menu->id);

                $this->assertNotNull($item);
                $this->assertSame(0, $item['stok']);
                $this->assertFalse($item['aktif']);
            });
    }

    public function test_menu_without_initial_stock_remains_available_for_compatibility(): void
    {
        $kategori = Kategori::firstOrFail();

        $this->actingAsStaff('kasir')
            ->post(route('stok.menu.store'), [
                'id_kategori' => $kategori->id,
                'nama' => 'Menu Tanpa Batas',
                'harga_satuan' => 7000,
            ])
            ->assertSessionHas('ok');

        $menu = MenuItem::where('nama', 'Menu Tanpa Batas')->firstOrFail();

        $this->assertNull($menu->stok);
        $this->assertTrue($menu->aktif);
    }

    public function test_updating_stock_recomputes_availability(): void
    {
        $menu = MenuItem::where('aktif', 1)->firstOrFail();

        $this->actingAsStaff('admin')
            ->put(route('stok.menu.update', $menu->id), [
                'id_kategori' => $menu->id_kategori,
                'nama' => $menu->nama,
                'harga_satuan' => $menu->harga_satuan,
                'satuan' => $menu->satuan,
                'stok' => 0,
            ])
            ->assertRedirect()
            ->assertSessionHas('ok');

        $menu->refresh();
        $this->assertSame(0, $menu->stok);
        $this->assertFalse($menu->aktif);

        $this->actingAsStaff('admin')
            ->put(route('stok.menu.update', $menu->id), [
                'id_kategori' => $menu->id_kategori,
                'nama' => $menu->nama,
                'harga_satuan' => $menu->harga_satuan,
                'satuan' => $menu->satuan,
                'stok' => 4,
            ])
            ->assertSessionHas('ok');

        $menu->refresh();
        $this->assertSame(4, $menu->stok);
        $this->assertTrue($menu->aktif);
    }

    public function test_new_menu_requires_an_existing_category(): void
    {
        $this->actingAsStaff('kasir')
            ->post(route('stok.menu.store'), [
                'id_kategori' => 999999,
                'nama' => 'Menu Kategori Palsu',
                'harga_satuan' => 5000,
                'stok' => 1,
            ])
            ->assertSessionHasErrors('id_kategori');

        $this->assertDatabaseMissing('menu_item', ['nama' => 'Menu Kategori Palsu']);
    }

    public function test_pemilik_cannot_add_menu(): void
    {
        $kategori = Kategori::firstOrFail();

        $this->actingAsStaff('pemilik')
            ->post(route('stok.menu.store'), [
                'id_kategori' => $kategori->id,
                'nama' => 'Menu Pemilik',
                'harga_satuan' => 9000,
                'stok' => 2,
            ])
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertDatabaseMissing('menu_item', ['nama' => 'Menu Pemilik']);
    }

    private function actingAsStaff(string $role, int $id = 1): static
    {
        return $this->withSession([
            'sbl_staf' => ['id' => $id, 'role' => $role, 'nama' => 'Staf Uji', 'table' => 'kasir'],
        ]);
    }
}
