<?php

namespace App\Http\Controllers;

use App\Models\Meja;
use App\Support\StaffAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class QrController extends Controller
{
    public function index(Request $request)
    {
        $meja = (int) $request->query('meja', 1);
        $mode = $request->query('mode') === 'takeaway' ? 'takeaway' : 'meja';

        $mejaData = Meja::orderBy('nomor_meja')->get(['id', 'nomor_meja', 'aktif'])
            ->map(fn ($m) => ['id' => $m->id, 'nomor_meja' => (int) $m->nomor_meja, 'aktif' => (bool) $m->aktif])
            ->values();
        $mejaAktif = $mejaData->where('aktif', true)->pluck('nomor_meja')->values();

        if (! $mejaAktif->contains($meja)) {
            $meja = (int) ($mejaAktif->first() ?? $mejaData->first()['nomor_meja'] ?? 1);
        }

        $url = url('/menu?meja='.$meja);
        $urlTakeaway = url('/menu?tipe=takeaway');

        return Inertia::render('Staff/Qr', [
            'meja' => $meja,
            'mode' => $mode,
            'mejaList' => $mejaAktif,
            'mejaData' => $mejaData,
            'url' => $url,
            'urlTakeaway' => $urlTakeaway,
        ]);
    }

    public function store(Request $request)
    {
        $this->guard($request);
        $data = $request->validate(['nomor_meja' => 'required|integer|min:1|unique:meja,nomor_meja']);
        Meja::create(['nomor_meja' => $data['nomor_meja'], 'aktif' => true]);

        return back()->with('ok', 'Meja '.$data['nomor_meja'].' ditambahkan. QR siap digunakan.');
    }

    public function generate(Request $request)
    {
        $this->guard($request);
        $data = $request->validate([
            'jumlah' => 'required|integer|min:1|max:200',
        ]);

        $jumlah = (int) $data['jumlah'];
        $ada = Meja::pluck('nomor_meja')->map(fn ($n) => (int) $n)->all();
        $dibuat = [];
        $nomor = 1;
        while (count($dibuat) < $jumlah && $nomor <= 500) {
            if (! in_array($nomor, $ada, true)) {
                Meja::create(['nomor_meja' => $nomor, 'aktif' => true]);
                $dibuat[] = $nomor;
                $ada[] = $nomor;
            }
            $nomor++;
        }

        if (count($dibuat) === 0) {
            return back()->with('error', 'Tidak ada nomor meja baru yang bisa dibuat.');
        }

        return back()->with('ok', count($dibuat).' meja baru ditambahkan (Meja '.implode(', ', array_slice($dibuat, 0, 5)).(count($dibuat) > 5 ? ', ...' : '').').');
    }

    public function update(Request $request, $id)
    {
        $this->guard($request);
        $m = Meja::findOrFail($id);
        $data = $request->validate([
            'nomor_meja' => 'required|integer|min:1|unique:meja,nomor_meja,'.$m->id,
            'aktif' => ['nullable', 'boolean'],
        ]);
        $lama = $m->nomor_meja;
        $perubahan = ['nomor_meja' => (int) $data['nomor_meja']];
        if (array_key_exists('aktif', $data) && $data['aktif'] !== null) {
            $perubahan['aktif'] = (bool) $data['aktif'];
        }
        $m->update($perubahan);

        $pesan = 'Meja '.$lama.' diperbarui menjadi Meja '.$perubahan['nomor_meja'].'. QR ikut diperbarui.';
        if (array_key_exists('aktif', $perubahan)) {
            $pesan .= ' Status: '.($perubahan['aktif'] ? 'Aktif' : 'Nonaktif').'.';
        }

        return back()->with('ok', $pesan);
    }

    public function toggle(Request $request, $id)
    {
        $this->guard($request);
        $m = Meja::findOrFail($id);
        $m->update(['aktif' => ! $m->aktif]);

        return back()->with('ok', 'Meja '.$m->nomor_meja.' '.($m->aktif ? 'diaktifkan' : 'dinonaktifkan').'.');
    }

    public function destroy(Request $request, $id)
    {
        $this->guard($request);
        $m = Meja::findOrFail($id);
        $nomor = $m->nomor_meja;

        // Lindungi riwayat transaksi & pelanggan yang masih merujuk meja ini:
        // nonaktifkan saja bila sudah dipakai.
        $dipakai = DB::table('pesanan')->where('no_meja', $nomor)->exists()
            || (Schema::hasColumn('pelanggan', 'id_meja') && DB::table('pelanggan')->where('id_meja', $m->id)->exists());
        if ($dipakai) {
            return back()->with('error', 'Meja '.$nomor.' sudah terkait transaksi/pelanggan dan tidak dapat dihapus. Nonaktifkan saja agar riwayat tetap aman.');
        }

        $m->delete();

        return back()->with('ok', 'Meja '.$nomor.' dan QR-nya dihapus.');
    }

    private function guard(Request $request): void
    {
        StaffAccess::authorize($request, ['kasir', 'admin'], 'qr');
    }
}
