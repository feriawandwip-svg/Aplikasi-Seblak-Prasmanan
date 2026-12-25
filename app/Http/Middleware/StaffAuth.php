<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class StaffAuth
{
    /**
     * Identitas staf disimpan per peran pada sesi yang sama sehingga beberapa
     * peran dapat aktif bersamaan tanpa saling menimpa. Kunci `sbl_staf` tetap
     * dipertahankan sebagai identitas utama/terakhir agar sesi lama dan kode
     * lain yang membacanya tetap berjalan.
     *
     * Sesi lama dengan role "pemilik" dinormalisasi menjadi "admin" agar
     * pengguna yang sedang login tidak kehilangan akses saat role disatukan.
     */
    public function handle(Request $request, Closure $next, ...$roles)
    {
        $utama = $request->session()->get('sbl_staf');
        $peran = $request->session()->get('sbl_staf_peran', []);
        $peran = is_array($peran) ? $peran : [];

        if (is_array($utama) && isset($utama['role']) && ! isset($peran[$utama['role']])) {
            // Sesi lama hanya punya `sbl_staf`; masukkan ke daftar peran.
            $peran[$utama['role']] = $utama;
        }

        $utama = $this->normalisasiIdentitas($utama);
        $peran = $this->normalisasiPeran($peran);
        $request->session()->put('sbl_staf_peran', $peran);
        if (is_array($utama)) {
            $request->session()->put('sbl_staf', $utama);
        }

        $staf = $this->pilihIdentitas($utama, $peran, $roles);

        if (! $staf) {
            $fallback = is_array($utama) ? $utama : (reset($peran) ?: null);

            // Belum pernah login sama sekali (atau data sesi tidak lengkap).
            if (! is_array($fallback) || ! isset($fallback['role'])) {
                return redirect()->route('staff.login');
            }

            // Sudah login tetapi perannya tidak berhak atas halaman ini.
            return redirect()->route($this->defaultRoute($fallback['role']));
        }

        $request->attributes->set('staf', $staf);

        return $next($request);
    }

    /**
     * @param  array<string, array<string, mixed>>  $peran
     * @return array<string, array<string, mixed>>
     */
    private function normalisasiPeran(array $peran): array
    {
        $hasil = [];
        foreach ($peran as $role => $identitas) {
            $identitas = $this->normalisasiIdentitas($identitas);
            if (! is_array($identitas) || ! isset($identitas['role'])) {
                continue;
            }
            $hasil[$identitas['role']] = $identitas;
        }

        return $hasil;
    }

    /**
     * @return array<string, mixed>|mixed
     */
    private function normalisasiIdentitas(mixed $identitas): mixed
    {
        if (is_array($identitas) && ($identitas['role'] ?? null) === 'pemilik') {
            $identitas['role'] = 'admin';
        }

        return $identitas;
    }

    /**
     * Pilih identitas yang sesuai untuk route saat ini.
     *
     * @param  array<int, string>  $roles
     */
    private function pilihIdentitas(mixed $utama, array $peran, array $roles): ?array
    {
        if (is_array($utama) && $this->boleh($utama, $roles)) {
            return $utama;
        }

        // Route tanpa batasan peran (mis. halaman kata sandi) memakai identitas utama.
        if ($roles === []) {
            return is_array($utama) ? $utama : (reset($peran) ?: null);
        }

        // Utamakan admin lalu peran yang diminta route.
        $prioritas = array_values(array_unique(array_merge(['admin'], $roles)));
        foreach ($prioritas as $role) {
            if (isset($peran[$role]) && $this->boleh($peran[$role], $roles)) {
                return $peran[$role];
            }
        }

        foreach ($peran as $identitas) {
            if ($this->boleh($identitas, $roles)) {
                return $identitas;
            }
        }

        return null;
    }

    /**
     * @param  array<int, string>  $roles
     */
    private function boleh(mixed $identitas, array $roles): bool
    {
        if (! is_array($identitas) || ! isset($identitas['role'])) {
            return false;
        }

        return $roles === [] || in_array($identitas['role'], $roles, true);
    }

    private function defaultRoute(string $role): string
    {
        return 'kasir.index';
    }
}
