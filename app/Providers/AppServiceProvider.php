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
    }
}
