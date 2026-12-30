<?php

namespace App\Http\Controllers;

use App\Models\Pesanan;
use App\Support\OmzetReport;
use App\Support\StaffAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;

class OmzetController extends Controller
{
    private const PER_HALAMAN = 10;

    public function index(Request $request)
    {
        // Drill-down grafik omzet (query tanggal/bulan/halaman/q) hanya dapat
        // diakses peran kasir/admin; ditegakkan juga di sisi server, bukan UI.
        $staf = StaffAccess::authorize($request, ['kasir', 'admin'], 'omzet.drilldown');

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

        // Filter cepat dasbor: Hari Ini, 7 Hari, 30 Hari. Bila pengguna
        // memilih tanggal/bulan/pencarian manual, periode menjadi kustom agar
        // perilaku filter lama tetap utuh.
        $periodeInput = $request->query('periode');
        $quick = in_array($periodeInput, ['hari_ini', '7_hari', '30_hari'], true)
            ? $periodeInput
            : null;

        if ($quick === null && $request->query('mode') !== null && $request->query('periode') === null) {
            $quick = 'kustom';
        }

        if ($quick === null && $periodeInput === 'kustom') {
            $quick = 'kustom';
        }

        if ($quick === null) {
            $punyaFilterKustom = $tanggalEksplisit || $bulanEksplisit || $q !== '';
            $quick = $punyaFilterKustom ? 'kustom' : 'hari_ini';
        }

        if ($quick === 'hari_ini') {
            $tanggal = now()->startOfDay();
            $bulan = $tanggal->copy()->startOfMonth();
            $mode = 'harian';
            $mulai = $tanggal->copy()->startOfDay();
            $akhir = $tanggal->copy()->endOfDay();
        } elseif ($quick === '7_hari' || $quick === '30_hari') {
            $jumlahHari = $quick === '7_hari' ? 7 : 30;
            $tanggal = now()->startOfDay();
            $bulan = $tanggal->copy()->startOfMonth();
            $mode = 'harian';
            $mulai = now()->copy()->subDays($jumlahHari - 1)->startOfDay();
            $akhir = now()->copy()->endOfDay();
        } else {
            $mulai = $mode === 'bulanan'
                ? $bulan->copy()->startOfMonth()->startOfDay()
                : $tanggal->copy()->startOfDay();
            $akhir = $mode === 'bulanan'
                ? $bulan->copy()->endOfMonth()->endOfDay()
                : $tanggal->copy()->endOfDay();
        }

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

        if ($quick === '7_hari' || $quick === '30_hari') {
            $titik = OmzetReport::rekapRentangHarian($mulai, $akhir, $q);
        }

        $ringkasanPeriode = OmzetReport::ringkasanPeriode($mulai, $akhir, $q);
        $queryPending = Pesanan::query()
            ->whereBetween('dibuat_pada', [$mulai, $akhir])
            ->where('status_pembayaran', 'pending')
            ->where('status_pesanan', '!=', 'batal');
        if ($q !== '') {
            $queryPending = OmzetReport::saring($queryPending, $q);
        }
        $kpi = [
            'omzet' => $ringkasanPeriode['omzet'],
            'transaksi' => $ringkasanPeriode['transaksi'],
            'porsi' => $ringkasanPeriode['porsi'],
            'varian' => $ringkasanPeriode['varian'],
            'rata_rata' => $ringkasanPeriode['rata_rata'],
            'pending' => (int) (clone $queryPending)->count(),
            'pending_total' => (float) (clone $queryPending)->sum('tot_harga'),
        ];

        // Tren harian untuk grafik batang: periode cepat memakai rentang
        // 7/30 hari, sedangkan mode kustom memakai hari pada bulan terpilih.
        if ($quick === '7_hari' || $quick === '30_hari') {
            $trenHarian = OmzetReport::rekapRentangHarian($mulai, $akhir, $q);
        } elseif ($quick === 'hari_ini') {
            $awalTren = now()->copy()->subDays(6)->startOfDay();
            $trenHarian = OmzetReport::rekapRentangHarian($awalTren, now()->copy()->endOfDay(), $q);
        } else {
            $trenHarian = OmzetReport::rekapHarian($tanggal, $q)->map(function (array $row) {
                $kunci = $row['tanggal'];

                return $row + [
                    'kunci' => $kunci,
                    'label' => Carbon::parse($kunci)->format('d/m'),
                ];
            })->values();
        }

        $trenBulanan = OmzetReport::rekapBulananTerakhir(12, $q)->map(function (array $row) {
            $kunci = $row['bulan'];

            return $row + [
                'kunci' => $kunci,
                'label' => Carbon::createFromFormat('!Y-m', $kunci)->format('m/Y'),
            ];
        })->values();

        $transaksiTerakhir = OmzetReport::transaksiTerbaru($mulai, $akhir, $q, 10);

        $labelPeriode = match ($quick) {
            'hari_ini' => 'Hari Ini',
            '7_hari' => '7 Hari Terakhir',
            '30_hari' => '30 Hari Terakhir',
            default => $mode === 'bulanan'
                ? $bulan->translatedFormat('F Y')
                : $tanggal->translatedFormat('l, d F Y'),
        };

        return Inertia::render('Staff/Omzet', [
            'staf' => $staf,
            'filters' => [
                'tanggal' => $tanggal->toDateString(),
                'bulan' => $bulan->format('Y-m'),
                'q' => $q,
                'mode' => $mode,
                'periode' => $quick,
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
                'label' => $labelPeriode,
                'total_omzet' => (float) $titik->sum('omzet'),
                'total_transaksi' => (int) $titik->sum('transaksi'),
                'titik' => $titik->values(),
            ],
            'terlaris' => OmzetReport::terlarisBulan($bulan),
            'kpi' => $kpi,
            'ringkasan_periode' => $kpi,
            'tren_harian' => $trenHarian,
            'tren_bulanan' => $trenBulanan,
            'transaksi_terakhir' => $transaksiTerakhir,
            'label_periode' => $labelPeriode,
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
