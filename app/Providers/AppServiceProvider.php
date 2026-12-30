<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Batasi percobaan login per kombinasi IP + nama pengguna agar
        // beberapa perangkat di jaringan yang sama tidak saling memblokir,
        // sambil tetap menjaga proteksi brute force lewat batas agregat per IP.
        RateLimiter::for('staff-login', function (Request $request) {
            $input = $request->input('username');
            $username = is_string($input) ? Str::lower($input) : '';
            $kunci = $username !== '' ? $request->ip().'|'.$username : $request->ip();

            return [
                Limit::perMinute(6)->by($kunci),
                Limit::perMinute(30)->by($request->ip()),
            ];
        });

        // Checkout pelanggan: batasi mutasi pesanan per IP + sesi agar tidak
        // membanjiri transaksi atomik maupun pemotongan stok.
        RateLimiter::for('checkout', function (Request $request) {
            $sesi = (string) $request->session()->getId();

            return [
                Limit::perMinute(30)->by($request->ip().'|'.$sesi),
            ];
        });

        // Mutasi staf (stok, kasir, karyawan, QR): batas per IP + peran staf.
        RateLimiter::for('staff-mutation', function (Request $request) {
            $staf = $request->attributes->get('staf');
            $kunci = is_array($staf)
                ? ($staf['table'] ?? 'staf').':'.($staf['id'] ?? 0)
                : 'anon';

            return [
                Limit::perMinute(120)->by($request->ip().'|'.$kunci),
            ];
        });

        // Endpoint baca/JSON (drill-down omzet, menu terlaris, polling katalog).
        RateLimiter::for('staff-read', function (Request $request) {
            return Limit::perMinute(240)->by($request->ip());
        });

        // Event telemetri klien (opt-in) dibatasi ketat agar tidak bisa dipakai
        // membanjiri disk/log.
        RateLimiter::for('telemetry', function (Request $request) {
            return Limit::perMinute(60)->by($request->ip());
        });
    }
}
