<?php

namespace App\Http\Controllers;

use App\Models\JenisKuah;
use App\Models\LevelPedas;
use App\Models\MenuItem;
use App\Models\Pesanan;
use App\Models\PesananRacikan;
use App\Support\StaffAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class MasterMenuController extends Controller
{
    private function guard(Request $request): void
    {
        StaffAccess::authorize($request, ['kasir', 'admin'], 'master-menu');
    }

    public function storeJenisKuah(Request $request)
    {
        $this->guard($request);
        $data = $request->validate([
            'kode' => ['nullable', 'string', 'max:30', 'regex:/^[a-z0-9_]+$/', Rule::unique('jenis_kuah', 'kode')],
            'nama' => ['required', 'string', 'max:60'],
            'harga_tambahan' => ['nullable', 'numeric', 'min:0'],
            'urutan' => ['nullable', 'integer', 'min:0'],
            'aktif' => ['nullable', 'boolean'],
            'deskripsi_singkat' => ['nullable', 'string', 'max:120'],
        ]);
        $kode = $data['kode'] ?? \Illuminate\Support\Str::of($data['nama'])->lower()->ascii()->replaceMatches('/[^a-z0-9]+/', '_')->trim('_')->toString();
        if ($kode === '') $kode = 'jenis_' . ((int) JenisKuah::max('id') + 1);
        if (JenisKuah::where('kode', $kode)->exists()) {
            return back()->with('error', 'Kode/slug jenis seblak sudah digunakan.');
        }
        JenisKuah::create([
            'kode' => $kode,
            'nama' => $data['nama'],
            'harga_tambahan' => $data['harga_tambahan'] ?? 0,
            'urutan' => array_key_exists('urutan', $data) && $data['urutan'] !== null ? (int) $data['urutan'] : ((int) JenisKuah::max('urutan') + 1),
            'aktif' => $request->boolean('aktif', true),
            'deskripsi_singkat' => $data['deskripsi_singkat'] ?? null,
        ]);
        return back()->with('ok', 'Jenis seblak/kuah ditambahkan.');
    }

    public function updateJenisKuah(Request $request, $id)
    {
        $this->guard($request);
        $row = JenisKuah::findOrFail($id);
        $data = $request->validate([
            'kode' => ['nullable', 'string', 'max:30', 'regex:/^[a-z0-9_]+$/', Rule::unique('jenis_kuah', 'kode')->ignore($row->id)],
            'nama' => ['required', 'string', 'max:60'],
            'harga_tambahan' => ['nullable', 'numeric', 'min:0'],
            'urutan' => ['nullable', 'integer', 'min:0'],
            'aktif' => ['nullable', 'boolean'],
            'deskripsi_singkat' => ['nullable', 'string', 'max:120'],
        ]);
        $kodeBaru = $data['kode'] ?? $row->kode;
        // Jika kode berubah dan sudah dipakai transaksi, blok untuk menjaga snapshot/konsistensi.
        if ($kodeBaru !== $row->kode) {
            $dipakai = Pesanan::where('jenis_seblak', $row->kode)->exists() || PesananRacikan::where('jenis_seblak', $row->kode)->exists();
            if ($dipakai) {
                return back()->with('error', 'Kode jenis seblak tidak dapat diubah karena sudah dipakai transaksi. Anda dapat mengubah nama/urutan/harga tambahan atau menonaktifkannya.');
            }
        }
        $row->update([
            'kode' => $kodeBaru,
            'nama' => $data['nama'],
            'harga_tambahan' => $data['harga_tambahan'] ?? 0,
            'urutan' => $data['urutan'] ?? $row->urutan,
            'aktif' => $request->has('aktif') ? $request->boolean('aktif') : $row->aktif,
            'deskripsi_singkat' => $data['deskripsi_singkat'] ?? null,
        ]);
        return back()->with('ok', 'Jenis seblak/kuah diperbarui.');
    }

    public function toggleJenisKuah(Request $request, $id)
    {
        $this->guard($request);
        $row = JenisKuah::findOrFail($id);
        $row->update(['aktif' => ! $row->aktif]);
        return back()->with('ok', $row->aktif ? 'Jenis seblak diaktifkan.' : 'Jenis seblak dinonaktifkan.');
    }

    public function destroyJenisKuah(Request $request, $id)
    {
        $this->guard($request);
        $row = JenisKuah::findOrFail($id);
        $dipakai = Pesanan::where('jenis_seblak', $row->kode)->exists() || PesananRacikan::where('jenis_seblak', $row->kode)->exists();
        if ($dipakai) {
            return back()->with('error', 'Jenis seblak sudah dipakai transaksi dan tidak dapat dihapus. Nonaktifkan saja agar riwayat tetap aman.');
        }
        $row->delete();
        return back()->with('ok', 'Jenis seblak dihapus.');
    }

    public function storeLevelPedas(Request $request)
    {
        $this->guard($request);
        $data = $request->validate([
            'level' => ['required', 'integer', 'min:0', 'max:99', Rule::unique('level_pedas', 'level')],
            'nama_level' => ['required', 'string', 'max:40'],
            'surcharge' => ['nullable', 'numeric', 'min:0'],
            'urutan' => ['nullable', 'integer', 'min:0'],
            'aktif' => ['nullable', 'boolean'],
        ]);
        LevelPedas::create([
            'level' => (int) $data['level'],
            'nama_level' => $data['nama_level'],
            'surcharge' => $data['surcharge'] ?? 0,
            'urutan' => array_key_exists('urutan', $data) && $data['urutan'] !== null ? (int) $data['urutan'] : ((int) LevelPedas::max('urutan') + 1),
            'aktif' => $request->boolean('aktif', true),
        ]);
        return back()->with('ok', 'Level pedas ditambahkan.');
    }

    public function updateLevelPedas(Request $request, $level)
    {
        $this->guard($request);
        $row = LevelPedas::findOrFail((int) $level);
        $data = $request->validate([
            'nama_level' => ['required', 'string', 'max:40'],
            'surcharge' => ['nullable', 'numeric', 'min:0'],
            'urutan' => ['nullable', 'integer', 'min:0'],
            'aktif' => ['nullable', 'boolean'],
        ]);
        $row->update([
            'nama_level' => $data['nama_level'],
            'surcharge' => $data['surcharge'] ?? 0,
            'urutan' => $data['urutan'] ?? $row->urutan,
            'aktif' => $request->has('aktif') ? $request->boolean('aktif') : $row->aktif,
        ]);
        return back()->with('ok', 'Level pedas diperbarui.');
    }

    public function toggleLevelPedas(Request $request, $level)
    {
        $this->guard($request);
        $row = LevelPedas::findOrFail((int) $level);
        $row->update(['aktif' => ! $row->aktif]);
        return back()->with('ok', $row->aktif ? 'Level pedas diaktifkan.' : 'Level pedas dinonaktifkan.');
    }

    public function destroyLevelPedas(Request $request, $level)
    {
        $this->guard($request);
        $row = LevelPedas::findOrFail((int) $level);
        $dipakai = Pesanan::where('level', $row->level)->exists() || PesananRacikan::where('level', $row->level)->exists();
        if ($dipakai) {
            return back()->with('error', 'Level pedas sudah dipakai transaksi dan tidak dapat dihapus. Nonaktifkan saja agar riwayat tetap aman.');
        }
        try {
            $row->delete();
        } catch (\Throwable $e) {
            return back()->with('error', 'Level pedas tidak dapat dihapus karena masih terhubung dengan data lain.');
        }
        return back()->with('ok', 'Level pedas dihapus.');
    }
}
