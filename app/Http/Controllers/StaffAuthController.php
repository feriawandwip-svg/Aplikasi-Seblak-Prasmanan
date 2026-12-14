<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class StaffAuthController extends Controller
{
    public function showLogin(Request $request)
    {
        // Halaman login tetap dapat dibuka walau sudah ada sesi aktif agar staf
        // bisa menambahkan peran lain (mis. dapur) tanpa mengeluarkan sesi kasir.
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
            'dapur' => ['nama' => 'nama_koki', 'role' => 'dapur'],
        ];

        $sudahMasuk = (bool) $request->session()->get('sbl_staf');

        foreach ($tables as $table => $cfg) {
            $row = DB::table($table)->where('username', $data['username'])->first();
            if ($row && Hash::check($data['password'], $row->password)) {
                $role = $table === 'pengguna' ? $row->role : $cfg['role'];
                $nama = $row->{$cfg['nama']};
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

                return $this->redirectByRole($role)->with('welcome', "Selamat datang, {$nama}!");
            }
        }

        return back()->withErrors(['username' => 'Nama pengguna atau kata sandi salah.']);
    }

    public function logout(Request $request)
    {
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
            'password' => 'required|string|min:6|confirmed',
        ]);

        $row = DB::table($staf['table'])->where('id', $staf['id'])->first();
        if (! $row || ! Hash::check($data['current_password'], $row->password)) {
            return back()->withErrors(['current_password' => 'Kata sandi saat ini salah.']);
        }

        DB::table($staf['table'])->where('id', $staf['id'])->update([
            'password' => Hash::make($data['password']),
        ]);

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

        return $peran;
    }

    private function redirectByRole(string $role)
    {
        return match ($role) {
            'dapur' => redirect()->route('dapur.index'),
            default => redirect()->route('kasir.index'),
        };
    }
}
