<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class StaffAuthController extends Controller
{
    public function showLogin()
    {
        if (session('sbl_staf')) {
            return $this->redirectByRole(session('sbl_staf.role'));
        }

        return Inertia::render('Staff/Login');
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

        foreach ($tables as $table => $cfg) {
            $row = DB::table($table)->where('username', $data['username'])->first();
            if ($row && Hash::check($data['password'], $row->password)) {
                $role = $table === 'pengguna' ? $row->role : $cfg['role'];
                $nama = $row->{$cfg['nama']};
                $request->session()->regenerate();
                session(['sbl_staf' => ['id' => $row->id, 'role' => $role, 'nama' => $nama, 'table' => $table]]);

                return $this->redirectByRole($role)->with('welcome', "Selamat datang, {$nama}!");
            }
        }

        return back()->withErrors(['username' => 'Nama pengguna atau kata sandi salah.']);
    }

    public function logout(Request $request)
    {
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

    private function redirectByRole(string $role)
    {
        return match ($role) {
            'dapur' => redirect()->route('dapur.index'),
            default => redirect()->route('kasir.index'),
        };
    }
}
