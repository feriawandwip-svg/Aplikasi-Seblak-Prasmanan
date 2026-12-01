<?php

namespace App\Http\Controllers;

use App\Models\Meja;
use Illuminate\Http\Request;
use Inertia\Inertia;

class QrController extends Controller
{
    public function index(Request $request)
    {
        $meja = (int) $request->query('meja', 1);
        $mejaList = Meja::where('aktif', 1)->orderBy('nomor_meja')->pluck('nomor_meja')->values();
        if (! $mejaList->contains($meja)) {
            $meja = (int) ($mejaList->first() ?? 1);
        }
        $url = url('/?meja='.$meja);

        return Inertia::render('Staff/Qr', ['meja' => $meja, 'mejaList' => $mejaList, 'url' => $url]);
    }
}
