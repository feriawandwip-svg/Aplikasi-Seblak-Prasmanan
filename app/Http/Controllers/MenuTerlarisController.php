<?php

namespace App\Http\Controllers;

use App\Support\OmzetReport;
use App\Support\StaffAccess;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Inertia\Inertia;

class MenuTerlarisController extends Controller
{
    private const PERIODE = ['hari-ini', 'bulan-ini', 'semua'];

    private const KATEGORI = ['item', 'kuah', 'level'];

    public function index(Request $request)
    {
        $staf = StaffAccess::authorize($request, ['kasir', 'admin'], 'menu_terlaris');
        $periode = $this->periodeFilter($request->query('periode'));

        [$mulai, $akhir, $label] = $this->rentang($periode);

        $kategori = $this->kategoriFilter($request->query('kategori'));

        return Inertia::render('Staff/MenuTerlaris', [
            'staf' => $staf,
            'filters' => [
                'periode' => $periode,
                'kategori' => $kategori,
            ],
            'periode_label' => $label,
            'ringkasan' => OmzetReport::ringkasanPeriode($mulai, $akhir),
            'items' => OmzetReport::itemTerlaris($mulai, $akhir, 15),
            'kuah' => OmzetReport::jenisSeblakTerlaris($mulai, $akhir, 8),
            'level' => OmzetReport::levelTerlaris($mulai, $akhir, 8),
        ]);
    }

    private function periodeFilter(mixed $value): string
    {
        return is_string($value) && in_array($value, self::PERIODE, true) ? $value : 'bulan-ini';
    }

    private function kategoriFilter(mixed $value): string
    {
        // URL lama ?kategori=rasa (atau nilai tak dikenal) difallback aman ke item.
        return is_string($value) && in_array($value, self::KATEGORI, true) ? $value : 'item';
    }

    /**
     * @return array{0: ?CarbonInterface, 1: ?CarbonInterface, 2: string}
     */
    private function rentang(string $periode): array
    {
        return match ($periode) {
            'hari-ini' => [now()->startOfDay(), now()->endOfDay(), 'Hari ini'],
            'semua' => [null, null, 'Semua waktu'],
            default => [now()->startOfMonth(), now()->endOfDay(), 'Bulan ini'],
        };
    }
}
