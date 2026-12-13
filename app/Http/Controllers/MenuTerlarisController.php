<?php

namespace App\Http\Controllers;

use App\Support\OmzetReport;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Inertia\Inertia;

class MenuTerlarisController extends Controller
{
    private const PERIODE = ['hari-ini', 'bulan-ini', 'semua'];

    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');
        $periode = $this->periodeFilter($request->query('periode'));

        [$mulai, $akhir, $label] = $this->rentang($periode);

        return Inertia::render('Staff/MenuTerlaris', [
            'staf' => $staf,
            'filters' => [
                'periode' => $periode,
            ],
            'periode_label' => $label,
            'ringkasan' => OmzetReport::ringkasanPeriode($mulai, $akhir),
            'items' => OmzetReport::itemTerlaris($mulai, $akhir, 15),
            'kuah' => OmzetReport::kuahTerlaris($mulai, $akhir, 8),
            'rasa' => OmzetReport::rasaTerlaris($mulai, $akhir, 8),
            'level' => OmzetReport::levelTerlaris($mulai, $akhir, 8),
        ]);
    }

    private function periodeFilter(mixed $value): string
    {
        return is_string($value) && in_array($value, self::PERIODE, true) ? $value : 'bulan-ini';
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
