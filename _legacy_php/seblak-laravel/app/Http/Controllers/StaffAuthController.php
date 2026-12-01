<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class StaffAuthController extends Controller
{
    public function showLogin()
    {
        if (session('sbl_staf')) {
            return $this->redirectByRole(session('sbl_staf.role'));
        }

        return view('staff.login');
    }

    public function login(Request $request)
    {
        $data = $request->validate([
            'username' => 'required|string',
            'password' => 'required|string',
        ]);

        $tables = [
            'pengguna' => ['role_col' => 'role', 'nama' => 'nama'],
            'kasir' => ['role' => 'kasir', 'nama' => 'nama_kasir'],
            'dapur' => ['role' => 'dapur', 'nama' => 'nama_koki'],
        ];

        foreach ($tables as $table => $cfg) {
            $row = DB::table($table)->where('username', $data['username'])->first();
            if ($row && Hash::check($data['password'], $row->password)) {
                $role = $table === 'pengguna' ? $row->role : $cfg['role'];
                $nama = $table === 'pengguna' ? $row->nama : $row->{$cfg['nama']};
                session(['sbl_staf' => ['id' => $row->id, 'role' => $role, 'nama' => $nama, 'table' => $table]]);
                session()->flash('welcome', "Selamat datang, {$nama}!");

                return $this->redirectByRole($role);
            }
        }

        return back()->withErrors(['username' => 'Username atau password salah.'])->withInput();
    }

    public function logout(Request $request)
    {
        $request->session()->forget('sbl_staf');

        return redirect()->route('staff.login');
    }

    private function redirectByRole(string $role)
    {
        return match ($role) {
            'dapur' => redirect()->route('dapur.index'),
            default => redirect()->route('kasir.index'),
        };
    }
}
