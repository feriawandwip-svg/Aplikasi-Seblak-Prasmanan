<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\Telemetry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Penerima event telemetri klien (polling gagal/retry, checkout gagal).
 * Hanya field whitelist numerik/terbatas yang diterima; tidak ada data
 * pelanggan, token, atau isi keranjang yang disimpan.
 */
class TelemetryController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'event' => ['required', 'string', 'in:poll_fail,poll_retry,poll_success,checkout_fail,checkout_conflict,client_error'],
            'surface' => ['required', 'string', 'in:menu_katalog,kasir,omzet,menu_terlaris,checkout,other'],
            'status' => ['nullable', 'integer', 'min:0', 'max:599'],
            'attempt' => ['nullable', 'integer', 'min:1', 'max:20'],
            'kode' => ['nullable', 'string', 'max:40', 'regex:/^[a-z0-9_]+$/'],
        ]);

        Telemetry::record('client.'.$data['event'], [
            'surface' => $data['surface'],
            'status' => isset($data['status']) ? (int) $data['status'] : null,
            'attempt' => isset($data['attempt']) ? (int) $data['attempt'] : null,
            'kode' => $data['kode'] ?? null,
        ]);

        return response()->json(['ok' => true], 202);
    }
}
