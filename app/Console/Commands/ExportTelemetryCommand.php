<?php

namespace App\Console\Commands;

use App\Support\Telemetry;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

class ExportTelemetryCommand extends Command
{
    protected $signature = 'seblak:telemetry-export
        {--format=json : Format ringkasan: json atau csv}
        {--from= : Filter tanggal awal (YYYY-MM-DD) berdasarkan timestamp event}
        {--to= : Filter tanggal akhir (YYYY-MM-DD)}
        {--event= : Hanya hitung event tertentu (mis. http.request)}
        {--out= : Tulis ke file ini (atau "stdout" untuk mencetak langsung)}';

    protected $description = 'Ekspor ringkasan metrik telemetri (latency, polling, konflik checkout) ke JSON/CSV.';

    public function handle(): int
    {
        $format = strtolower((string) $this->option('format'));
        if (! in_array($format, ['json', 'csv'], true)) {
            $this->error('Format harus "json" atau "csv".');

            return self::INVALID;
        }

        $path = (string) config('telemetry.path', storage_path('logs/telemetry.log'));
        if (! is_file($path)) {
            $this->error("File telemetri tidak ditemukan: {$path}. Aktifkan TELEMETRY_ENABLED=true lalu jalankan skenario uji.");

            return self::FAILURE;
        }

        $from = $this->tanggal($this->option('from'));
        $to = $this->tanggal($this->option('to'));
        $filterEvent = trim((string) $this->option('event'));

        $records = [];
        $handle = fopen($path, 'r');
        if ($handle === false) {
            $this->error("Gagal membaca file telemetri: {$path}");

            return self::FAILURE;
        }

        while (($line = fgets($handle)) !== false) {
            $line = trim($line);
            if ($line === '' || $line[0] !== '{') {
                continue;
            }
            $data = json_decode($line, true);
            if (! is_array($data)) {
                continue;
            }
            $event = (string) ($data['event'] ?? '');
            if ($event === '' || ($filterEvent !== '' && $event !== $filterEvent)) {
                continue;
            }
            $waktu = $this->waktu($data['ts'] ?? null);
            if ($from && (! $waktu || $waktu->lt($from))) {
                continue;
            }
            if ($to && (! $waktu || $waktu->gt($to))) {
                continue;
            }
            $records[] = Telemetry::redact($data);
        }
        fclose($handle);

        $summary = $this->ringkas($records);
        $isi = $format === 'csv' ? $this->keCsv($summary) : json_encode($summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE).PHP_EOL;

        $out = $this->option('out');
        if ($out === 'stdout') {
            $this->output->write($isi);

            return self::SUCCESS;
        }

        $tujuan = is_string($out) && trim($out) !== ''
            ? $out
            : storage_path('app/telemetry-summary-'.now()->format('Ymd-His').'.'.$format);

        $dir = dirname($tujuan);
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        file_put_contents($tujuan, $isi);

        $this->info("Ringkasan telemetri ({$summary['total_records']} event) disimpan ke: {$tujuan}");

        return self::SUCCESS;
    }

    private function tanggal(mixed $value): ?Carbon
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }
        try {
            return Carbon::parse(trim($value))->startOfDay();
        } catch (\Throwable) {
            return null;
        }
    }

    private function waktu(mixed $value): ?Carbon
    {
        if (! is_string($value) || $value === '') {
            return null;
        }
        try {
            return Carbon::parse($value);
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $records
     * @return array<string, mixed>
     */
    private function ringkas(array $records): array
    {
        $byEvent = [];
        $http = array_values(array_filter($records, fn ($r) => ($r['event'] ?? null) === 'http.request'));

        foreach ($records as $r) {
            $e = (string) ($r['event'] ?? 'unknown');
            $byEvent[$e] = ($byEvent[$e] ?? 0) + 1;
        }
        ksort($byEvent);

        $latensi = array_map(fn ($r) => (float) ($r['latency_ms'] ?? 0), $http);
        $outcome = [];
        $surface = [];
        $pollOutcome = [];
        $pollModes = [];
        $pollCount = 0;
        $retryCount = 0;
        $authRequests = 0;
        $authFailed = 0;

        foreach ($http as $r) {
            $o = (string) ($r['outcome'] ?? 'unknown');
            $outcome[$o] = ($outcome[$o] ?? 0) + 1;

            if (($r['route'] ?? '') === 'staff.login.post') {
                $authRequests++;
                if ($o === 'fail') {
                    $authFailed++;
                }
            }

            $s = (string) ($r['surface'] ?? 'other');
            $surface[$s]['requests'] = ($surface[$s]['requests'] ?? 0) + 1;
            $surface[$s]['latency'][] = (float) ($r['latency_ms'] ?? 0);
            $surface[$s]['outcomes'][$o] = ($surface[$s]['outcomes'][$o] ?? 0) + 1;

            if (! empty($r['poll'])) {
                $pollCount++;
                if (! empty($r['retry'])) {
                    $retryCount++;
                }
                $pollOutcome[$o] = ($pollOutcome[$o] ?? 0) + 1;
                $mode = (string) ($r['poll_mode'] ?? 'poll');
                $pollModes[$mode] = ($pollModes[$mode] ?? 0) + 1;
            }
        }

        $surfaceOut = [];
        foreach ($surface as $nama => $s) {
            $surfaceOut[$nama] = [
                'requests' => $s['requests'],
                'avg_ms' => round(array_sum($s['latency']) / max(1, count($s['latency'])), 2),
                'p95_ms' => $this->persentil($s['latency'], 95),
                'max_ms' => round(max($s['latency']) ?: 0, 2),
                'outcomes' => $s['outcomes'],
            ];
        }
        ksort($surfaceOut);
        ksort($outcome);
        ksort($pollOutcome);
        ksort($pollModes);

        $checkout = [
            'success' => $this->hitungEvent($records, ['checkout.success']),
            'failed' => $this->hitungEvent($records, ['checkout.failed', 'client.checkout_fail']),
            'stock_exhausted' => $this->hitungEvent($records, ['checkout.stock_exhausted']),
            'item_unavailable' => $this->hitungEvent($records, ['checkout.item_unavailable']),
            'qr_lock_conflict' => $this->hitungEvent($records, ['checkout.qr_lock_conflict']),
            'edit_conflict' => $this->hitungEvent($records, ['checkout.edit_conflict']),
            'concurrency_retry' => $this->hitungEvent($records, ['checkout.concurrency_retry']),
            'client_conflict' => $this->hitungEvent($records, ['client.checkout_conflict']),
            'kasir_conflicts' => $this->hitungEvent($records, ['kasir.approve_conflict', 'kasir.cancel_conflict']),
        ];

        return [
            'generated_at' => now()->toIso8601String(),
            'total_records' => count($records),
            'events' => $byEvent,
            'http' => [
                'requests' => count($http),
                'latency_ms' => [
                    'avg' => round(array_sum($latensi) / max(1, count($latensi)), 2),
                    'p50' => $this->persentil($latensi, 50),
                    'p95' => $this->persentil($latensi, 95),
                    'max' => round(max($latensi ?: [0]), 2),
                ],
                'outcomes' => $outcome,
                'surfaces' => $surfaceOut,
                'polling' => [
                    'requests' => $pollCount,
                    'retries' => $retryCount,
                    'modes' => $pollModes,
                    'outcomes' => $pollOutcome,
                ],
            ],
            'checkout' => $checkout,
            'security' => [
                'authorization_denied' => $this->hitungEvent($records, ['authorization.denied']),
                'auth_login_requests' => $authRequests,
                'auth_login_failed' => $authFailed,
                'rate_limited_requests' => (int) ($outcome['throttled'] ?? 0),
                'karyawan_revoked' => $this->hitungEvent($records, ['karyawan.revoked']),
            ],
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $records
     * @param  array<int, string>  $events
     */
    private function hitungEvent(array $records, array $events): int
    {
        $n = 0;
        foreach ($records as $r) {
            if (in_array((string) ($r['event'] ?? ''), $events, true)) {
                $n++;
            }
        }

        return $n;
    }

    /**
     * @param  array<int, float|int>  $values
     */
    private function persentil(array $values, int $p): float
    {
        if ($values === []) {
            return 0.0;
        }
        sort($values);
        $index = (int) ceil(($p / 100) * count($values)) - 1;
        $index = max(0, min(count($values) - 1, $index));

        return round((float) $values[$index], 2);
    }

    /**
     * @param  array<string, mixed>  $summary
     */
    private function keCsv(array $summary): string
    {
        $rows = [];
        $rows[] = ['category', 'metric', 'key', 'count', 'avg_ms', 'p50_ms', 'p95_ms', 'max_ms'];

        $rows[] = ['overview', 'total_records', '', $summary['total_records'], '', '', '', ''];

        foreach ($summary['events'] as $event => $count) {
            $rows[] = ['event', 'count', $event, $count, '', '', '', ''];
        }

        $http = $summary['http'];
        $rows[] = ['http', 'requests', 'total', $http['requests'], $http['latency_ms']['avg'], $http['latency_ms']['p50'], $http['latency_ms']['p95'], $http['latency_ms']['max']];

        foreach ($http['outcomes'] as $outcome => $count) {
            $rows[] = ['http', 'outcome', $outcome, $count, '', '', '', ''];
        }

        foreach ($http['surfaces'] as $surface => $s) {
            $rows[] = ['http', 'surface', $surface, $s['requests'], $s['avg_ms'], '', $s['p95_ms'], $s['max_ms']];
            foreach ($s['outcomes'] as $outcome => $count) {
                $rows[] = ['http', 'surface_outcome', $surface.':'.$outcome, $count, '', '', '', ''];
            }
        }

        $rows[] = ['http', 'polling_requests', 'total', $http['polling']['requests'], '', '', '', ''];
        $rows[] = ['http', 'polling_retries', 'total', $http['polling']['retries'], '', '', '', ''];
        foreach ($http['polling']['outcomes'] as $outcome => $count) {
            $rows[] = ['http', 'polling_outcome', $outcome, $count, '', '', '', ''];
        }

        foreach ($summary['checkout'] as $metric => $count) {
            $rows[] = ['checkout', $metric, 'count', $count, '', '', '', ''];
        }

        foreach ($summary['security'] as $metric => $count) {
            $rows[] = ['security', $metric, 'count', $count, '', '', '', ''];
        }

        $fp = fopen('php://temp', 'r+');
        foreach ($rows as $row) {
            fputcsv($fp, $row, ',', '"', '\\');
        }
        rewind($fp);
        $csv = stream_get_contents($fp) ?: '';
        fclose($fp);

        return $csv;
    }
}
