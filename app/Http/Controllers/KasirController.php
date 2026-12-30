<?php

namespace App\Http\Controllers;

use App\Models\MenuItem;
use App\Models\Pesanan;
use App\Models\PesananLog;
use App\Support\AuditLog;
use App\Support\OmzetReport;
use App\Support\StaffAccess;
use App\Support\Telemetry;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class KasirController extends Controller
{
    public function index(Request $request)
    {
        $staf = StaffAccess::authorize($request, ['kasir', 'admin'], 'kasir.read');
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
        $staf = StaffAccess::authorize($request, ['kasir', 'admin'], 'kasir.lunas');

        $data = $request->validate([
            'jumlah_bayar' => ['nullable', 'numeric', 'min:0'],
            'kembalian' => ['nullable', 'numeric', 'min:0'],
            'payments' => ['nullable', 'array'],
            'payments.*.racikan_id' => ['nullable', 'integer'],
            'payments.*.jumlah_bayar' => ['required_with:payments', 'numeric', 'min:0'],
        ]);

        $approvedAt = now();
        $snapshot = $this->snapshotStaf($staf);
        $confirmed = DB::transaction(function () use ($id, $snapshot, $approvedAt, $data) {
            $p = Pesanan::with('racikan')->lockForUpdate()->findOrFail($id);
            if ($p->status_pembayaran !== 'pending') {
                Telemetry::record('kasir.approve_conflict', ['reason' => 'already_processed']);

                return false;
            }

            $total = (float) $p->tot_harga;
            $isQris = $p->metode_bayar === 'qris';
            $payments = $data['payments'] ?? null;
            $jumlahBayar = null;
            $kembalian = null;

            if (is_array($payments) && count($payments) > 0) {
                $racikan = $p->racikan()->lockForUpdate()->orderBy('urutan')->orderBy('id')->get();
                $byId = $racikan->keyBy('id');
                $sumBayar = 0.0;
                $sumKembalian = 0.0;
                $seen = [];
                foreach (array_values($payments) as $idx => $pay) {
                    $r = null;
                    $rid = $pay['racikan_id'] ?? null;
                    if ($rid !== null && $byId->has((int) $rid)) {
                        $r = $byId->get((int) $rid);
                    } elseif ($racikan->has($idx)) {
                        $r = $racikan[$idx];
                    }
                    if (! $r || isset($seen[$r->id])) {
                        continue;
                    }
                    $seen[$r->id] = true;
                    $tagihan = (float) $r->tot_harga;
                    $bayar = (float) ($pay['jumlah_bayar'] ?? 0);
                    if (! $isQris && $bayar < $tagihan) {
                        throw \Illuminate\Validation\ValidationException::withMessages(['jumlah_bayar' => 'Jumlah bayar untuk '.$r->nama_orang.' kurang dari tagihan.']);
                    }
                    $kemb = $isQris ? max(0, $bayar - $tagihan) : round($bayar - $tagihan, 2);
                    $r->update(['jumlah_bayar' => round($bayar, 2), 'kembalian' => round($kemb, 2)]);
                    $sumBayar += $bayar;
                    $sumKembalian += $kemb;
                }
                // fallback untuk racikan yang tidak ikut terkirim: anggap lunas pas (aman untuk data lama)
                foreach ($racikan as $r) {
                    if (! isset($seen[$r->id])) {
                        $r->update(['jumlah_bayar' => $r->jumlah_bayar ?? (float) $r->tot_harga, 'kembalian' => $r->kembalian ?? 0]);
                        $sumBayar += (float) ($r->jumlah_bayar ?? $r->tot_harga);
                        $sumKembalian += (float) ($r->kembalian ?? 0);
                    }
                }
                $jumlahBayar = round($sumBayar, 2);
                $kembalian = round($isQris ? max(0, $sumBayar - $total) : ($sumBayar - $total), 2);
            } else {
                $jumlahBayar = array_key_exists('jumlah_bayar', $data) && $data['jumlah_bayar'] !== null ? round((float) $data['jumlah_bayar'], 2) : null;
                if (! $isQris && $jumlahBayar !== null && $jumlahBayar < $total) {
                    throw \Illuminate\Validation\ValidationException::withMessages(['jumlah_bayar' => 'Jumlah bayar kurang dari total tagihan.']);
                }
                if ($jumlahBayar !== null) {
                    $kembalian = round($isQris ? max(0, $jumlahBayar - $total) : ($jumlahBayar - $total), 2);
                }
            }

            $p->update([
                'status_pembayaran' => 'lunas',
                'status_pesanan' => 'disetujui_kasir',
                // Hanya akun kasir aktif yang masih ada di DB yang boleh mengisi FK id_kasir.
                'id_kasir' => $snapshot['kasir_id'] ?? $p->id_kasir,
                // Snapshot identitas penyetuju bersifat immutable untuk audit & riwayat.
                'approved_by_type' => $snapshot['table'],
                'approved_by_id' => $snapshot['id'],
                'approved_by_name' => $snapshot['nama'],
                'approved_at' => $approvedAt,
                'diperbarui_pada' => $approvedAt,
                'qris_dikonfirmasi_pada' => $p->metode_bayar === 'qris' ? $approvedAt : $p->qris_dikonfirmasi_pada,
                'jumlah_bayar' => $jumlahBayar,
                'kembalian' => $kembalian,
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
        StaffAccess::authorize($request, ['kasir', 'admin'], 'kasir.batal');

        $pesanan = null;
        $cancelled = DB::transaction(function () use ($id, &$pesanan) {
            $p = Pesanan::lockForUpdate()->findOrFail($id);
            if ($p->status_pembayaran !== 'pending') {
                Telemetry::record('kasir.cancel_conflict', ['reason' => 'already_processed']);

                return false;
            }
            // Kembalikan reservasi stok pesanan pending yang dibatalkan sebelum
            // disetujui kasir, dalam transaksi yang sama dengan pembatalan.
            $this->kembalikanStok($p);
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
        $staf = StaffAccess::authorize($request, ['kasir', 'admin'], 'kasir.selesai');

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

    /**
     * Kembalikan potongan stok topping milik pesanan pending yang dibatalkan.
     * Hanya item dengan stok terbatas yang dikembalikan; snapshot historis pada
     * pesanan_detail tidak diubah.
     */
    private function kembalikanStok(Pesanan $pesanan): void
    {
        $qtyPerItem = $pesanan->details()
            ->get(['id_menu_item', 'qty'])
            ->filter(fn ($d) => $d->id_menu_item !== null)
            ->groupBy('id_menu_item')
            ->map(fn ($rows) => (int) $rows->sum('qty'));

        if ($qtyPerItem->isEmpty()) {
            return;
        }

        $items = MenuItem::whereIn('id', $qtyPerItem->keys())->lockForUpdate()->get()->keyBy('id');
        foreach ($qtyPerItem as $id => $qty) {
            $item = $items->get($id);
            if (! $item || $item->stok === null) {
                continue;
            }

            $stokSebelum = (int) $item->stok;
            $stokBaru = $stokSebelum + (int) $qty;
            MenuItem::where('id', $id)->update([
                'stok' => $stokBaru,
                'aktif' => $stokBaru > 0 && ((bool) $item->aktif || $stokSebelum === 0),
            ]);
        }
    }

    /**
     * Ambil identitas staf terbaru dari database untuk snapshot persetujuan,
     * sehingga sesi lama yang nama/aktifnya berubah tidak menulis jejak usang.
     *
     * @param  array<string, mixed>|null  $staf
     * @return array{table: string, id: int, nama: string, kasir_id: ?int}
     */
    private function snapshotStaf(?array $staf): array
    {
        $table = $staf['table'] ?? ($staf['role'] ?? 'kasir');
        $role = $staf['role'] ?? null;
        $id = (int) ($staf['id'] ?? 0);

        $row = in_array($table, ['kasir', 'pengguna'], true) && $id > 0
            ? DB::table($table)->where('id', $id)->first()
            : null;

        // Hanya akun dengan peran kasir yang aktif di DB yang boleh mengisi FK id_kasir.
        if ($table === 'kasir' && $role === 'kasir') {
            $valid = $row && filled($row->username ?? null) && (int) ($row->aktif ?? 1) === 1;

            return [
                'table' => 'kasir',
                'id' => $valid ? (int) $row->id : $id,
                'nama' => $valid ? (string) $row->nama_kasir : (string) ($staf['nama'] ?? ''),
                'kasir_id' => $valid ? (int) $row->id : null,
            ];
        }

        return [
            'table' => $table,
            'id' => $id,
            'nama' => $row ? (string) ($row->nama ?? '') : (string) ($staf['nama'] ?? ''),
            'kasir_id' => null,
        ];
    }
}
