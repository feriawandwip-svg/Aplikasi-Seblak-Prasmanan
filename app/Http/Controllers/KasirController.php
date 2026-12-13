<?php

namespace App\Http\Controllers;

use App\Models\Pesanan;
use App\Models\PesananLog;
use App\Support\OmzetReport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class KasirController extends Controller
{
    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');
        $orders = Pesanan::with(['details', 'kuah'])->orderByDesc('id')->limit(50)->get();

        $ringkasan = OmzetReport::ringkasan();
        $omzetHarian = $ringkasan['hari_ini']['omzet'];
        $transaksiHarian = $ringkasan['hari_ini']['transaksi'];
        $omzetBulanan = $ringkasan['bulan_ini']['omzet'];
        $transaksiBulanan = $ringkasan['bulan_ini']['transaksi'];

        $akhirHari = now()->endOfDay();
        $hariIni = Pesanan::query()->whereBetween('dibuat_pada', [now()->startOfDay(), $akhirHari]);
        $menunggu = (int) (clone $hariIni)->where('status_pembayaran', 'pending')->where('status_pesanan', 'baru')->count();
        $diproses = (int) (clone $hariIni)->where('status_pesanan', 'disetujui_kasir')->count();
        $selesai = (int) (clone $hariIni)->where('status_pesanan', 'disajikan')->count();
        $batalHariIni = (int) (clone $hariIni)->where('status_pembayaran', 'batal')->count();
        $totalHariIni = (int) (clone $hariIni)->count();

        return Inertia::render('Staff/Kasir', [
            'staf' => $staf,
            'pending' => $orders->where('status_pembayaran', 'pending')->values(),
            'lunas' => $orders->where('status_pembayaran', 'lunas')->values(),
            'batal' => $orders->where('status_pembayaran', 'batal')->values(),
            'kpi' => [
                'omzet' => $omzetHarian,
                'lunas' => $transaksiHarian,
                'antrean' => (int) Pesanan::where('status_pesanan', 'disetujui_kasir')->count(),
                'pending' => (int) Pesanan::where('status_pembayaran', 'pending')->count(),
                'menunggu' => $menunggu,
                'diproses' => $diproses,
                'selesai' => $selesai,
                'batal' => $batalHariIni,
                'total_hari_ini' => $totalHariIni,
                'omzet_harian' => $omzetHarian,
                'transaksi_harian' => $transaksiHarian,
                'omzet_bulanan' => $omzetBulanan,
                'transaksi_bulanan' => $transaksiBulanan,
            ],
            'rekap_harian' => OmzetReport::rekapHarianTerakhir(),
            'rekap_bulanan' => OmzetReport::rekapBulananTerakhir(),
            'terlaris' => DB::table('pesanan_detail as d')
                ->join('pesanan as p', 'p.id', '=', 'd.id_pesanan')
                ->where('p.status_pembayaran', 'lunas')->whereDate('p.dibuat_pada', now()->toDateString())
                ->select('d.nama_barang', DB::raw('SUM(d.qty) as total'), DB::raw('SUM(d.subtotal) as omzet'))
                ->groupBy('d.nama_barang')->orderByDesc('total')->limit(5)->get(),
        ]);
    }

    public function confirmPaid(Request $request, $id)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            return back()->with('error', 'Mode baca saja.');
        }

        $confirmed = DB::transaction(function () use ($id, $staf) {
            $p = Pesanan::lockForUpdate()->findOrFail($id);
            if ($p->status_pembayaran !== 'pending') {
                return false;
            }
            $p->update([
                'status_pembayaran' => 'lunas',
                'status_pesanan' => 'disetujui_kasir',
                // Hanya staf dari tabel kasir yang boleh mengisi id_kasir (foreign key).
                'id_kasir' => $staf['role'] === 'kasir' ? $staf['id'] : null,
                'diperbarui_pada' => now(),
            ]);
            PesananLog::create(['id_pesanan' => $p->id, 'status_pembayaran' => 'lunas', 'status_pesanan' => 'disetujui_kasir', 'keterangan' => 'Kasir konfirmasi lunas & setujui', 'dibuat_pada' => now()]);

            return true;
        });

        return $confirmed
            ? back()->with('ok', 'Pesanan dikonfirmasi lunas.')
            : back()->with('error', 'Pesanan sudah diproses.');
    }

    public function cancel(Request $request, $id)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            return back()->with('error', 'Mode baca saja.');
        }

        $cancelled = DB::transaction(function () use ($id) {
            $p = Pesanan::lockForUpdate()->findOrFail($id);
            if ($p->status_pembayaran !== 'pending') {
                return false;
            }
            $p->update(['status_pembayaran' => 'batal', 'status_pesanan' => 'batal', 'diperbarui_pada' => now()]);
            PesananLog::create(['id_pesanan' => $p->id, 'status_pembayaran' => 'batal', 'status_pesanan' => 'batal', 'keterangan' => 'Dibatalkan kasir', 'dibuat_pada' => now()]);

            return true;
        });

        return $cancelled
            ? back()->with('ok', 'Pesanan dibatalkan.')
            : back()->with('error', 'Pesanan sudah diproses.');
    }
}
