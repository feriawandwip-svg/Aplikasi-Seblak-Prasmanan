<?php

namespace App\Http\Controllers;

use App\Models\Meja;
use Illuminate\Http\Request;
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
        $data = $request->validate(['nomor_meja' => 'required|integer|min:1|unique:meja,nomor_meja,'.$m->id]);
        $lama = $m->nomor_meja;
        $m->update(['nomor_meja' => $data['nomor_meja']]);

        return back()->with('ok', 'Meja '.$lama.' diperbarui menjadi Meja '.$m->nomor_meja.'. QR ikut diperbarui.');
    }

    public function destroy(Request $request, $id)
    {
        $this->guard($request);
        $m = Meja::findOrFail($id);
        $nomor = $m->nomor_meja;
        $m->delete();

        return back()->with('ok', 'Meja '.$nomor.' dan QR-nya dihapus.');
    }

    private function guard(Request $request): void
    {
        $staf = $request->attributes->get('staf');
        if (($staf['role'] ?? null) === 'pemilik') {
            abort(back()->with('error', 'Mode baca saja.'));
        }
    }
}
