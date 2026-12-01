<?php

namespace App\Http\Controllers;

use App\Models\Pesanan;
use App\Models\PesananLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class KasirController extends Controller
{
    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');
        $orders = Pesanan::with(['details', 'kuah'])->orderByDesc('id')->limit(50)->get();
        $pending = $orders->where('status_pembayaran', 'pending')->values();
        $lunas = $orders->where('status_pembayaran', 'lunas')->values();
        $batal = $orders->where('status_pembayaran', 'batal')->values();

        $today = now()->toDateString();
        $omzet = (float) Pesanan::where('status_pembayaran', 'lunas')->whereDate('dibuat_pada', $today)->sum('tot_harga');
        $jmlLunas = (int) Pesanan::where('status_pembayaran', 'lunas')->whereDate('dibuat_pada', $today)->count();
        $antrean = (int) Pesanan::where('status_pesanan', 'disetujui_kasir')->count();
        $terlaris = DB::table('pesanan_detail as d')
            ->join('pesanan as p', 'p.id', '=', 'd.id_pesanan')
            ->where('p.status_pembayaran', 'lunas')->whereDate('p.dibuat_pada', $today)
            ->select('d.nama_barang', DB::raw('SUM(d.qty) as total'), DB::raw('SUM(d.subtotal) as omzet'))
            ->groupBy('d.nama_barang')->orderByDesc('total')->limit(5)->get();

        return view('staff.kasir', compact('staf', 'pending', 'lunas', 'batal', 'omzet', 'jmlLunas', 'antrean', 'terlaris'));
    }

    public function confirmPaid(Request $request, $id)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            abort(403);
        }
        $p = Pesanan::findOrFail($id);
        if ($p->status_pembayaran !== 'pending') {
            return back();
        }
        $p->update(['status_pembayaran' => 'lunas', 'status_pesanan' => 'disetujui_kasir', 'id_kasir' => $staf['id'] ?? null]);
        PesananLog::create(['id_pesanan' => $p->id, 'status_pembayaran' => 'lunas', 'status_pesanan' => 'disetujui_kasir', 'keterangan' => 'Kasir konfirmasi lunas & setujui']);

        return back()->with('ok', 'Pesanan dikonfirmasi lunas.');
    }

    public function cancel(Request $request, $id)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            abort(403);
        }
        $p = Pesanan::findOrFail($id);
        if ($p->status_pembayaran !== 'pending') {
            return back();
        }
        $p->update(['status_pembayaran' => 'batal', 'status_pesanan' => 'batal']);
        PesananLog::create(['id_pesanan' => $p->id, 'status_pembayaran' => 'batal', 'status_pesanan' => 'batal', 'keterangan' => 'Dibatalkan kasir']);

        return back()->with('ok', 'Pesanan dibatalkan.');
    }
}
