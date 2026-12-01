<?php

namespace App\Http\Controllers;

use App\Models\Pesanan;
use App\Models\PesananLog;
use Illuminate\Http\Request;

class DapurController extends Controller
{
    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');
        $orders = Pesanan::with(['details', 'kuah'])->where('status_pesanan', 'disetujui_kasir')->orderBy('id')->get();

        return view('staff.dapur', compact('staf', 'orders'));
    }

    public function finish(Request $request, $id)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            abort(403);
        }
        $p = Pesanan::findOrFail($id);
        if ($p->status_pesanan !== 'disetujui_kasir') {
            return back();
        }
        $p->update(['status_pesanan' => 'disajikan', 'id_dapur' => $staf['id'] ?? null]);
        PesananLog::create(['id_pesanan' => $p->id, 'status_pembayaran' => $p->status_pembayaran, 'status_pesanan' => 'disajikan', 'keterangan' => 'Pesanan selesai dimasak']);

        return back()->with('ok', 'Pesanan selesai.');
    }
}
