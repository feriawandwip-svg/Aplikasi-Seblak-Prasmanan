<?php

namespace App\Support;

use App\Models\Pesanan;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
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
     * Pencarian cepat pada transaksi sah: kode / ID pesanan, nama panggilan,
     * nomor meja, tipe, metode bayar, dan snapshot nama kasir penyetuju.
     */
    public static function saring(Builder $query, string $q): Builder
    {
        $q = trim($q);
        if ($q === '') {
            return $query;
        }

        $like = '%'.addcslashes($q, '%_\\').'%';

        return $query->where(function (Builder $w) use ($q, $like) {
            $w->where('kode', 'like', $like)
                ->orWhere('nama_pelanggan', 'like', $like)
                ->orWhere('no_meja', 'like', $like)
                ->orWhere('tipe', 'like', $like)
                ->orWhere('metode_bayar', 'like', $like)
                ->orWhere('approved_by_name', 'like', $like);

            if (ctype_digit($q)) {
                $w->orWhere('id', (int) $q);
            }
        });
    }

    /**
     * Query transaksi sah pada satu rentang dengan pencarian opsional.
     */
    public static function sahRentang(CarbonInterface $mulai, CarbonInterface $akhir, string $q = ''): Builder
    {
        return self::saring(
            self::sah()->whereBetween('dibuat_pada', [$mulai, $akhir]),
            $q,
        );
    }

    /**
     * @return array{omzet: float, transaksi: int, rata_rata: float}
     */
    public static function rentang(CarbonInterface $mulai, CarbonInterface $akhir, string $q = ''): array
    {
        $rows = self::sahRentang($mulai, $akhir, $q)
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
    public static function harian(CarbonInterface $tanggal, string $q = ''): array
    {
        return [
            'tanggal' => $tanggal->toDateString(),
            ...self::rentang($tanggal->copy()->startOfDay(), $tanggal->copy()->endOfDay(), $q),
        ];
    }

    /**
     * @return array{bulan: string, omzet: float, transaksi: int, rata_rata: float}
     */
    public static function bulanan(CarbonInterface $bulan, string $q = ''): array
    {
        return [
            'bulan' => $bulan->format('Y-m'),
            ...self::rentang($bulan->copy()->startOfMonth()->startOfDay(), $bulan->copy()->endOfMonth()->endOfDay(), $q),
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
    public static function rekapHarian(CarbonInterface $bulan, string $q = ''): Collection
    {
        $mulai = $bulan->copy()->startOfMonth()->startOfDay();
        $akhirBulan = $bulan->copy()->endOfMonth()->endOfDay();
        $akhir = $bulan->isSameMonth(now()) ? now()->copy()->endOfDay() : $akhirBulan;
        $akhir = $akhir->lessThan($mulai) ? $mulai : $akhir;

        $rows = self::sahRentang($mulai, $akhir, $q)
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
    public static function rekapBulanan(int $tahun, string $q = ''): Collection
    {
        $tahunSekarang = (int) now()->year;
        $bulanTerakhir = $tahun === $tahunSekarang ? (int) now()->month : 12;
        $mulai = Carbon::create($tahun, 1, 1)->startOfDay();
        $akhir = Carbon::create($tahun, $bulanTerakhir, 1)->endOfMonth()->endOfDay();

        $rows = self::sahRentang($mulai, $akhir, $q)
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
     * Rekap ringkas N bulan terakhir untuk dasbor kasir dan grafik omzet.
     *
     * @return Collection<int, array{bulan: string, omzet: float, transaksi: int}>
     */
    public static function rekapBulananTerakhir(int $jumlahBulan = 6, string $q = ''): Collection
    {
        $mulai = now()->copy()->subMonths($jumlahBulan - 1)->startOfMonth()->startOfDay();
        $akhir = now()->copy()->endOfDay();
        $rows = ($q === '' ? self::sah() : self::sahRentang($mulai, $akhir, $q))
            ->whereBetween('dibuat_pada', [$mulai, $akhir])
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
     * Rekap omzet per hari pada rentang tanggal inklusif, dipakai grafik
     * tren periode cepat (7/30 hari) maupun filter rentang khusus.
     *
     * @return Collection<int, array{tanggal: string, kunci: string, label: string, omzet: float, transaksi: int}>
     */
    public static function rekapRentangHarian(CarbonInterface $mulai, CarbonInterface $akhir, string $q = ''): Collection
    {
        $awal = $mulai->copy()->startOfDay();
        $batas = $akhir->copy()->endOfDay();
        $rows = self::sahRentang($awal, $batas, $q)
            ->get(['dibuat_pada', 'tot_harga'])
            ->groupBy(fn ($pesanan) => $pesanan->dibuat_pada->toDateString());

        $hasil = [];
        $hari = $awal->copy();
        while ($hari->lessThanOrEqualTo($batas)) {
            $tanggal = $hari->toDateString();
            $harian = $rows->get($tanggal, collect());
            $hasil[] = [
                'tanggal' => $tanggal,
                'kunci' => $tanggal,
                'label' => $hari->format('d/m'),
                'omzet' => (float) $harian->sum('tot_harga'),
                'transaksi' => $harian->count(),
            ];
            $hari->addDay();
        }

        return collect($hasil);
    }

    /**
     * Daftar transaksi terbaru (semua status pembayaran) untuk tabel
     * "Transaksi Terakhir" pada dasbor omzet. Transaksi batal tetap tampil
     * dengan statusnya, tetapi tidak ikut dihitung sebagai omzet sah.
     *
     * @return Collection<int, Pesanan>
     */
    public static function transaksiTerbaru(CarbonInterface $mulai, CarbonInterface $akhir, string $q = '', int $limit = 10): Collection
    {
        return self::saring(
            Pesanan::query()->whereBetween('dibuat_pada', [$mulai, $akhir]),
            $q,
        )
            ->with(['details', 'kuah', 'kasir', 'racikan.kuah', 'racikan.details'])
            ->orderByDesc('dibuat_pada')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();
    }

    /**
     * Menu terlaris pada satu bulan dari transaksi sah.
     */
    public static function terlarisBulan(CarbonInterface $bulan, int $limit = 5): Collection
    {
        return self::itemTerlaris(
            $bulan->copy()->startOfMonth()->startOfDay(),
            $bulan->copy()->endOfMonth()->endOfDay(),
            $limit,
        );
    }

    /**
     * Daftar transaksi sah (lunas) pada satu hari, untuk riwayat omzet.
     *
     * @return Collection<int, Pesanan>
     */
    public static function transaksiHarian(CarbonInterface $tanggal, int $limit = 200, string $q = ''): Collection
    {
        return self::sahRentang($tanggal->copy()->startOfDay(), $tanggal->copy()->endOfDay(), $q)
            ->with(['details', 'kuah', 'kasir', 'racikan.kuah', 'racikan.details'])
            ->orderByDesc('dibuat_pada')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();
    }

    /**
     * Daftar transaksi sah (lunas) pada satu bulan, untuk riwayat omzet.
     *
     * @return Collection<int, Pesanan>
     */
    public static function transaksiBulanan(CarbonInterface $bulan, int $limit = 500, string $q = ''): Collection
    {
        return self::sahRentang($bulan->copy()->startOfMonth()->startOfDay(), $bulan->copy()->endOfMonth()->endOfDay(), $q)
            ->with(['details', 'kuah', 'kasir', 'racikan.kuah', 'racikan.details'])
            ->orderByDesc('dibuat_pada')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();
    }

    /**
     * Tren transaksi & pendapatan per jam (00.00 - 23.00) pada satu tanggal.
     *
     * @return Collection<int, array{kunci: string, label: string, omzet: float, transaksi: int}>
     */
    public static function trenHarian(CarbonInterface $tanggal, string $q = ''): Collection
    {
        $rows = self::sahRentang($tanggal->copy()->startOfDay(), $tanggal->copy()->endOfDay(), $q)
            ->get(['dibuat_pada', 'tot_harga'])
            ->groupBy(fn ($pesanan) => $pesanan->dibuat_pada->format('H'));

        return collect(range(0, 23))->map(function (int $jam) use ($rows) {
            $kunci = str_pad((string) $jam, 2, '0', STR_PAD_LEFT);
            $slot = $rows->get($kunci, collect());

            return [
                'kunci' => $kunci,
                'label' => "{$kunci}.00",
                'omzet' => (float) $slot->sum('tot_harga'),
                'transaksi' => $slot->count(),
            ];
        })->values();
    }

    /**
     * Tren transaksi & pendapatan per hari pada satu bulan.
     * Bulan berjalan dipotong sampai hari ini.
     *
     * @return Collection<int, array{kunci: string, label: string, omzet: float, transaksi: int}>
     */
    public static function trenBulanan(CarbonInterface $bulan, string $q = ''): Collection
    {
        $mulai = $bulan->copy()->startOfMonth()->startOfDay();
        $akhirBulan = $bulan->copy()->endOfMonth()->endOfDay();
        $akhir = $bulan->isSameMonth(now()) ? now()->copy()->endOfDay() : $akhirBulan;
        $akhir = $akhir->lessThan($mulai) ? $mulai : $akhir;

        $rows = self::sahRentang($mulai, $akhir, $q)
            ->get(['dibuat_pada', 'tot_harga'])
            ->groupBy(fn ($pesanan) => $pesanan->dibuat_pada->toDateString());

        return collect(range(1, $akhir->day))->map(function (int $hari) use ($bulan, $rows) {
            $kunci = $bulan->copy()->day($hari)->toDateString();
            $harian = $rows->get($kunci, collect());

            return [
                'kunci' => $kunci,
                'label' => (string) $hari,
                'omzet' => (float) $harian->sum('tot_harga'),
                'transaksi' => $harian->count(),
            ];
        })->values();
    }

    /**
     * Ringkasan satu periode. Bila batas null, seluruh transaksi sah dihitung
     * (dipakai untuk filter "Semua" pada halaman menu terlaris).
     *
     * @return array{omzet: float, transaksi: int, porsi: int, varian: int, rata_rata: float}
     */
    public static function ringkasanPeriode(?CarbonInterface $mulai = null, ?CarbonInterface $akhir = null, string $q = ''): array
    {
        $pesanan = self::sah();
        if ($mulai !== null && $akhir !== null) {
            $pesanan->whereBetween('dibuat_pada', [$mulai, $akhir]);
        }
        $pesanan = self::saring($pesanan, $q);

        $omzet = (float) (clone $pesanan)->sum('tot_harga');
        $transaksi = (int) (clone $pesanan)->count();
        $porsi = (int) self::detailSah($mulai, $akhir, $q)->sum('d.qty');
        $varian = (int) self::detailSah($mulai, $akhir, $q)->distinct()->count('d.nama_barang');

        return [
            'omzet' => $omzet,
            'transaksi' => $transaksi,
            'porsi' => $porsi,
            'varian' => $varian,
            'rata_rata' => $transaksi > 0 ? $omzet / $transaksi : 0.0,
        ];
    }

    /**
     * Item & topping terlaris berdasarkan porsi terjual.
     *
     * @return Collection<int, array{nama_barang: string, total: int, transaksi: int, omzet: float}>
     */
    public static function itemTerlaris(?CarbonInterface $mulai = null, ?CarbonInterface $akhir = null, int $limit = 10): Collection
    {
        return self::detailSah($mulai, $akhir)
            ->select('d.nama_barang', DB::raw('SUM(d.qty) as total'), DB::raw('COUNT(DISTINCT d.id_pesanan) as transaksi'), DB::raw('SUM(d.subtotal) as omzet'))
            ->groupBy('d.nama_barang')
            ->orderByDesc('total')
            ->orderByDesc('omzet')
            ->limit($limit)
            ->get()
            ->map(fn ($row) => [
                'nama_barang' => (string) $row->nama_barang,
                'total' => (int) $row->total,
                'transaksi' => (int) $row->transaksi,
                'omzet' => (float) $row->omzet,
            ])
            ->values();
    }

    /**
     * Jenis seblak / kuah terlaris (Nyemek, Kuah Biasa, Kuah Banyak) berdasarkan
     * jumlah pesanan. Nilai lama/NULL ditampilkan sebagai "Belum tercatat (lama)"
     * agar histori transaksi tetap aman dihitung.
     *
     * @return Collection<int, array{nama: string, total: int, omzet: float}>
     */
    public static function jenisSeblakTerlaris(?CarbonInterface $mulai = null, ?CarbonInterface $akhir = null, int $limit = 8): Collection
    {
        $labels = [
            'nyemek' => 'Nyemek',
            'kuah' => 'Kuah Biasa',
            'kuah_banyak' => 'Kuah Banyak',
        ];

        $rows = self::pesananSah($mulai, $akhir)
            ->selectRaw("COALESCE(NULLIF(p.jenis_seblak, ''), '__lama__') as nama, COUNT(*) as total, SUM(p.tot_harga) as omzet")
            ->groupBy('p.jenis_seblak')
            ->orderByDesc('total')
            ->orderByDesc('omzet')
            ->limit($limit)
            ->get();

        return $rows->map(function ($row) use ($labels) {
            $nama = (string) $row->nama;
            if ($nama === '__lama__') {
                $label = 'Belum tercatat (lama)';
            } elseif (isset($labels[$nama])) {
                $label = $labels[$nama];
            } else {
                // Data lama tak dikenal (mis. nilai historis): tampilkan rapi, tetap dihitung.
                $label = trim($nama) !== '' ? ucwords(str_replace(['_', '-'], ' ', $nama)).' (lama)' : 'Belum tercatat (lama)';
            }

            return [
                'nama' => $label,
                'total' => (int) $row->total,
                'omzet' => (float) $row->omzet,
            ];
        })->values();
    }

    /**
     * Level pedas terlaris berdasarkan jumlah pesanan pada transaksi sah.
     *
     * @return Collection<int, array{level: int, total: int, omzet: float}>
     */
    public static function levelTerlaris(?CarbonInterface $mulai = null, ?CarbonInterface $akhir = null, int $limit = 8): Collection
    {
        return self::pesananSah($mulai, $akhir)
            ->select('p.level', DB::raw('COUNT(*) as total'), DB::raw('SUM(p.tot_harga) as omzet'))
            ->groupBy('p.level')
            ->orderByDesc('total')
            ->orderByDesc('omzet')
            ->limit($limit)
            ->get()
            ->map(fn ($row) => [
                'level' => (int) $row->level,
                'total' => (int) $row->total,
                'omzet' => (float) $row->omzet,
            ])
            ->values();
    }

    /**
     * Query detail pesanan yang hanya berasal dari transaksi sah.
     */
    private static function detailSah(?CarbonInterface $mulai, ?CarbonInterface $akhir, string $q = ''): QueryBuilder
    {
        $query = self::saringQuery(self::pesananSah($mulai, $akhir), $q);

        return $query->join('pesanan_detail as d', 'd.id_pesanan', '=', 'p.id');
    }

    /**
     * Pencarian cepat untuk query agregat ber-alias tabel `p`.
     */
    private static function saringQuery(QueryBuilder $query, string $q): QueryBuilder
    {
        $q = trim($q);
        if ($q === '') {
            return $query;
        }

        $like = '%'.addcslashes($q, '%_\\').'%';

        return $query->where(function (QueryBuilder $w) use ($q, $like) {
            $w->where('p.kode', 'like', $like)
                ->orWhere('p.nama_pelanggan', 'like', $like)
                ->orWhere('p.no_meja', 'like', $like)
                ->orWhere('p.tipe', 'like', $like)
                ->orWhere('p.metode_bayar', 'like', $like)
                ->orWhere('p.approved_by_name', 'like', $like);

            if (ctype_digit($q)) {
                $w->orWhere('p.id', (int) $q);
            }
        });
    }

    /**
     * Query pesanan sah dengan alias tabel `p`.
     */
    private static function pesananSah(?CarbonInterface $mulai, ?CarbonInterface $akhir): QueryBuilder
    {
        $query = DB::table('pesanan as p')
            ->where('p.status_pembayaran', 'lunas')
            ->where('p.status_pesanan', '!=', 'batal');

        if ($mulai !== null && $akhir !== null) {
            $query->whereBetween('p.dibuat_pada', [$mulai, $akhir]);
        }

        return $query;
    }
}
