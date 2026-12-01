<?php

namespace App\Http\Controllers;

use App\Models\Kategori;
use App\Models\Kuah;
use App\Models\Meja;
use App\Models\MenuItem;
use Illuminate\Http\Request;
use Inertia\Inertia;

class StokController extends Controller
{
    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');
        $kategori = Kategori::orderBy('urutan')->orderBy('id')->get();
        $data = $kategori->map(fn ($k) => [
            'id' => $k->id, 'nama' => $k->nama, 'urutan' => $k->urutan,
            'items' => MenuItem::where('id_kategori', $k->id)->orderByDesc('aktif')->orderBy('id')
                ->get(['id', 'id_kategori', 'nama', 'harga_satuan', 'aktif'])->map(fn ($m) => [
                    'id' => $m->id, 'id_kategori' => $m->id_kategori, 'nama' => $m->nama, 'harga' => (float) $m->harga_satuan, 'aktif' => (bool) $m->aktif,
                ])->values(),
        ])->values();

        return Inertia::render('Staff/Stok', [
            'staf' => $staf,
            'kategori' => $data,
            'kuah' => Kuah::orderBy('id')->get(['id', 'nama', 'harga', 'aktif'])->map(fn ($k) => ['id' => $k->id, 'nama' => $k->nama, 'harga' => (float) $k->harga, 'aktif' => (bool) $k->aktif])->values(),
            'meja' => Meja::orderBy('nomor_meja')->get(['id', 'nomor_meja', 'aktif'])->map(fn ($m) => ['id' => $m->id, 'nomor_meja' => $m->nomor_meja, 'aktif' => (bool) $m->aktif])->values(),
        ]);
    }

    private function guard(Request $request)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            abort(back()->with('error', 'Mode baca saja.'));
        }
    }

    public function storeKategori(Request $request)
    {
        $this->guard($request);
        $data = $request->validate(['nama' => 'required|string|max:50', 'urutan' => 'nullable|integer|min:0']);
        Kategori::create(['nama' => $data['nama'], 'urutan' => $data['urutan'] ?? 0]);

        return back()->with('ok', 'Kategori ditambahkan.');
    }

    public function updateKategori(Request $request, $id)
    {
        $this->guard($request);
        $data = $request->validate(['nama' => 'required|string|max:50', 'urutan' => 'nullable|integer|min:0']);
        Kategori::findOrFail($id)->update(['nama' => $data['nama'], 'urutan' => $data['urutan'] ?? 0]);

        return back()->with('ok', 'Kategori diperbarui.');
    }

    public function destroyKategori(Request $request, $id)
    {
        $this->guard($request);
        $k = Kategori::findOrFail($id);
        if ($k->menuItems()->exists()) {
            return back()->with('error', 'Kategori masih memiliki menu.');
        }
        $k->delete();

        return back()->with('ok', 'Kategori dihapus.');
    }

    public function storeMenu(Request $request)
    {
        $this->guard($request);
        $data = $request->validate([
            'id_kategori' => 'required|exists:kategori,id',
            'nama' => 'required|string|max:100',
            'harga_satuan' => 'required|numeric|min:0',
            'aktif' => 'nullable|boolean',
        ]);
        MenuItem::create(['id_kategori' => $data['id_kategori'], 'nama' => $data['nama'], 'harga_satuan' => $data['harga_satuan'], 'aktif' => $request->boolean('aktif', true)]);

        return back()->with('ok', 'Menu ditambahkan.');
    }

    public function updateMenu(Request $request, $id)
    {
        $this->guard($request);
        $data = $request->validate([
            'id_kategori' => 'required|exists:kategori,id',
            'nama' => 'required|string|max:100',
            'harga_satuan' => 'required|numeric|min:0',
            'aktif' => 'nullable|boolean',
        ]);
        MenuItem::findOrFail($id)->update(['id_kategori' => $data['id_kategori'], 'nama' => $data['nama'], 'harga_satuan' => $data['harga_satuan'], 'aktif' => $request->boolean('aktif')]);

        return back()->with('ok', 'Menu diperbarui.');
    }

    public function destroyMenu(Request $request, $id)
    {
        $this->guard($request);
        MenuItem::findOrFail($id)->delete();

        return back()->with('ok', 'Menu dihapus.');
    }

    public function toggleMenu(Request $request, $id)
    {
        $this->guard($request);
        $m = MenuItem::findOrFail($id);
        $m->update(['aktif' => ! $m->aktif]);

        return back()->with('ok', 'Status menu diperbarui.');
    }

    public function storeKuah(Request $request)
    {
        $this->guard($request);
        $data = $request->validate(['nama' => 'required|string|max:50', 'harga' => 'required|numeric|min:0', 'aktif' => 'nullable|boolean']);
        Kuah::create(['nama' => $data['nama'], 'harga' => $data['harga'], 'aktif' => $request->boolean('aktif', true)]);

        return back()->with('ok', 'Kuah ditambahkan.');
    }

    public function updateKuah(Request $request, $id)
    {
        $this->guard($request);
        $data = $request->validate(['nama' => 'required|string|max:50', 'harga' => 'required|numeric|min:0', 'aktif' => 'nullable|boolean']);
        Kuah::findOrFail($id)->update(['nama' => $data['nama'], 'harga' => $data['harga'], 'aktif' => $request->boolean('aktif')]);

        return back()->with('ok', 'Kuah diperbarui.');
    }

    public function destroyKuah(Request $request, $id)
    {
        $this->guard($request);
        Kuah::findOrFail($id)->delete();

        return back()->with('ok', 'Kuah dihapus.');
    }

    public function toggleKuah(Request $request, $id)
    {
        $this->guard($request);
        $k = Kuah::findOrFail($id);
        $k->update(['aktif' => ! $k->aktif]);

        return back()->with('ok', 'Status kuah diperbarui.');
    }

    public function storeMeja(Request $request)
    {
        $this->guard($request);
        $data = $request->validate(['nomor_meja' => 'required|integer|min:1|unique:meja,nomor_meja', 'aktif' => 'nullable|boolean']);
        Meja::create(['nomor_meja' => $data['nomor_meja'], 'aktif' => $request->boolean('aktif', true)]);

        return back()->with('ok', 'Meja ditambahkan.');
    }

    public function updateMeja(Request $request, $id)
    {
        $this->guard($request);
        $m = Meja::findOrFail($id);
        $data = $request->validate(['nomor_meja' => 'required|integer|min:1|unique:meja,nomor_meja,'.$m->id, 'aktif' => 'nullable|boolean']);
        $m->update(['nomor_meja' => $data['nomor_meja'], 'aktif' => $request->boolean('aktif')]);

        return back()->with('ok', 'Meja diperbarui.');
    }

    public function destroyMeja(Request $request, $id)
    {
        $this->guard($request);
        Meja::findOrFail($id)->delete();

        return back()->with('ok', 'Meja dihapus.');
    }

    public function toggleMeja(Request $request, $id)
    {
        $this->guard($request);
        $m = Meja::findOrFail($id);
        $m->update(['aktif' => ! $m->aktif]);

        return back()->with('ok', 'Status meja diperbarui.');
    }
}
