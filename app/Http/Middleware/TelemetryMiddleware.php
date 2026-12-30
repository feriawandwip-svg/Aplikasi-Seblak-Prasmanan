<?php

namespace App\Http\Middleware;

use App\Support\Telemetry;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Middleware telemetri ringan (opt-in via TELEMETRY_ENABLED=true).
 *
 * Mencatat latency, status polling/auto-refresh, dan konflik checkout dalam
 * format JSON per baris tanpa body permintaan, cookie, token, IP, maupun
 * identitas staf/pelanggan (hanya peran staf).
 */
class TelemetryMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! Telemetry::enabled()) {
            return $next($request);
        }

        $mulai = hrtime(true);
        $response = $next($request);
        $latencyMs = round((hrtime(true) - $mulai) / 1_000_000, 2);

        $routeName = (string) ($request->route()?->getName() ?? '');

        // Endpoint pelaporan klien sudah mencatat event khususnya sendiri.
        if ($routeName !== 'api.telemetry') {
            try {
                Telemetry::record('http.request', $this->konteks($request, $response, $routeName, $latencyMs));
            } catch (\Throwable) {
                // Kegagalan telemetri tidak boleh memengaruhi respons aplikasi.
            }
        }

        return $response;
    }

    /**
     * @return array<string, mixed>
     */
    private function konteks(Request $request, Response $response, string $routeName, float $latencyMs): array
    {
        $status = $response->getStatusCode();
        $staf = $request->attributes->get('staf');
        $role = is_array($staf) ? ($staf['role'] ?? 'guest') : 'guest';

        $isInertiaPartial = $request->headers->has('X-Inertia-Partial-Data');
        $isKatalogPoll = $routeName === 'api.menu';
        $isPoll = $isInertiaPartial || $isKatalogPoll || $request->headers->has('X-Sbl-Poll');

        $pollMode = $isKatalogPoll
            ? 'katalog_poll'
            : ($isInertiaPartial ? 'auto_refresh' : ($isPoll ? 'poll' : 'request'));

        $outcome = $this->outcome($status, $routeName, $request, $response);

        return [
            'method' => $request->method(),
            'route' => $routeName !== '' ? $routeName : 'unnamed',
            'path' => $this->pathAman($request->path()),
            'surface' => $this->surface($routeName),
            'role' => $role,
            'status' => $status,
            'outcome' => $outcome,
            'latency_ms' => $latencyMs,
            'poll' => $isPoll,
            'poll_mode' => $isPoll ? $pollMode : null,
            'retry' => $request->headers->get('X-Sbl-Retry') === '1',
        ];
    }

    private function outcome(int $status, string $routeName, Request $request, Response $response): string
    {
        if ($status === 304) {
            return 'not_modified';
        }
        if ($status === 409) {
            return 'conflict';
        }
        if ($status === 429) {
            return 'throttled';
        }
        if ($status >= 400) {
            return 'fail';
        }

        // Polling katalog /api/menu yang versinya sama dengan yang dipegang
        // klien dianggap "empty/unchanged" (bukan perubahan data).
        if ($routeName === 'api.menu' && $response instanceof JsonResponse) {
            $versiKlien = trim((string) $request->headers->get('X-Sbl-Versi', ''));
            $versiServer = (string) ($response->getData(true)['versi'] ?? '');

            if ($versiKlien !== '' && $versiServer !== '' && $versiKlien === $versiServer) {
                return 'empty';
            }
        }

        return 'success';
    }

    private function surface(string $routeName): string
    {
        return match (true) {
            in_array($routeName, ['customer.order.store', 'customer.checkout'], true) => 'checkout',
            $routeName === 'api.menu' => 'menu_katalog',
            $routeName === 'kasir.index' || str_starts_with($routeName, 'kasir.') => 'kasir',
            $routeName === 'omzet.index' => 'omzet',
            $routeName === 'menu-terlaris.index' => 'menu_terlaris',
            str_starts_with($routeName, 'stok.') => 'stok',
            str_starts_with($routeName, 'owner.') => 'karyawan',
            str_starts_with($routeName, 'qr.') => 'qr',
            $routeName === 'staff.login.post' => 'auth',
            $routeName === 'api.telemetry' => 'client_telemetry',
            default => 'other',
        };
    }

    /**
     * Hapus segmen angka/panjang dari path agar kode pesanan atau ID tidak
     * pernah tercatat pada telemetri.
     */
    private function pathAman(string $path): string
    {
        $path = trim($path, '/');
        $segmen = array_map(function (string $s): string {
            if (preg_match('/^\d+$/', $s) === 1 || strlen($s) > 14 || preg_match('/^[A-Za-z0-9_-]*\d[A-Za-z0-9_-]*$/', $s) === 1) {
                return '*';
            }

            return $s;
        }, explode('/', $path));

        $hasil = implode('/', $segmen);

        return '/'.mb_substr($hasil, 0, 80);
    }
}
