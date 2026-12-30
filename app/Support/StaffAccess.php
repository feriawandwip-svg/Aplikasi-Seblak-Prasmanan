<?php

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Otorisasi peran server-side terpusat sebagai lapisan pertahanan kedua
 * setelah middleware `staff.auth` pada route.
 */
class StaffAccess
{
    /**
     * @param  array<int, string>  $roles
     * @return array<string, mixed>
     */
    public static function authorize(Request $request, array $roles, string $modul): array
    {
        $staf = $request->attributes->get('staf');

        if (is_array($staf) && in_array($staf['role'] ?? null, $roles, true)) {
            return $staf;
        }

        Telemetry::record('authorization.denied', ['modul' => $modul, 'roles' => $roles]);

        if ($request->expectsJson() || $request->is('api/*')) {
            abort(response()->json([
                'ok' => false,
                'message' => 'Peran staf tidak memiliki akses ke sumber daya ini.',
                'kode' => 'akses_ditolak',
            ], 403));
        }

        abort(403);
    }
}
