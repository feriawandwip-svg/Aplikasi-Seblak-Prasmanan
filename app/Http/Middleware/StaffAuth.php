<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;

class StaffAuth
{
    /**
     * Identitas staf disimpan per peran pada sesi yang sama sehingga beberapa
     * peran dapat aktif bersamaan tanpa saling menimpa. Kunci `sbl_staf` tetap
     * dipertahankan sebagai identitas utama/terakhir agar sesi lama dan kode
     * lain yang membacanya tetap berjalan.
     *
     * Sesi lama dengan role "pemilik" dinormalisasi menjadi "admin". Seluruh
     * identitas diverifikasi terhadap database aktif: akun yang dicabut,
     * dinonaktifkan, atau dihapus kehilangan akses pada permintaan berikutnya,
     * bahkan jika sesi browser masih terbuka.
     */
    public function handle(Request $request, Closure $next, ...$roles): Response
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

        if (config('seblak.strict_session_check', true)) {
            $utama = $this->identitasMasihBerlaku($utama) ? $utama : null;
            $peran = array_filter($peran, fn ($identitas) => $this->identitasMasihBerlaku($identitas));
        }

        $request->session()->put('sbl_staf_peran', $peran);
        if (is_array($utama)) {
            $request->session()->put('sbl_staf', $utama);
        } else {
            $request->session()->forget('sbl_staf');
            $utama = reset($peran) ?: null;
        }

        $staf = $this->pilihIdentitas($utama, $peran, $roles);

        if (! $staf) {
            $fallback = is_array($utama) ? $utama : (reset($peran) ?: null);

            // Belum pernah login sama sekali (atau data sesi tidak lengkap).
            if (! is_array($fallback) || ! isset($fallback['role'])) {
                return $this->tolak($request, 401, 'Autentikasi staf diperlukan.', 'staff.login');
            }

            // Sudah login tetapi perannya tidak berhak atas halaman ini.
            return $this->tolak($request, 403, 'Peran staf tidak memiliki akses ke sumber daya ini.', 'kasir.index');
        }

        $request->attributes->set('staf', $staf);

        return $next($request);
    }

    private function tolak(Request $request, int $status, string $pesan, string $route): Response
    {
        if ($request->expectsJson() || $request->is('api/*')) {
            return response()->json(['ok' => false, 'message' => $pesan], $status);
        }

        return redirect()->route($route);
    }

    /**
     * Pastikan identitas pada sesi masih cocok dengan akun aktif di database.
     */
    private function identitasMasihBerlaku(mixed $identitas): bool
    {
        if (! is_array($identitas) || ! isset($identitas['id'], $identitas['table'], $identitas['role'])) {
            return false;
        }

        $id = (int) $identitas['id'];
        $table = (string) $identitas['table'];
        $role = (string) $identitas['role'];

        if ($id <= 0) {
            return false;
        }

        if ($table === 'kasir' && $role === 'kasir') {
            $query = DB::table('kasir')->where('id', $id);
            if (Schema::hasColumn('kasir', 'aktif')) {
                $query->where('aktif', 1);
            }

            return $query->whereNotNull('username')->exists();
        }

        if ($table === 'pengguna' && $role === 'admin') {
            return DB::table('pengguna')
                ->where('id', $id)
                ->whereIn('role', ['admin', 'pemilik'])
                ->whereNotNull('username')
                ->exists();
        }

        return false;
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
}
