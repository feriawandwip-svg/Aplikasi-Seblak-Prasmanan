<?php

namespace App\Http\Controllers;

use App\Http\Requests\ReorderKategoriRequest;
use App\Models\JenisKuah;
use App\Models\Kategori;
use App\Models\Kuah;
use App\Models\LevelPedas;
use App\Models\Meja;
use App\Models\MenuItem;
use App\Services\MenuKatalog;
use App\Support\StaffAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class StokController extends Controller
{
    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');
        $katalog = new MenuKatalog;

        $jenisKuah = \Illuminate\Support\Facades\Schema::hasTable('jenis_kuah')
            ? JenisKuah::orderBy('urutan')->orderBy('id')->get(['id','kode','nama','harga_tambahan','urutan','aktif','deskripsi_singkat'])
                ->map(fn ($r) => ['id'=>$r->id,'kode'=>$r->kode,'nama'=>$r->nama,'harga_tambahan'=>(float)$r->harga_tambahan,'urutan'=>(int)$r->urutan,'aktif'=>(bool)$r->aktif,'deskripsi_singkat'=>$r->deskripsi_singkat])->values()
            : collect();
        $levelPedas = \Illuminate\Support\Facades\Schema::hasTable('level_pedas')
            ? LevelPedas::query()->when(\Illuminate\Support\Facades\Schema::hasColumn('level_pedas','urutan'), fn($q)=>$q->orderBy('urutan'))->orderBy('level')
                ->get(array_values(array_filter(['level','nama_level','surcharge', \Illuminate\Support\Facades\Schema::hasColumn('level_pedas','urutan')?'urutan':null, \Illuminate\Support\Facades\Schema::hasColumn('level_pedas','aktif')?'aktif':null])))
                ->map(fn($r)=>['level'=>(int)$r->level,'nama_level'=>$r->nama_level,'surcharge'=>(float)$r->surcharge,'urutan'=>(int)($r->urutan ?? $r->level),'aktif'=>(bool)($r->aktif ?? true)])->values()
            : collect();

        return Inertia::render('Staff/Stok', [
            'staf' => $staf,
            'kategori' => $katalog->formatUntukStok(),
            'katalogVersi' => $katalog->versi(),
            // Props kuah & meja tetap dikirim untuk kompatibilitas kontrak Inertia
            // lama. Blok UI \"Manajemen Kuah\" diarsipkan (/menu memakai 3 tekstur kuah)
            // dan blok \"Meja / Tambah Meja\" dipindah ke /qr; route & endpoint
            // /stok/meja/* sengaja dipertahankan agar tidak memutus API existing.
            'kuah' => Kuah::orderBy('id')->get(['id', 'nama', 'harga', 'foto', 'aktif'])->map(fn ($k) => ['id' => $k->id, 'nama' => $k->nama, 'harga' => (float) $k->harga, 'foto' => $k->foto, 'aktif' => (bool) $k->aktif])->values(),
            'jenisKuah' => $jenisKuah,
            'levelPedas' => $levelPedas,
            'meja' => Meja::orderBy('nomor_meja')->get(['id', 'nomor_meja', 'aktif'])->map(fn ($m) => ['id' => $m->id, 'nomor_meja' => $m->nomor_meja, 'aktif' => (bool) $m->aktif])->values(),
        ]);
    }

    /**
     * Otorisasi server-side eksplisit untuk seluruh mutasi stok/kategori/meja.
     * Route `staff.auth:kasir,admin` sudah memblokir peran lain, tetapi penjagaan
     * ini memastikan controller tidak pernah bergantung pada penyembunyian UI.
     */
    private function guard(Request $request): void
    {
        StaffAccess::authorize($request, ['kasir', 'admin'], 'stok');
    }

    public function storeKategori(Request $request)
    {
        $this->guard($request);
        $data = $request->validate([
            'kode' => 'nullable|string|max:10',
            'nama' => 'required|string|max:50',
            'urutan' => 'nullable|integer|min:0',
        ]);

        $urutan = array_key_exists('urutan', $data) && $data['urutan'] !== null && $data['urutan'] !== ''
            ? (int) $data['urutan']
            : ((int) Kategori::max('urutan') + 1);

        Kategori::create([
            'kode' => $data['kode'] ?? null,
            'nama' => $data['nama'],
            'urutan' => $urutan,
            'aktif' => true,
        ]);

        return back()->with('ok', 'Kategori ditambahkan.');
    }

    /**
     * Simpan urutan kategori baru (drag-and-drop / tombol panah) dalam satu transaksi.
     */
    public function reorderKategori(ReorderKategoriRequest $request)
    {
        $this->guard($request);
        $ids = array_values(array_map('intval', $request->validated('ids')));
        $existing = Kategori::orderBy('urutan')->orderBy('id')->pluck('id')->map(fn ($id) => (int) $id)->all();

        // Pastikan hanya ID kategori yang valid; kategori yang tidak ikut dikirim
        // (mis. nonaktif/tidak tampil) dipertahankan di urutan akhir relatifnya.
        $unknown = array_values(array_diff($ids, $existing));
        if (! empty($unknown)) {
            return back()->with('error', 'Daftar urutan kategori tidak valid. Muat ulang halaman lalu coba lagi.');
        }

        $remaining = array_values(array_diff($existing, $ids));
        $final = array_values(array_merge($ids, $remaining));

        DB::transaction(function () use ($final) {
            foreach ($final as $index => $id) {
                Kategori::where('id', $id)->update(['urutan' => $index + 1]);
            }
        });

        return back()->with('ok', 'Urutan kategori disimpan.');
    }

    public function updateKategori(Request $request, $id)
    {
        $this->guard($request);
        $data = $request->validate([
            'kode' => 'nullable|string|max:10',
            'nama' => 'required|string|max:50',
            'urutan' => 'nullable|integer|min:0',
        ]);
        $kategori = Kategori::findOrFail($id);
        $kategori->update([
            'kode' => $data['kode'] ?? $kategori->kode,
            'nama' => $data['nama'],
            'urutan' => $data['urutan'] ?? 0,
        ]);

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
            'satuan' => 'nullable|string|max:30',
            'stok' => 'nullable|integer|min:0',
            'foto' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);
        $stok = $request->filled('stok') ? (int) $request->input('stok') : null;

        MenuItem::create([
            'id_kategori' => $data['id_kategori'],
            'nama' => $data['nama'],
            'harga_satuan' => $data['harga_satuan'],
            'satuan' => $data['satuan'] ?? 'porsi',
            // Stok awal menentukan ketersediaan: 0 = tidak tersedia, kosong = tanpa batas.
            'stok' => $stok,
            'aktif' => $stok === null || $stok > 0,
            'foto' => $this->simpanFoto($request, 'menu'),
        ]);

        return back()->with('ok', 'Menu ditambahkan.');
    }

    public function updateMenu(Request $request, $id)
    {
        $this->guard($request);
        $data = $request->validate([
            'id_kategori' => 'required|exists:kategori,id',
            'nama' => 'required|string|max:100',
            'harga_satuan' => 'required|numeric|min:0',
            'satuan' => 'nullable|string|max:30',
            'stok' => 'nullable|integer|min:0',
            'aktif' => 'nullable|boolean',
            'foto' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);
        $menu = MenuItem::findOrFail($id);
        $payload = [
            'id_kategori' => $data['id_kategori'],
            'nama' => $data['nama'],
            'harga_satuan' => $data['harga_satuan'],
            'satuan' => $data['satuan'] ?? ($menu->satuan ?: 'porsi'),
            'foto' => $this->simpanFoto($request, 'menu', $menu->foto),
        ];

        // Menu lama tanpa kolom stok tetap memakai status aktif yang sudah ada.
        if ($request->exists('stok')) {
            $stok = $request->filled('stok') ? (int) $request->input('stok') : null;
            $payload['stok'] = $stok;
            $payload['aktif'] = $stok === null || $stok > 0;
        } elseif ($request->exists('aktif')) {
            $payload['aktif'] = $request->boolean('aktif');
        }

        $menu->update($payload);

        return back()->with('ok', 'Menu diperbarui.');
    }

    public function destroyMenu(Request $request, $id)
    {
        $this->guard($request);
        $menu = MenuItem::findOrFail($id);
        $this->hapusFoto($menu->foto);
        $menu->delete();

        return back()->with('ok', 'Menu dihapus.');
    }

    /**
     * Hapus foto menu saja (tanpa menghapus data menu). Aman dipanggil walau
     * foto sudah kosong; file di storage dihapus bila ada.
     */
    public function destroyMenuFoto(Request $request, $id)
    {
        $this->guard($request);
        $menu = MenuItem::findOrFail($id);

        if (! empty($menu->foto)) {
            $this->hapusFoto($menu->foto);
            $menu->update(['foto' => null]);
        }

        return back()->with('ok', 'Foto menu dihapus.');
    }

    public function storeKuah(Request $request)
    {
        $this->guard($request);
        $data = $request->validate([
            'nama' => 'required|string|max:50',
            'harga' => 'required|numeric|min:0',
            'foto' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);
        Kuah::create([
            'nama' => $data['nama'],
            'harga' => $data['harga'],
            'foto' => $this->simpanFoto($request, 'kuah'),
            'aktif' => true,
        ]);

        return back()->with('ok', 'Kuah ditambahkan.');
    }

    public function updateKuah(Request $request, $id)
    {
        $this->guard($request);
        $data = $request->validate([
            'nama' => 'required|string|max:50',
            'harga' => 'required|numeric|min:0',
            'foto' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);
        $kuah = Kuah::findOrFail($id);
        $kuah->update([
            'nama' => $data['nama'],
            'harga' => $data['harga'],
            'foto' => $this->simpanFoto($request, 'kuah', $kuah->foto),
        ]);

        return back()->with('ok', 'Kuah diperbarui.');
    }

    public function destroyKuah(Request $request, $id)
    {
        $this->guard($request);
        $kuah = Kuah::findOrFail($id);
        $this->hapusFoto($kuah->foto);
        $kuah->delete();

        return back()->with('ok', 'Kuah dihapus.');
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

    /**
     * Simpan foto unggulan ke public/uploads/{folder} dan kembalikan path publiknya.
     */
    private function simpanFoto(Request $request, string $folder, ?string $lama = null): ?string
    {
        if (! $request->hasFile('foto')) {
            return $lama;
        }

        $file = $request->file('foto');
        $dir = public_path('uploads/'.$folder);
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        $nama = uniqid($folder.'-', true).'.'.$ext;
        $file->move($dir, $nama);

        $this->hapusFoto($lama);

        return '/uploads/'.$folder.'/'.$nama;
    }

    private function hapusFoto(?string $path): void
    {
        if (! $path || ! str_starts_with($path, '/uploads/')) {
            return;
        }

        $file = public_path(ltrim($path, '/'));
        if (is_file($file)) {
            @unlink($file);
        }
    }
}

