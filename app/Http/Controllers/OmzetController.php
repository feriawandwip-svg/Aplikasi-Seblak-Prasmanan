<?php

namespace App\Http\Controllers;

use App\Support\OmzetReport;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;

class OmzetController extends Controller
{
    private const PER_HALAMAN = 10;

    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');

        $tanggal = $this->tanggalFilter($request->query('tanggal'));
        $bulan = $this->bulanFilter($request->query('bulan'));
        $q = $this->qFilter($request->query('q'));

        // Pencarian berupa tanggal (YYYY-MM-DD) atau bulan (YYYY-MM) dipakai
        // sebagai pemilih periode cepat, bukan filter kata kunci transaksi.
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $q) === 1) {
            $tanggalDariQ = $this->parseTanggal($q);
            if ($tanggalDariQ !== null) {
                $tanggal = $tanggalDariQ;
                $bulan = $tanggalDariQ->copy()->startOfMonth();
                $q = '';
            }
        } elseif (preg_match('/^\d{4}-\d{2}$/', $q) === 1) {
            $bulanDariQ = $this->parseBulan($q);
            if ($bulanDariQ !== null) {
                $bulan = $bulanDariQ;
                $tanggal = $this->tanggalDalamBulan($bulanDariQ);
                $q = '';
            }
        }

        // Selaraskan bulan dengan tanggal aktif agar rekap harian, rekap
        // bulanan, dan grafik selalu berada pada periode yang sama.
        $tanggalEksplisit = $this->parseTanggal($request->query('tanggal')) !== null
            || preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $this->qFilter($request->query('q'))) === 1;
        $bulanEksplisit = $this->parseBulan($request->query('bulan')) !== null
            || preg_match('/^\d{4}-\d{2}$/', (string) $this->qFilter($request->query('q'))) === 1;

        if ($tanggalEksplisit) {
            $bulan = $tanggal->copy()->startOfMonth();
        } elseif ($bulanEksplisit) {
            $tanggal = $this->tanggalDalamBulan($bulan);
        }

        $mode = $request->query('mode') === 'bulanan' ? 'bulanan' : 'harian';
        if (! $request->query('mode') && $bulanEksplisit && ! $tanggalEksplisit) {
            $mode = 'bulanan';
        }

        $mulai = $mode === 'bulanan'
            ? $bulan->copy()->startOfMonth()->startOfDay()
            : $tanggal->copy()->startOfDay();
        $akhir = $mode === 'bulanan'
            ? $bulan->copy()->endOfMonth()->endOfDay()
            : $tanggal->copy()->endOfDay();

        $queryRiwayat = OmzetReport::sahRentang($mulai, $akhir, $q);
        $totalRiwayat = (clone $queryRiwayat)->count();
        $totalHalaman = max(1, (int) ceil($totalRiwayat / self::PER_HALAMAN));
        $halaman = min(max(1, $request->integer('halaman', 1)), $totalHalaman);

        $riwayat = (clone $queryRiwayat)
            ->with(['details', 'kuah', 'kasir', 'racikan.kuah', 'racikan.details'])
            ->orderByDesc('dibuat_pada')
            ->orderByDesc('id')
            ->forPage($halaman, self::PER_HALAMAN)
            ->get();

        $titik = $mode === 'bulanan'
            ? OmzetReport::trenBulanan($bulan, $q)
            : OmzetReport::trenHarian($tanggal, $q);

        return Inertia::render('Staff/Omzet', [
            'staf' => $staf,
            'filters' => [
                'tanggal' => $tanggal->toDateString(),
                'bulan' => $bulan->format('Y-m'),
                'q' => $q,
                'mode' => $mode,
                'halaman' => $halaman,
            ],
            'hari_ini' => OmzetReport::harian(now()),
            'bulan_ini' => OmzetReport::bulanan(now()),
            'harian' => OmzetReport::harian($tanggal, $q),
            'bulanan' => OmzetReport::bulanan($bulan, $q),
            'rekap_harian' => OmzetReport::rekapHarian($tanggal, $q),
            'rekap_bulanan' => OmzetReport::rekapBulanan((int) $bulan->year, $q),
            'transaksi_harian' => $mode === 'harian' ? $riwayat : [],
            'transaksi_bulanan' => $mode === 'bulanan' ? $riwayat : [],
            'riwayat' => $riwayat,
            'riwayat_paginasi' => [
                'halaman' => $halaman,
                'per_halaman' => self::PER_HALAMAN,
                'total' => $totalRiwayat,
                'total_halaman' => $totalHalaman,
            ],
            'grafik_riwayat' => [
                'mode' => $mode,
                'kunci' => $mode === 'bulanan' ? $bulan->format('Y-m') : $tanggal->toDateString(),
                'label' => $mode === 'bulanan'
                    ? $bulan->translatedFormat('F Y')
                    : $tanggal->translatedFormat('l, d F Y'),
                'total_omzet' => (float) $titik->sum('omzet'),
                'total_transaksi' => (int) $titik->sum('transaksi'),
                'titik' => $titik->values(),
            ],
            'terlaris' => OmzetReport::terlarisBulan($bulan),
        ]);
    }

    private function tanggalDalamBulan(Carbon $bulan): Carbon
    {
        if ($bulan->isSameMonth(now())) {
            return now()->startOfDay();
        }

        return $bulan->copy()->endOfMonth()->startOfDay();
    }

    private function qFilter(mixed $value): string
    {
        return is_string($value) ? trim(mb_substr($value, 0, 80)) : '';
    }

    /**
     * Validasi longgar: nilai yang tidak valid kembali ke hari ini,
     * sehingga halaman tetap tampil tanpa error saat query dimanipulasi.
     */
    private function tanggalFilter(mixed $value): Carbon
    {
        $parsed = $this->parseTanggal($value);

        return $parsed ?? now()->startOfDay();
    }

    private function parseTanggal(mixed $value): ?Carbon
    {
        if (is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) === 1) {
            try {
                $tanggal = Carbon::createFromFormat('!Y-m-d', $value)->startOfDay();
                if ($tanggal->format('Y-m-d') === $value && $tanggal->lessThanOrEqualTo(now()->endOfDay())) {
                    return $tanggal;
                }
            } catch (\Throwable) {
                // Abaikan dan pakai nilai bawaan.
            }
        }

        return null;
    }

    private function bulanFilter(mixed $value): Carbon
    {
        $parsed = $this->parseBulan($value);

        return $parsed ?? now()->startOfMonth();
    }

    private function parseBulan(mixed $value): ?Carbon
    {
        if (is_string($value) && preg_match('/^\d{4}-\d{2}$/', $value) === 1) {
            try {
                $bulan = Carbon::createFromFormat('!Y-m', $value)->startOfMonth();
                if ($bulan->format('Y-m') === $value && $bulan->lessThanOrEqualTo(now()->startOfMonth())) {
                    return $bulan;
                }
            } catch (\Throwable) {
                // Abaikan dan pakai nilai bawaan.
            }
        }

        return null;
    }
}
