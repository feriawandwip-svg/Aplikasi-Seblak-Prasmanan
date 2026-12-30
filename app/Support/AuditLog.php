<?php

namespace App\Support;

use App\Models\RiwayatSistem;
use Illuminate\Http\Request;

class AuditLog
{
    /**
     * @param  array<string, mixed>  $meta
     */
    public static function record(
        Request $request,
        string $aksi,
        string $modul,
        ?string $keterangan = null,
        array $meta = [],
        ?string $refType = null,
        ?int $refId = null,
        ?array $actor = null,
    ): void {
        try {
            $actor = $actor ?: $request->attributes->get('staf');
            if (! is_array($actor)) {
                $actor = $request->session()->get('sbl_staf');
            }

            // Jejak audit tidak menyimpan kredensial, token, atau data kontak.
            $meta = Telemetry::redact($meta);

            RiwayatSistem::create([
                'waktu' => now(),
                'user_type' => is_array($actor) ? ($actor['table'] ?? null) : null,
                'user_id' => is_array($actor) ? ($actor['id'] ?? null) : null,
                'user_name' => is_array($actor) ? ($actor['nama'] ?? null) : null,
                'role' => is_array($actor) ? ($actor['role'] ?? null) : null,
                'aksi' => $aksi,
                'modul' => $modul,
                'ref_type' => $refType,
                'ref_id' => $refId,
                'keterangan' => $keterangan,
                'meta' => $meta ?: null,
                'ip' => $request->ip(),
            ]);
        } catch (\Throwable $e) {
            // Logging audit tidak boleh memblokir alur utama; catatan kegagalan
            // hanya masuk kanal telemetri bila diaktifkan, bukan log default.
            Telemetry::record('audit.failed', ['aksi' => $aksi, 'exception' => $e::class]);
        }
    }
}
