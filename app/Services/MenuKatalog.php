<?php

namespace App\Services;

use App\Models\Kategori;
use App\Models\MenuItem;
use Illuminate\Database\Eloquent\Collection;

/**
 * Satu sumber data kategori & topping yang dipakai bersama oleh
 * /stok, /menu, dan /api/menu agar perubahan staf langsung konsisten.
 *
 * Tidak ada tabel/kolom baru di sini: seluruh data dibaca langsung dari
 * `kategori` dan `menu_item` yang sama seperti transaksi lama.
 */
class MenuKatalog
{
    /**
     * Item tersedia: aktif dan (stok tak terbatas atau stok > 0).
     */
    public static function tersedia(MenuItem $item): bool
    {
        return (bool) $item->aktif && ($item->stok === null || (int) $item->stok > 0);
    }

    /**
     * Kategori aktif beserta item yang siap dipesan, urutan identik dengan /stok.
     *
     * @return Collection<int, Kategori>
     */
    public function kategoriUntukPelanggan(): Collection
    {
        return Kategori::with(['menuItems' => fn ($query) => $query
            ->where('aktif', 1)
            ->where(fn ($q) => $q->whereNull('stok')->orWhere('stok', '>', 0))
            ->orderBy('id')])
            ->where('aktif', 1)
            ->whereHas('menuItems', fn ($query) => $query
                ->where('aktif', 1)
                ->where(fn ($q) => $q->whereNull('stok')->orWhere('stok', '>', 0)))
            ->orderBy('urutan')->orderBy('id')->get();
    }

    /**
     * Format kategori + item untuk props Inertia /menu dan respons /api/menu.
     *
     * @param  ?Collection<int, Kategori>  $kategori
     * @return array<int, array<string, mixed>>
     */
    public function formatUntukPelanggan(?Collection $kategori = null): array
    {
        $kategori ??= $this->kategoriUntukPelanggan();

        return $kategori->map(fn (Kategori $k) => [
            'id' => $k->id,
            'kode' => $k->kode,
            'nama' => $k->nama,
            'items' => $k->menuItems
                ->filter(fn (MenuItem $m) => self::tersedia($m))
                ->map(fn (MenuItem $m) => $this->formatItem($m))->values()->all(),
        ])->values()->all();
    }

    /**
     * Peta id item -> data item untuk keranjang, checkout, dan validasi pesanan.
     *
     * @param  array<int, array<string, mixed>>  $kategori
     * @return array<int|string, array<string, mixed>>
     */
    public function formatMenuFlat(array $kategori): array
    {
        $flat = [];
        foreach ($kategori as $k) {
            foreach ($k['items'] as $item) {
                $flat[$item['id']] = $item;
            }
        }

        return $flat;
    }

    /**
     * Format item yang dipakai pelanggan (nama, harga, porsi, foto, status).
     *
     * @return array<string, mixed>
     */
    public function formatItem(MenuItem $m): array
    {
        return [
            'id' => $m->id,
            'nama' => $m->nama,
            'harga' => (float) $m->harga_satuan,
            'satuan' => $m->satuan ?: 'porsi',
            'foto' => $m->foto,
            'stok' => $m->stok === null ? null : (int) $m->stok,
            'habis' => ! self::tersedia($m),
        ];
    }

    /**
     * Daftar lengkap untuk /stok: kategori aktif + seluruh item (termasuk nonaktif).
     *
     * @return array<int, array<string, mixed>>
     */
    public function formatUntukStok(): array
    {
        return Kategori::where('aktif', 1)->orderBy('urutan')->orderBy('id')->get()
            ->map(fn (Kategori $k) => [
                'id' => $k->id,
                'kode' => $k->kode,
                'nama' => $k->nama,
                'urutan' => $k->urutan,
                'items' => MenuItem::where('id_kategori', $k->id)
                    ->orderByDesc('aktif')->orderBy('id')
                    ->get(['id', 'id_kategori', 'nama', 'harga_satuan', 'satuan', 'stok', 'foto', 'aktif'])
                    ->map(fn (MenuItem $m) => [
                        'id' => $m->id,
                        'id_kategori' => $m->id_kategori,
                        'nama' => $m->nama,
                        'harga' => (float) $m->harga_satuan,
                        'satuan' => $m->satuan ?: 'porsi',
                        'stok' => $m->stok === null ? null : (int) $m->stok,
                        'foto' => $m->foto,
                        'aktif' => self::tersedia($m),
                    ])->values()->all(),
            ])->values()->all();
    }

    /**
     * Sidik jari isi katalog: stabil bila tak ada perubahan, langsung berubah
     * saat staf mengubah kategori, nama, harga, stok, status, atau foto item.
     */
    public function versi(): string
    {
        $kategori = Kategori::orderBy('urutan')->orderBy('id')->get(['id', 'kode', 'nama', 'urutan', 'aktif']);
        $item = MenuItem::orderBy('id')->get(['id', 'id_kategori', 'nama', 'harga_satuan', 'satuan', 'stok', 'foto', 'aktif']);

        return md5(json_encode([
            'kategori' => $kategori->toArray(),
            'item' => $item->map(fn (MenuItem $m) => [
                'id' => $m->id,
                'id_kategori' => $m->id_kategori,
                'nama' => $m->nama,
                'harga_satuan' => (float) $m->harga_satuan,
                'satuan' => $m->satuan,
                'stok' => $m->stok === null ? null : (int) $m->stok,
                'foto' => $m->foto,
                'aktif' => self::tersedia($m),
            ])->all(),
        ]));
    }
}
