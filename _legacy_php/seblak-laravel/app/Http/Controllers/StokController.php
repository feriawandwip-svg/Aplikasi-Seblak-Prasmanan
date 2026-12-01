<?php

namespace App\Http\Controllers;

use App\Models\Kategori;
use App\Models\Kuah;
use App\Models\Meja;
use Illuminate\Http\Request;

class StokController extends Controller
{
    public function index(Request $request)
    {
        $staf = $request->attributes->get('staf');
        $kategori = Kategori::with(['menuItems' => fn ($q) => $q->orderByDesc('aktif')->orderBy('id')])->orderBy('urutan')->get();
        $kuah = Kuah::orderBy('id')->get();
        $meja = Meja::orderBy('nomor_meja')->get();

        return view('staff.stok', compact('staf', 'kategori', 'kuah', 'meja'));
    }
}
