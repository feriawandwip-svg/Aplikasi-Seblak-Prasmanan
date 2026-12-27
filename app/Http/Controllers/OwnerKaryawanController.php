<?php

namespace App\Http\Controllers;

use App\Models\Bagian;
use App\Models\Kasir;
use App\Models\Pesanan;
use App\Support\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class OwnerKaryawanController extends Controller
{
    private const PASSWORD_AWAL = '12345678';

    public function index(Request $request)
    {
        $this->authorizeAdmin($request);

        $bagian = Bagian::orderBy('nama')->get()->map(fn ($b) => [
            'id' => $b->id,
            'nama' => $b->nama,
            'aktif' => (bool) $b->aktif,
            'jumlah_karyawan' => Kasir::where('bagian_id', $b->id)->count(),
        ])->values();

        return Inertia::render('Staff/Owner/Karyawan', [
            'staf' => $request->attributes->get('staf'),
            'bagian' => $bagian,
            'karyawan' => $this->karyawanRows(),
            'kata_sandi_awal' => self::PASSWORD_AWAL,
        ]);
    }

    public function storeBagian(Request $request)
    {
        $this->authorizeAdmin($request);
        $data = $request->validate([
            'nama' => ['required', 'string', 'max:80', Rule::unique('bagian', 'nama')],
            'aktif' => ['nullable', 'boolean'],
        ]);

        $bagian = Bagian::create([
            'nama' => $data['nama'],
            'aktif' => (bool) ($data['aktif'] ?? true),
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);

        AuditLog::record($request, 'create', 'bagian', "Menambah bagian {$bagian->nama}", ['nama' => $bagian->nama], 'bagian', $bagian->id);

        return back()->with('ok', 'Bagian ditambahkan.');
    }

    public function updateBagian(Request $request, $id)
    {
        $this->authorizeAdmin($request);
        $bagian = Bagian::findOrFail($id);
        $data = $request->validate([
            'nama' => ['required', 'string', 'max:80', Rule::unique('bagian', 'nama')->ignore($bagian->id)],
            'aktif' => ['nullable', 'boolean'],
        ]);

        $before = $bagian->only(['nama', 'aktif']);
        $bagian->update([
            'nama' => $data['nama'],
            'aktif' => (bool) ($data['aktif'] ?? false),
            'diperbarui_pada' => now(),
        ]);

        AuditLog::record($request, 'update', 'bagian', "Memperbarui bagian {$bagian->nama}", ['before' => $before, 'after' => $bagian->only(['nama', 'aktif'])], 'bagian', $bagian->id);

        return back()->with('ok', 'Bagian diperbarui.');
    }

    public function destroyBagian(Request $request, $id)
    {
        $this->authorizeAdmin($request);
        $bagian = Bagian::findOrFail($id);

        $dipakai = Kasir::where('bagian_id', $bagian->id)->exists();
        if ($dipakai) {
            return back()->with('error', 'Bagian masih dipakai karyawan. Nonaktifkan atau pindahkan karyawan terlebih dahulu.');
        }

        $nama = $bagian->nama;
        $bagianId = $bagian->id;
        $bagian->delete();
        AuditLog::record($request, 'delete', 'bagian', "Menghapus bagian {$nama}", ['nama' => $nama], 'bagian', $bagianId);

        return back()->with('ok', 'Bagian dihapus.');
    }

    /**
     * Admin membuat data karyawan sekaligus akun login Kasir dengan kata sandi
     * awal otomatis. Admin tidak pernah menentukan atau mengubah kata sandi
     * karyawan; perubahan hanya dapat dilakukan karyawan sendiri.
     */
    public function storeKaryawan(Request $request)
    {
        $this->authorizeAdmin($request);
        $data = $this->validateKaryawan($request);
        $isKasir = $this->isKasirBagian($data['bagian_id'] ?? null);

        $id = DB::transaction(function () use ($data, $isKasir) {
            return DB::table('kasir')->insertGetId([
                'kode_karyawan' => ($data['kode_karyawan'] ?? null) ?: null,
                'nama_kasir' => $data['nama'],
                'kontak' => ($data['kontak'] ?? null) ?: null,
                'tanggal_masuk' => ($data['tanggal_masuk'] ?? null) ?: now()->toDateString(),
                'alamat' => ($data['alamat'] ?? null) ?: null,
                'catatan' => ($data['catatan'] ?? null) ?: null,
                'bagian_id' => ($data['bagian_id'] ?? null) ?: null,
                'username' => $isKasir ? $data['username'] : null,
                'password' => $isKasir ? Hash::make(self::PASSWORD_AWAL) : null,
                'aktif' => $isKasir ? (bool) ($data['aktif'] ?? true) : (bool) ($data['aktif'] ?? true),
            ]);
        });

        AuditLog::record($request, 'create', 'karyawan', "Menambah karyawan {$data['nama']}", [
            'username' => $isKasir ? $data['username'] : null,
            'role' => $isKasir ? 'kasir' : null,
            'table' => 'kasir',
            'bagian_kasir' => $isKasir,
        ], 'kasir', (int) $id);

        $pesan = $isKasir
            ? 'Karyawan ditambahkan. Akun kasir otomatis dibuat dengan kata sandi awal '.self::PASSWORD_AWAL.'.'
            : 'Karyawan ditambahkan. Bagian ini tidak memerlukan akun login kasir.';

        return back()->with('ok', $pesan);
    }

    public function updateKaryawan(Request $request, string $table, int $id)
    {
        $this->authorizeAdmin($request);
        $row = $this->karyawanRow($table, $id);
        $data = $this->validateKaryawan($request, $id);
        $isKasir = $this->isKasirBagian($data['bagian_id'] ?? null);
        $punyaLoginSebelumnya = filled($row->username ?? null) || filled($row->password ?? null);

        DB::transaction(function () use ($data, $id, $isKasir, $row) {
            $update = [
                'kode_karyawan' => ($data['kode_karyawan'] ?? null) ?: null,
                'nama_kasir' => $data['nama'],
                'kontak' => ($data['kontak'] ?? null) ?: null,
                'tanggal_masuk' => ($data['tanggal_masuk'] ?? null) ?: null,
                'alamat' => ($data['alamat'] ?? null) ?: null,
                'catatan' => ($data['catatan'] ?? null) ?: null,
                'bagian_id' => ($data['bagian_id'] ?? null) ?: null,
                'aktif' => (bool) ($data['aktif'] ?? true),
            ];

            if ($isKasir) {
                $update['username'] = $data['username'];
                // Pertahankan password lama; buat default hanya jika belum pernah punya.
                if (blank($row->password ?? null)) {
                    $update['password'] = Hash::make(self::PASSWORD_AWAL);
                }
            } else {
                // Cabut akun login kasir secara aman saat pindah ke bagian non-kasir.
                $update['username'] = null;
                $update['password'] = null;
            }

            DB::table('kasir')->where('id', $id)->update($update);
        });

        // Jika login dicabut, hapus identitas sesi kasir yang masih aktif agar tidak bisa akses.
        if (! $isKasir && $punyaLoginSebelumnya) {
            $this->hapusIdentitasSesi($request, $id);
        }

        AuditLog::record($request, 'update', 'karyawan', "Memperbarui karyawan {$data['nama']}", [
            'username' => $isKasir ? $data['username'] : null,
            'table' => 'kasir',
            'aktif' => (bool) ($data['aktif'] ?? true),
            'bagian_kasir' => $isKasir,
            'login_dicabut' => ! $isKasir && $punyaLoginSebelumnya,
        ], 'kasir', $id);

        $pesan = 'Data karyawan diperbarui.';
        if (! $isKasir && $punyaLoginSebelumnya) {
            $pesan = 'Data karyawan diperbarui. Akun login kasir dicabut karena bagian bukan Kasir.';
        } elseif ($isKasir && ! $punyaLoginSebelumnya) {
            $pesan = 'Data karyawan diperbarui. Akun kasir aktif dengan kata sandi awal '.self::PASSWORD_AWAL.' (jika belum pernah disetel).';
        }

        return back()->with('ok', $pesan);
    }

    /**
     * Menghapus data karyawan sekaligus akun login kasirnya dalam satu
     * transaksi. Snapshot nama pada pesanan/riwayat persetujuan sengaja tidak
     * diubah agar audit log tetap utuh.
     */
    public function destroyKaryawan(Request $request, string $table, int $id)
    {
        $this->authorizeAdmin($request);
        $row = $this->karyawanRow($table, $id);
        $nama = $row->nama_kasir;

        DB::transaction(function () use ($id) {
            // FK id_kasir memakai nullOnDelete; pastikan juga aman di semua driver.
            Pesanan::where('id_kasir', $id)->update(['id_kasir' => null]);
            DB::table('kasir')->where('id', $id)->delete();
        });

        $this->hapusIdentitasSesi($request, $id);
        AuditLog::record($request, 'delete', 'karyawan', "Menghapus karyawan {$nama}", [
            'username' => $row->username, 'table' => 'kasir',
        ], 'kasir', $id);

        return back()->with('ok', 'Karyawan dan akun login kasirnya dihapus.');
    }

    public function toggleKaryawan(Request $request, string $table, int $id)
    {
        $this->authorizeAdmin($request);
        $row = $this->karyawanRow($table, $id);

        if (blank($row->username ?? null)) {
            return back()->with('error', 'Karyawan non-kasir tidak memiliki akun login kasir.');
        }

        $aktif = ! (bool) ($row->aktif ?? true);

        $staf = $request->attributes->get('staf');
        if (! $aktif && is_array($staf) && ($staf['table'] ?? null) === 'kasir' && (int) ($staf['id'] ?? 0) === $id) {
            return back()->with('error', 'Akun sendiri tidak bisa dinonaktifkan.');
        }

        DB::table('kasir')->where('id', $id)->update(['aktif' => $aktif]);
        AuditLog::record($request, $aktif ? 'activate' : 'deactivate', 'karyawan', ($aktif ? 'Mengaktifkan ' : 'Menonaktifkan ').'karyawan '.$row->nama_kasir, [
            'table' => 'kasir', 'aktif' => $aktif,
        ], 'kasir', $id);

        return back()->with('ok', $aktif ? 'Akun login kasir diaktifkan.' : 'Akun login kasir dinonaktifkan.');
    }

    private function authorizeAdmin(Request $request): void
    {
        $staf = $request->attributes->get('staf');
        if (! is_array($staf) || ($staf['role'] ?? null) !== 'admin') {
            abort(403);
        }
    }

    private function karyawanRow(string $table, int $id): object
    {
        if ($table !== 'kasir') {
            abort(404);
        }

        $row = DB::table('kasir')->where('id', $id)->first();
        if (! $row) {
            abort(404);
        }

        return $row;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function karyawanRows(): array
    {
        $bagian = Bagian::pluck('nama', 'id');

        return DB::table('kasir')->orderBy('nama_kasir')->get()->map(fn ($r) => [
            'key' => 'kasir-'.$r->id,
            'id' => (int) $r->id,
            'table' => 'kasir',
            'kode_karyawan' => $r->kode_karyawan ?? null,
            'nama' => $r->nama_kasir,
            'kontak' => $r->kontak ?? null,
            'tanggal_masuk' => $r->tanggal_masuk ?? null,
            'alamat' => $r->alamat ?? null,
            'catatan' => $r->catatan ?? null,
            'bagian_id' => isset($r->bagian_id) && $r->bagian_id ? (int) $r->bagian_id : null,
            'bagian_nama' => isset($r->bagian_id) && $r->bagian_id ? ($bagian[$r->bagian_id] ?? null) : null,
            'username' => $r->username,
            'role' => filled($r->username ?? null) ? 'kasir' : null,
            'aktif' => (bool) ($r->aktif ?? true),
        ])->values()->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function validateKaryawan(Request $request, ?int $id = null): array
    {
        // Penjagaan eksplisit: admin tidak boleh mengirim kata sandi/role karyawan.
        if ($request->exists('password') || $request->exists('password_confirmation')) {
            throw ValidationException::withMessages([
                'password' => 'Admin tidak diizinkan mengatur atau mengubah kata sandi karyawan.',
            ]);
        }
        if ($request->exists('role')) {
            throw ValidationException::withMessages([
                'role' => 'Akun karyawan selalu dibuat dengan peran kasir.',
            ]);
        }

        $isKasir = $this->isKasirBagian($request->input('bagian_id'));

        $data = $request->validate([
            'kode_karyawan' => ['nullable', 'string', 'max:30'],
            'nama' => ['required', 'string', 'max:80'],
            'kontak' => ['nullable', 'string', 'max:50'],
            'tanggal_masuk' => ['nullable', 'date'],
            'alamat' => ['nullable', 'string', 'max:255'],
            'catatan' => ['nullable', 'string', 'max:255'],
            'bagian_id' => ['nullable', 'integer', 'exists:bagian,id'],
            'username' => $isKasir
                ? ['required', 'string', 'max:50', 'alpha_dash']
                : ['nullable', 'string', 'max:50', 'alpha_dash'],
            'aktif' => ['nullable', 'boolean'],
        ]);

        // Normalisasi: username non-kasir selalu null agar tidak tersimpan/usang.
        $data['username'] = $isKasir ? ($data['username'] ?? null) : null;

        $this->ensureUnique($data['username'], $data['kode_karyawan'] ?? null, $id);

        return $data;
    }

    private function ensureUnique(?string $username, ?string $kode, ?int $id): void
    {
        if (filled($username)) {
            foreach (['kasir', 'pengguna'] as $tbl) {
                $q = DB::table($tbl)->where('username', $username);
                if ($id && $tbl === 'kasir') {
                    $q->where('id', '!=', $id);
                }
                if ($q->exists()) {
                    throw ValidationException::withMessages(['username' => 'Username sudah dipakai.']);
                }
            }
        }

        if ($kode) {
            $q = DB::table('kasir')->where('kode_karyawan', $kode);
            if ($id) {
                $q->where('id', '!=', $id);
            }
            if ($q->exists()) {
                throw ValidationException::withMessages(['kode_karyawan' => 'Kode karyawan sudah dipakai.']);
            }
        }
    }

    private function isKasirBagian(mixed $bagianId): bool
    {
        if (blank($bagianId)) {
            return false;
        }

        $bagian = Bagian::query()->find($bagianId);

        return $bagian !== null && strcasecmp(trim((string) $bagian->nama), 'Kasir') === 0;
    }

    private function hapusIdentitasSesi(Request $request, int $id): void
    {
        $bersih = [];
        foreach ((array) $request->session()->get('sbl_staf_peran', []) as $role => $identitas) {
            if (is_array($identitas) && ($identitas['table'] ?? null) === 'kasir' && (int) ($identitas['id'] ?? 0) === $id) {
                continue;
            }
            $bersih[$role] = $identitas;
        }
        $request->session()->put('sbl_staf_peran', $bersih);

        $utama = $request->session()->get('sbl_staf');
        if (is_array($utama) && ($utama['table'] ?? null) === 'kasir' && (int) ($utama['id'] ?? 0) === $id) {
            $request->session()->forget('sbl_staf');
        }
    }
}
