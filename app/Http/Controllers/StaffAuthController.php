<?php

namespace App\Http\Controllers;

use App\Support\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class StaffAuthController extends Controller
{
    public function showLogin(Request $request)
    {
        // Halaman login tetap dapat dibuka walau sudah ada sesi aktif agar staf
        // bisa menambahkan peran lain tanpa mengeluarkan sesi kasir.
        return Inertia::render('Staff/Login', [
            'sesiAktif' => $request->session()->get('sbl_staf'),
        ]);
    }

    public function login(Request $request)
    {
        $data = $request->validate([
            'username' => 'required|string',
            'password' => 'required|string',
        ]);

        $tables = [
            'pengguna' => ['nama' => 'nama', 'role' => null],
            'kasir' => ['nama' => 'nama_kasir', 'role' => 'kasir'],
        ];

        $sudahMasuk = (bool) $request->session()->get('sbl_staf');

        foreach ($tables as $table => $cfg) {
            $row = DB::table($table)->where('username', $data['username'])->first();
            if ($row && Hash::check($data['password'], $row->password)) {
                $role = $table === 'pengguna' ? $row->role : $cfg['role'];
                $nama = $row->{$cfg['nama']};
                $aktif = property_exists($row, 'aktif') ? (bool) $row->aktif : true;
                if (! $aktif) {
                    return back()->withErrors(['username' => 'Akun ini nonaktif. Hubungi admin.']);
                }

                // Kompatibilitas untuk data lama yang masih menyimpan role pemilik.
                if ($role === 'pemilik') {
                    $role = 'admin';
                }

                $identitas = ['id' => $row->id, 'role' => $role, 'nama' => $nama, 'table' => $table];

                // Regenerasi hanya saat transisi anonim -> login agar token CSRF
                // tab/peran lain yang sudah terbuka tidak ikut kedaluwarsa.
                if (! $sudahMasuk) {
                    $request->session()->regenerate();
                }

                $peran = $this->identitasTersimpan($request);
                $peran[$role] = $identitas;
                $request->session()->put('sbl_staf_peran', $peran);
                $request->session()->put('sbl_staf', $identitas);

                AuditLog::record($request, 'login', 'auth', "Login {$role}: {$nama}", [
                    'username' => $data['username'],
                ], $table, (int) $row->id, $identitas);

                return $this->redirectByRole($role)->with('welcome', "Selamat datang, {$nama}!");
            }
        }

        return back()->withErrors(['username' => 'Nama pengguna atau kata sandi salah.']);
    }

    public function logout(Request $request)
    {
        $actor = $request->attributes->get('staf') ?: $request->session()->get('sbl_staf');
        AuditLog::record($request, 'logout', 'auth', 'Logout staf', [], null, null, is_array($actor) ? $actor : null);

        // Mengakhiri seluruh identitas staf pada perangkat ini. Sesi browser/
        // perangkat lain memakai cookie sendiri dan tidak terpengaruh.
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('staff.login');
    }

    public function showChangePassword(Request $request)
    {
        $staf = $request->attributes->get('staf');

        return Inertia::render('Staff/ChangePassword', ['staf' => $staf]);
    }

    public function updatePassword(Request $request)
    {
        $staf = $request->attributes->get('staf');
        $data = $request->validate([
            'current_password' => 'required|string',
            'password' => [
                'required', 'string', 'min:8', 'confirmed', 'different:current_password',
                'regex:/^(?=.*[A-Za-z])(?=.*\d).+$/',
            ],
        ], [
            'password.min' => 'Kata sandi baru minimal 8 karakter.',
            'password.regex' => 'Kata sandi baru harus memuat huruf dan angka.',
            'password.different' => 'Kata sandi baru harus berbeda dari kata sandi saat ini.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
        ]);

        $row = DB::table($staf['table'])->where('id', $staf['id'])->first();
        if (! $row || ! Hash::check($data['current_password'], $row->password)) {
            return back()->withErrors(['current_password' => 'Kata sandi saat ini salah.']);
        }

        DB::table($staf['table'])->where('id', $staf['id'])->update([
            'password' => Hash::make($data['password']),
        ]);

        AuditLog::record($request, 'change_password', 'auth', 'Mengubah kata sandi sendiri', [], $staf['table'] ?? null, isset($staf['id']) ? (int) $staf['id'] : null);

        return back()->with('ok', 'Kata sandi berhasil diperbarui.');
    }

    /**
     * Semua identitas staf yang aktif pada sesi ini, termasuk sesi lama yang
     * hanya menyimpan `sbl_staf`.
     *
     * @return array<string, array<string, mixed>>
     */
    private function identitasTersimpan(Request $request): array
    {
        $peran = $request->session()->get('sbl_staf_peran', []);
        $peran = is_array($peran) ? $peran : [];

        $utama = $request->session()->get('sbl_staf');
        if (is_array($utama) && isset($utama['role']) && ! isset($peran[$utama['role']])) {
            $peran[$utama['role']] = $utama;
        }

        $bersih = [];
        foreach ($peran as $role => $identitas) {
            if (is_array($identitas) && ($identitas['role'] ?? null) === 'pemilik') {
                $identitas['role'] = 'admin';
                $role = 'admin';
            }
            $bersih[$role] = $identitas;
        }

        return $bersih;
    }

    private function redirectByRole(string $role)
    {
        return redirect()->route('kasir.index');
    }
}
