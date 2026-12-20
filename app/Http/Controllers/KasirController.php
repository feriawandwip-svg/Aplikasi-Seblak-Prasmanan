<?php

namespace App\Http\Controllers;

use App\Models\Pesanan;
use App\Models\PesananLog;
use App\Support\AuditLog;
use App\Support\OmzetReport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class KasirController extends Controller
{
    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');
        $orders = Pesanan::with(['details', 'kuah', 'racikan.kuah', 'racikan.details'])->orderByDesc('id')->limit(50)->get();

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
            'terlaris' => OmzetReport::itemTerlaris(now()->startOfDay(), now()->endOfDay(), 5),
        ]);
    }

    public function confirmPaid(Request $request, $id)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            return back()->with('error', 'Mode baca saja.');
        }

        $approvedAt = now();
        $confirmed = DB::transaction(function () use ($id, $staf, $approvedAt) {
            $p = Pesanan::lockForUpdate()->findOrFail($id);
            if ($p->status_pembayaran !== 'pending') {
                return false;
            }
            $p->update([
                'status_pembayaran' => 'lunas',
                'status_pesanan' => 'disetujui_kasir',
                // Hanya staf dari tabel kasir yang boleh mengisi id_kasir (foreign key).
                'id_kasir' => $staf['role'] === 'kasir' ? $staf['id'] : $p->id_kasir,
                'approved_by_type' => $staf['table'] ?? $staf['role'],
                'approved_by_id' => $staf['id'] ?? null,
                'approved_by_name' => $staf['nama'] ?? null,
                'approved_at' => $approvedAt,
                'diperbarui_pada' => $approvedAt,
            ]);
            PesananLog::create(['id_pesanan' => $p->id, 'status_pembayaran' => 'lunas', 'status_pesanan' => 'disetujui_kasir', 'keterangan' => 'Kasir konfirmasi lunas & setujui', 'dibuat_pada' => $approvedAt]);

            return $p;
        });

        if (! $confirmed) {
            return back()->with('error', 'Pesanan sudah diproses.');
        }

        AuditLog::record($request, 'approve_order', 'pesanan', "Menyetujui pesanan {$confirmed->kode}", [
            'kode' => $confirmed->kode,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disetujui_kasir',
            'approved_by_name' => $staf['nama'] ?? null,
            'approved_at' => $approvedAt->toDateTimeString(),
        ], 'pesanan', $confirmed->id);

        return back()->with('ok', 'Pesanan dikonfirmasi lunas.');
    }

    public function cancel(Request $request, $id)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            return back()->with('error', 'Mode baca saja.');
        }

        $pesanan = null;
        $cancelled = DB::transaction(function () use ($id, &$pesanan) {
            $p = Pesanan::lockForUpdate()->findOrFail($id);
            if ($p->status_pembayaran !== 'pending') {
                return false;
            }
            $p->update(['status_pembayaran' => 'batal', 'status_pesanan' => 'batal', 'diperbarui_pada' => now()]);
            PesananLog::create(['id_pesanan' => $p->id, 'status_pembayaran' => 'batal', 'status_pesanan' => 'batal', 'keterangan' => 'Dibatalkan kasir', 'dibuat_pada' => now()]);
            $pesanan = $p;

            return true;
        });

        if (! $cancelled) {
            return back()->with('error', 'Pesanan sudah diproses.');
        }

        AuditLog::record($request, 'cancel_order', 'pesanan', "Membatalkan pesanan {$pesanan->kode}", ['kode' => $pesanan->kode], 'pesanan', $pesanan->id);

        return back()->with('ok', 'Pesanan dibatalkan.');
    }

    public function finish(Request $request, $id)
    {
        $staf = $request->attributes->get('staf');
        if ($staf['role'] === 'pemilik') {
            return back()->with('error', 'Mode baca saja.');
        }

        $pesanan = null;
        $finished = DB::transaction(function () use ($id, $staf, &$pesanan) {
            $p = Pesanan::lockForUpdate()->findOrFail($id);
            if ($p->status_pesanan !== 'disetujui_kasir') {
                return false;
            }
            $p->update([
                'status_pesanan' => 'disajikan',
                'id_kasir' => $p->id_kasir ?: ($staf['role'] === 'kasir' ? $staf['id'] : null),
                'diperbarui_pada' => now(),
            ]);
            PesananLog::create([
                'id_pesanan' => $p->id,
                'status_pembayaran' => $p->status_pembayaran,
                'status_pesanan' => 'disajikan',
                'keterangan' => 'Pesanan diselesaikan kasir',
                'dibuat_pada' => now(),
            ]);
            $pesanan = $p;

            return true;
        });

        if (! $finished) {
            return back()->with('error', 'Status pesanan tidak valid.');
        }

        AuditLog::record($request, 'finish_order', 'pesanan', "Menyelesaikan pesanan {$pesanan->kode}", ['kode' => $pesanan->kode], 'pesanan', $pesanan->id);

        return back()->with('ok', 'Pesanan selesai.');
    }
}
