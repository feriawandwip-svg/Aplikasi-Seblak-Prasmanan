<?php

namespace App\Http\Controllers;

use App\Support\OmzetReport;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;

class OmzetController extends Controller
{
    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');

        $tanggal = $this->tanggalFilter($request->query('tanggal'));
        $bulan = $this->bulanFilter($request->query('bulan'));

        return Inertia::render('Staff/Omzet', [
            'staf' => $staf,
            'filters' => [
                'tanggal' => $tanggal->toDateString(),
                'bulan' => $bulan->format('Y-m'),
            ],
            'hari_ini' => OmzetReport::harian(now()),
            'bulan_ini' => OmzetReport::bulanan(now()),
            'harian' => OmzetReport::harian($tanggal),
            'bulanan' => OmzetReport::bulanan($bulan),
            'rekap_harian' => OmzetReport::rekapHarian($tanggal),
            'rekap_bulanan' => OmzetReport::rekapBulanan((int) $bulan->year),
            'transaksi_harian' => OmzetReport::transaksiHarian($tanggal),
            'transaksi_bulanan' => OmzetReport::transaksiBulanan($bulan),
            'terlaris' => OmzetReport::terlarisBulan($bulan),
        ]);
    }

    /**
     * Validasi longgar: nilai yang tidak valid kembali ke hari ini,
     * sehingga halaman tetap tampil tanpa error saat query dimanipulasi.
     */
    private function tanggalFilter(mixed $value): Carbon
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

        return now()->startOfDay();
    }

    private function bulanFilter(mixed $value): Carbon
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

        return now()->startOfMonth();
    }
}
