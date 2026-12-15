<?php

namespace App\Http\Controllers;

use App\Models\Pesanan;
use App\Models\PesananLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class DapurController extends Controller
{
    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');

        $base = Pesanan::with(['details', 'kuah', 'racikan.kuah', 'racikan.details']);

        $aktif = (clone $base)
            ->where('status_pesanan', 'disetujui_kasir')
            ->orderBy('id')
            ->get();

        // Riwayat pesanan selesai (paling baru dulu) untuk koki.
        $selesai = (clone $base)
            ->where('status_pesanan', 'disajikan')
            ->orderByDesc('diperbarui_pada')
            ->orderByDesc('id')
            ->limit(120)
            ->get();

        return Inertia::render('Staff/Dapur', [
            'staf' => $staf,
            // `orders` dipertahankan untuk kompatibilitas; UI memakai `aktif`.
            'orders' => $aktif,
            'aktif' => $aktif,
            'selesai' => $selesai,
        ]);
    }

    public function finish(Request $request, $id)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            return back()->with('error', 'Mode baca saja.');
        }

        $finished = DB::transaction(function () use ($id, $staf) {
            $p = Pesanan::lockForUpdate()->findOrFail($id);
            if ($p->status_pesanan !== 'disetujui_kasir') {
                return false;
            }
            $p->update([
                'status_pesanan' => 'disajikan',
                // Hanya staf dari tabel dapur yang boleh mengisi id_dapur (foreign key).
                'id_dapur' => $staf['role'] === 'dapur' ? $staf['id'] : null,
                'diperbarui_pada' => now(),
            ]);
            PesananLog::create(['id_pesanan' => $p->id, 'status_pembayaran' => $p->status_pembayaran, 'status_pesanan' => 'disajikan', 'keterangan' => 'Pesanan selesai dimasak', 'dibuat_pada' => now()]);

            return true;
        });

        return $finished
            ? back()->with('ok', 'Pesanan selesai.')
            : back()->with('error', 'Status pesanan tidak valid.');
    }
}
