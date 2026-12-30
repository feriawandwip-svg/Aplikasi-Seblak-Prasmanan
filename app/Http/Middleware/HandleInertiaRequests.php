<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Inertia\Middleware;
use Symfony\Component\HttpFoundation\Response;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function handle(Request $request, Closure $next): Response
    {
        $response = parent::handle($request, $next);

        // Katalog pelanggan tidak boleh disimpan cache browser agar perubahan
        // dari /stok langsung tampil saat /menu dibuka atau di-refresh.
        if ($request->is('menu', 'checkout', 'stok', 'owner/qris')) {
            $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        }

        return $response;
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                // Utamakan identitas yang sudah dipilih middleware sesuai route.
                'staff' => fn () => $request->attributes->get('staf')
                    ?: $request->session()->get('sbl_staf'),
            ],
            'flash' => [
                'ok' => fn () => $request->session()->get('ok'),
                'error' => fn () => $request->session()->get('error'),
                'welcome' => fn () => $request->session()->get('welcome'),
            ],
            // Hanya flag boolean; tidak ada kredensial/data sensitif yang dibagikan.
            'telemetryEnabled' => fn () => (bool) config('telemetry.enabled', false),
        ];
    }
}
