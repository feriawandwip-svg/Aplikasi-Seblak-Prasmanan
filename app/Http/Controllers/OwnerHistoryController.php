<?php

namespace App\Http\Controllers;

use App\Models\Pesanan;
use App\Models\RiwayatSistem;
use Illuminate\Http\Request;
use Inertia\Inertia;

class OwnerHistoryController extends Controller
{
    public function index(Request $request)
    {
        $this->authorizeOwner($request);

        $tanggal = $request->input('tanggal', now()->toDateString());
        $kasir = trim((string) $request->input('kasir', ''));
        $q = trim((string) $request->input('q', ''));
        $tab = $request->input('tab', 'persetujuan');
        $tab = in_array($tab, ['persetujuan', 'sistem'], true) ? $tab : 'persetujuan';

        $approvals = Pesanan::query()
            ->select(['id', 'kode', 'nama_pelanggan', 'no_meja', 'tipe', 'jumlah_orang', 'tot_harga', 'status_pembayaran', 'status_pesanan', 'dibuat_pada', 'approved_at', 'approved_by_name', 'approved_by_type', 'approved_by_id', 'id_kasir'])
            ->whereNotNull('approved_at')
            ->when($tanggal, fn ($qq) => $qq->whereDate('approved_at', $tanggal))
            ->when($kasir !== '', fn ($qq) => $qq->where('approved_by_name', 'like', "%{$kasir}%"))
            ->when($q !== '', function ($qq) use ($q) {
                $qq->where(function ($w) use ($q) {
                    $w->where('kode', 'like', "%{$q}%")
                        ->orWhere('nama_pelanggan', 'like', "%{$q}%");
                });
            })
            ->orderByDesc('approved_at')
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'kode' => $p->kode,
                'nama_pelanggan' => $p->nama_pelanggan,
                'no_meja' => $p->no_meja,
                'tipe' => $p->tipe,
                'jumlah_orang' => (int) ($p->jumlah_orang ?? 1),
                'tot_harga' => (float) $p->tot_harga,
                'status_pembayaran' => $p->status_pembayaran,
                'status_pesanan' => $p->status_pesanan,
                'dibuat_pada' => optional($p->dibuat_pada)->toDateTimeString(),
                'approved_at' => optional($p->approved_at)->toDateTimeString(),
                'approved_by_name' => $p->approved_by_name ?: '-',
                'approved_by_type' => $p->approved_by_type,
            ])->values();

        $kasirOptions = Pesanan::query()
            ->whereNotNull('approved_by_name')
            ->where('approved_by_name', '!=', '')
            ->select('approved_by_name')
            ->distinct()
            ->orderBy('approved_by_name')
            ->pluck('approved_by_name')
            ->values();

        $sistem = RiwayatSistem::query()
            ->when($tanggal, fn ($qq) => $qq->whereDate('waktu', $tanggal))
            ->orderByDesc('waktu')
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->map(fn ($r) => [
                'id' => $r->id,
                'waktu' => optional($r->waktu)->toDateTimeString(),
                'user_name' => $r->user_name,
                'role' => $r->role,
                'aksi' => $r->aksi,
                'modul' => $r->modul,
                'keterangan' => $r->keterangan,
                'ref_type' => $r->ref_type,
                'ref_id' => $r->ref_id,
            ])->values();

        $selectedId = $request->integer('order_id');
        $selectedOrder = null;
        if ($selectedId) {
            $selectedOrder = Pesanan::with(['details', 'kuah', 'racikan.kuah', 'racikan.details'])->find($selectedId);
        }

        return Inertia::render('Staff/Owner/History', [
            'staf' => $request->attributes->get('staf'),
            'filters' => [
                'tab' => $tab,
                'tanggal' => $tanggal,
                'kasir' => $kasir,
                'q' => $q,
                'order_id' => $selectedId ?: null,
            ],
            'kasirOptions' => $kasirOptions,
            'approvals' => $approvals,
            'sistem' => $sistem,
            'selectedOrder' => $selectedOrder,
        ]);
    }

    private function authorizeOwner(Request $request): void
    {
        $staf = $request->attributes->get('staf');
        if (! is_array($staf) || ($staf['role'] ?? null) !== 'pemilik') {
            abort(403);
        }
    }
}
