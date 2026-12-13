<?php

namespace App\Support;

use App\Models\Pesanan;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Perhitungan omzet yang dipakai bersama oleh dasbor kasir dan halaman omzet.
 *
 * Transaksi sah adalah pesanan yang sudah lunas dan tidak dibatalkan.
 * Semua agregasi dilakukan di PHP agar tetap kompatibel dengan MySQL
 * (produksi) maupun SQLite (pengujian).
 */
class OmzetReport
{
    public static function sah(): Builder
    {
        return Pesanan::query()
            ->where('status_pembayaran', 'lunas')
            ->where('status_pesanan', '!=', 'batal');
    }

    /**
     * @return array{omzet: float, transaksi: int, rata_rata: float}
     */
    public static function rentang(CarbonInterface $mulai, CarbonInterface $akhir): array
    {
        $rows = self::sah()
            ->whereBetween('dibuat_pada', [$mulai, $akhir])
            ->get(['dibuat_pada', 'tot_harga']);

        $omzet = (float) $rows->sum('tot_harga');
        $transaksi = $rows->count();

        return [
            'omzet' => $omzet,
            'transaksi' => $transaksi,
            'rata_rata' => $transaksi > 0 ? $omzet / $transaksi : 0.0,
        ];
    }

    /**
     * @return array{tanggal: string, omzet: float, transaksi: int, rata_rata: float}
     */
    public static function harian(CarbonInterface $tanggal): array
    {
        return [
            'tanggal' => $tanggal->toDateString(),
            ...self::rentang($tanggal->copy()->startOfDay(), $tanggal->copy()->endOfDay()),
        ];
    }

    /**
     * @return array{bulan: string, omzet: float, transaksi: int, rata_rata: float}
     */
    public static function bulanan(CarbonInterface $bulan): array
    {
        return [
            'bulan' => $bulan->format('Y-m'),
            ...self::rentang($bulan->copy()->startOfMonth()->startOfDay(), $bulan->copy()->endOfMonth()->endOfDay()),
        ];
    }

    /**
     * Ringkasan tetap untuk KPI: hari ini dan bulan berjalan.
     *
     * @return array{
     *     hari_ini: array{tanggal: string, omzet: float, transaksi: int, rata_rata: float},
     *     bulan_ini: array{bulan: string, omzet: float, transaksi: int, rata_rata: float}
     * }
     */
    public static function ringkasan(): array
    {
        return [
            'hari_ini' => self::harian(now()),
            'bulan_ini' => [
                'bulan' => now()->format('Y-m'),
                ...self::rentang(now()->copy()->startOfMonth()->startOfDay(), now()->copy()->endOfDay()),
            ],
        ];
    }

    /**
     * Rincian harian pada satu bulan. Bulan berjalan dipotong sampai hari ini
     * agar tidak menampilkan deretan hari kosong di masa depan.
     *
     * @return Collection<int, array{tanggal: string, omzet: float, transaksi: int}>
     */
    public static function rekapHarian(CarbonInterface $bulan): Collection
    {
        $mulai = $bulan->copy()->startOfMonth()->startOfDay();
        $akhirBulan = $bulan->copy()->endOfMonth()->endOfDay();
        $akhir = $bulan->isSameMonth(now()) ? now()->copy()->endOfDay() : $akhirBulan;
        $akhir = $akhir->lessThan($mulai) ? $mulai : $akhir;

        $rows = self::sah()
            ->whereBetween('dibuat_pada', [$mulai, $akhir])
            ->get(['dibuat_pada', 'tot_harga'])
            ->groupBy(fn ($pesanan) => $pesanan->dibuat_pada->toDateString());

        $hariTerakhir = $akhir->day;

        return collect(range(1, $hariTerakhir))->map(function (int $hari) use ($bulan, $rows) {
            $tanggal = $bulan->copy()->day($hari)->toDateString();
            $harian = $rows->get($tanggal, collect());

            return [
                'tanggal' => $tanggal,
                'omzet' => (float) $harian->sum('tot_harga'),
                'transaksi' => $harian->count(),
            ];
        })->values();
    }

    /**
     * Rincian omzet per bulan dalam satu tahun. Tahun berjalan dipotong
     * sampai bulan ini.
     *
     * @return Collection<int, array{bulan: string, omzet: float, transaksi: int}>
     */
    public static function rekapBulanan(int $tahun): Collection
    {
        $tahunSekarang = (int) now()->year;
        $bulanTerakhir = $tahun === $tahunSekarang ? (int) now()->month : 12;
        $mulai = Carbon::create($tahun, 1, 1)->startOfDay();
        $akhir = Carbon::create($tahun, $bulanTerakhir, 1)->endOfMonth()->endOfDay();

        $rows = self::sah()
            ->whereBetween('dibuat_pada', [$mulai, $akhir])
            ->get(['dibuat_pada', 'tot_harga'])
            ->groupBy(fn ($pesanan) => $pesanan->dibuat_pada->format('Y-m'));

        return collect(range(1, $bulanTerakhir))->map(function (int $bulan) use ($tahun, $rows) {
            $kunci = Carbon::create($tahun, $bulan, 1)->format('Y-m');
            $bulanan = $rows->get($kunci, collect());

            return [
                'bulan' => $kunci,
                'omzet' => (float) $bulanan->sum('tot_harga'),
                'transaksi' => $bulanan->count(),
            ];
        })->values();
    }

    /**
     * Rekap ringkas 7 hari terakhir untuk dasbor kasir.
     *
     * @return Collection<int, array{tanggal: string, omzet: float, transaksi: int}>
     */
    public static function rekapHarianTerakhir(int $jumlahHari = 7): Collection
    {
        $mulai = now()->copy()->subDays($jumlahHari - 1)->startOfDay();
        $rows = self::sah()
            ->whereBetween('dibuat_pada', [$mulai, now()->copy()->endOfDay()])
            ->get(['dibuat_pada', 'tot_harga'])
            ->groupBy(fn ($pesanan) => $pesanan->dibuat_pada->toDateString());

        return collect(range($jumlahHari - 1, 0))->map(function (int $mundur) use ($rows) {
            $tanggal = now()->copy()->subDays($mundur)->toDateString();
            $harian = $rows->get($tanggal, collect());

            return [
                'tanggal' => $tanggal,
                'omzet' => (float) $harian->sum('tot_harga'),
                'transaksi' => $harian->count(),
            ];
        })->values();
    }

    /**
     * Rekap ringkas 6 bulan terakhir untuk dasbor kasir.
     *
     * @return Collection<int, array{bulan: string, omzet: float, transaksi: int}>
     */
    public static function rekapBulananTerakhir(int $jumlahBulan = 6): Collection
    {
        $mulai = now()->copy()->subMonths($jumlahBulan - 1)->startOfMonth()->startOfDay();
        $rows = self::sah()
            ->whereBetween('dibuat_pada', [$mulai, now()->copy()->endOfDay()])
            ->get(['dibuat_pada', 'tot_harga'])
            ->groupBy(fn ($pesanan) => $pesanan->dibuat_pada->format('Y-m'));

        return collect(range($jumlahBulan - 1, 0))->map(function (int $mundur) use ($rows) {
            $bulan = now()->copy()->subMonths($mundur);
            $kunci = $bulan->format('Y-m');
            $bulanan = $rows->get($kunci, collect());

            return [
                'bulan' => $kunci,
                'omzet' => (float) $bulanan->sum('tot_harga'),
                'transaksi' => $bulanan->count(),
            ];
        })->values();
    }

    /**
     * Menu terlaris pada satu bulan dari transaksi sah.
     */
    public static function terlarisBulan(CarbonInterface $bulan, int $limit = 5): Collection
    {
        return DB::table('pesanan_detail as d')
            ->join('pesanan as p', 'p.id', '=', 'd.id_pesanan')
            ->where('p.status_pembayaran', 'lunas')
            ->where('p.status_pesanan', '!=', 'batal')
            ->whereBetween('p.dibuat_pada', [
                $bulan->copy()->startOfMonth()->startOfDay(),
                $bulan->copy()->endOfMonth()->endOfDay(),
            ])
            ->select('d.nama_barang', DB::raw('SUM(d.qty) as total'), DB::raw('SUM(d.subtotal) as omzet'))
            ->groupBy('d.nama_barang')
            ->orderByDesc('total')
            ->limit($limit)
            ->get();
    }
}
