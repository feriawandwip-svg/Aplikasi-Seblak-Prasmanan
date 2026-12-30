<?php

namespace App\Support;

use Illuminate\Support\Facades\Log;
use Monolog\Formatter\LineFormatter;
use Monolog\Handler\StreamHandler;

/**
 * Pencatatan telemetri terstruktur (JSON per baris) untuk evaluasi kuantitatif.
 *
 * Terpisah dari log default aplikasi, dapat dinyalakan/dimatikan melalui
 * TELEMETRY_ENABLED, dan secara aktif meredaksi kredensial/token/data pribadi.
 */
class Telemetry
{
    public static function enabled(): bool
    {
        return (bool) config('telemetry.enabled', false);
    }

    /**
     * @param  array<string, mixed>  $context
     */
    public static function record(string $event, array $context = []): void
    {
        if (! self::enabled()) {
            return;
        }

        try {
            $payload = [
                'ts' => now()->toIso8601String(),
                'event' => $event,
                'env' => config('app.env'),
                ...self::redact($context),
            ];

            // Bangun logger dari konfigurasi path saat dipanggil agar path dapat
            // diarahkan ke file sementara pada pengujian tanpa cache config.
            $logger = Log::build([
                'driver' => 'monolog',
                'level' => 'info',
                'handler' => StreamHandler::class,
                'handler_with' => [
                    'stream' => (string) config('telemetry.path', storage_path('logs/telemetry.log')),
                ],
                'formatter' => LineFormatter::class,
                'formatter_with' => [
                    'format' => "%message%\n",
                ],
            ]);

            $logger->info(json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) ?: '{}');
        } catch (\Throwable) {
            // Telemetri pengujian tidak boleh mengganggu alur utama aplikasi.
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function redact(array $data): array
    {
        $terlarang = array_change_key_case(
            array_flip((array) config('telemetry.redact_keys', [])),
            CASE_LOWER,
        );

        $bersih = [];
        foreach ($data as $kunci => $nilai) {
            $kunci = (string) $kunci;
            if (isset($terlarang[strtolower($kunci)])) {
                continue;
            }

            if (is_array($nilai)) {
                $bersih[$kunci] = self::redact($nilai);
            } elseif (is_string($nilai)) {
                $bersih[$kunci] = mb_substr($nilai, 0, 120);
            } elseif (is_bool($nilai) || is_int($nilai) || is_float($nilai) || $nilai === null) {
                $bersih[$kunci] = $nilai;
            } else {
                $bersih[$kunci] = (string) $nilai;
            }
        }

        return $bersih;
    }
}
