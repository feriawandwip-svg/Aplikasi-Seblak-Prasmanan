<?php

namespace App\Http\Controllers;

use App\Services\MenuKatalog;
use Illuminate\Http\JsonResponse;

/**
 * Endpoint baca-only untuk katalog kategori & topping aktif.
 * Memakai service yang sama dengan /stok dan /menu, tanpa cache.
 */
class MenuApiController extends Controller
{
    public function index(MenuKatalog $katalog): JsonResponse
    {
        $kategori = $katalog->formatUntukPelanggan();

        return response()->json([
            'kategori' => $kategori,
            'menuFlat' => $katalog->formatMenuFlat($kategori),
            'versi' => $katalog->versi(),
        ])->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }
}
