<?php

namespace App\Http\Controllers;

use App\Models\Bagian;
use App\Models\Kasir;
use App\Models\Pengguna;
use App\Support\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class OwnerKaryawanController extends Controller
{
    public function index(Request $request)
    {
        $this->authorizeOwner($request);

        $bagian = Bagian::orderBy('nama')->get()->map(fn ($b) => [
            'id' => $b->id,
            'nama' => $b->nama,
            'aktif' => (bool) $b->aktif,
            'jumlah_karyawan' => Kasir::where('bagian_id', $b->id)->count() + Pengguna::where('bagian_id', $b->id)->count(),
        ])->values();

        $karyawan = $this->karyawanRows();

        return Inertia::render('Staff/Owner/Karyawan', [
            'staf' => $request->attributes->get('staf'),
            'bagian' => $bagian,
            'karyawan' => $karyawan,
        ]);
    }

    public function storeBagian(Request $request)
    {
        $this->authorizeOwner($request);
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
        $this->authorizeOwner($request);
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
        $this->authorizeOwner($request);
        $bagian = Bagian::findOrFail($id);

        $dipakai = Kasir::where('bagian_id', $bagian->id)->exists() || Pengguna::where('bagian_id', $bagian->id)->exists();
        if ($dipakai) {
            return back()->with('error', 'Bagian masih dipakai karyawan. Nonaktifkan atau pindahkan karyawan terlebih dahulu.');
        }

        $nama = $bagian->nama;
        $bagianId = $bagian->id;
        $bagian->delete();
        AuditLog::record($request, 'delete', 'bagian', "Menghapus bagian {$nama}", ['nama' => $nama], 'bagian', $bagianId);

        return back()->with('ok', 'Bagian dihapus.');
    }

    public function storeKaryawan(Request $request)
    {
        $this->authorizeOwner($request);
        $data = $this->validateKaryawan($request);

        $table = $this->tableForRole($data['role']);
        $payload = $this->karyawanPayload($data, $table, true);

        $id = DB::table($table)->insertGetId($payload);
        AuditLog::record($request, 'create', 'karyawan', "Menambah karyawan {$payload[$this->nameColumn($table)]}", [
            'role' => $data['role'], 'username' => $data['username'], 'table' => $table,
        ], $table, (int) $id);

        return back()->with('ok', 'Karyawan ditambahkan.');
    }

    public function updateKaryawan(Request $request, string $table, int $id)
    {
        $this->authorizeOwner($request);
        $row = $this->findKaryawanOrFail($table, $id);
        $data = $this->validateKaryawan($request, $table, $id);

        $targetTable = $this->tableForRole($data['role']);
        $payload = $this->karyawanPayload($data, $targetTable, false);

        // Jika role berpindah antar tabel (kasir <-> pengguna), pindahkan record.
        if ($targetTable !== $table) {
            DB::transaction(function () use ($table, $id, $targetTable, $payload, $row) {
                // pertahankan password lama jika tidak diisi
                if (empty($payload['password'])) {
                    $payload['password'] = $row->password;
                }
                $newId = DB::table($targetTable)->insertGetId($payload);
                DB::table($table)->where('id', $id)->delete();
                // update reference id_kasir jika pindah dari kasir; tidak dipaksa untuk histori snapshot
                if ($table === 'kasir') {
                    // biarkan id_kasir lama apa adanya; snapshot/nama persetujuan sudah tersimpan di pesanan.
                }
            });
        } else {
            if (empty($payload['password'])) {
                unset($payload['password']);
            }
            DB::table($table)->where('id', $id)->update($payload);
        }

        AuditLog::record($request, 'update', 'karyawan', "Memperbarui karyawan {$data['nama']}", [
            'role' => $data['role'], 'username' => $data['username'], 'table' => $targetTable, 'aktif' => (bool) ($data['aktif'] ?? false),
        ], $targetTable, $id);

        return back()->with('ok', 'Data karyawan diperbarui.');
    }

    public function resetPassword(Request $request, string $table, int $id)
    {
        $this->authorizeOwner($request);
        $this->findKaryawanOrFail($table, $id);
        $data = $request->validate([
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ]);

        DB::table($table)->where('id', $id)->update(['password' => Hash::make($data['password'])]);
        AuditLog::record($request, 'reset_password', 'karyawan', 'Reset password karyawan', ['table' => $table], $table, $id);

        return back()->with('ok', 'Password karyawan direset.');
    }

    public function toggleKaryawan(Request $request, string $table, int $id)
    {
        $this->authorizeOwner($request);
        $row = $this->findKaryawanOrFail($table, $id);
        $aktif = ! (bool) ($row->aktif ?? true);

        // Jangan nonaktifkan diri sendiri.
        $staf = $request->attributes->get('staf');
        if (is_array($staf) && ($staf['table'] ?? null) === $table && (int) ($staf['id'] ?? 0) === $id && ! $aktif) {
            return back()->with('error', 'Akun sendiri tidak bisa dinonaktifkan.');
        }

        DB::table($table)->where('id', $id)->update(['aktif' => $aktif]);
        AuditLog::record($request, $aktif ? 'activate' : 'deactivate', 'karyawan', ($aktif ? 'Mengaktifkan ' : 'Menonaktifkan ').'karyawan '.($row->{$this->nameColumn($table)} ?? ''), [
            'table' => $table, 'aktif' => $aktif,
        ], $table, $id);

        return back()->with('ok', $aktif ? 'Karyawan diaktifkan.' : 'Karyawan dinonaktifkan.');
    }

    private function authorizeOwner(Request $request): void
    {
        $staf = $request->attributes->get('staf');
        if (! is_array($staf) || ($staf['role'] ?? null) !== 'pemilik') {
            abort(403);
        }
    }

    private function tableForRole(string $role): string
    {
        return $role === 'kasir' ? 'kasir' : 'pengguna';
    }

    private function nameColumn(string $table): string
    {
        return $table === 'kasir' ? 'nama_kasir' : 'nama';
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function karyawanRows(): array
    {
        $bagian = Bagian::pluck('nama', 'id');

        $kasir = DB::table('kasir')->orderBy('nama_kasir')->get()->map(fn ($r) => [
            'key' => 'kasir-'.$r->id,
            'id' => (int) $r->id,
            'table' => 'kasir',
            'kode_karyawan' => $r->kode_karyawan ?? null,
            'nama' => $r->nama_kasir,
            'kontak' => $r->kontak ?? null,
            'bagian_id' => isset($r->bagian_id) ? ($r->bagian_id ? (int) $r->bagian_id : null) : null,
            'bagian_nama' => isset($r->bagian_id) && $r->bagian_id ? ($bagian[$r->bagian_id] ?? null) : null,
            'username' => $r->username,
            'role' => 'kasir',
            'aktif' => (bool) ($r->aktif ?? true),
        ]);

        $pengguna = DB::table('pengguna')->orderBy('nama')->get()->map(fn ($r) => [
            'key' => 'pengguna-'.$r->id,
            'id' => (int) $r->id,
            'table' => 'pengguna',
            'kode_karyawan' => $r->kode_karyawan ?? null,
            'nama' => $r->nama,
            'kontak' => $r->kontak ?? null,
            'bagian_id' => isset($r->bagian_id) ? ($r->bagian_id ? (int) $r->bagian_id : null) : null,
            'bagian_nama' => isset($r->bagian_id) && $r->bagian_id ? ($bagian[$r->bagian_id] ?? null) : null,
            'username' => $r->username,
            'role' => $r->role,
            'aktif' => (bool) ($r->aktif ?? true),
        ]);

        return $kasir->concat($pengguna)->sortBy([['nama', 'asc'], ['role', 'asc']])->values()->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function validateKaryawan(Request $request, ?string $table = null, ?int $id = null): array
    {
        $data = $request->validate([
            'kode_karyawan' => ['nullable', 'string', 'max:30'],
            'nama' => ['required', 'string', 'max:80'],
            'kontak' => ['nullable', 'string', 'max:50'],
            'bagian_id' => ['nullable', 'integer', 'exists:bagian,id'],
            'role' => ['required', 'string', Rule::in(['kasir', 'admin', 'pemilik'])],
            'username' => ['required', 'string', 'max:50', 'alpha_dash'],
            'password' => [$table && $id ? 'nullable' : 'required', 'string', 'min:6', 'confirmed'],
            'aktif' => ['nullable', 'boolean'],
        ]);

        $this->ensureUnique($data['username'], $data['kode_karyawan'] ?? null, $table, $id);

        return $data;
    }

    private function ensureUnique(string $username, ?string $kode, ?string $table, ?int $id): void
    {
        foreach (['kasir', 'pengguna'] as $tbl) {
            $q = DB::table($tbl)->where('username', $username);
            if ($table === $tbl && $id) {
                $q->where('id', '!=', $id);
            }
            if ($q->exists()) {
                abort(back()->withErrors(['username' => 'Username sudah dipakai.'])->getTargetUrl() ? 302 : 422);
            }
        }
        // Simpler explicit check with validator-like response
        foreach (['kasir', 'pengguna'] as $tbl) {
            $q = DB::table($tbl)->where('username', $username);
            if ($table === $tbl && $id) {
                $q->where('id', '!=', $id);
            }
            if ($q->exists()) {
                throw ValidationException::withMessages(['username' => 'Username sudah dipakai.']);
            }
            if ($kode) {
                $q2 = DB::table($tbl)->where('kode_karyawan', $kode);
                if ($table === $tbl && $id) {
                    $q2->where('id', '!=', $id);
                }
                if ($q2->exists()) {
                    throw ValidationException::withMessages(['kode_karyawan' => 'Kode karyawan sudah dipakai.']);
                }
            }
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function karyawanPayload(array $data, string $table, bool $isCreate): array
    {
        $nameCol = $this->nameColumn($table);
        $payload = [
            'kode_karyawan' => $data['kode_karyawan'] ?: null,
            $nameCol => $data['nama'],
            'kontak' => $data['kontak'] ?: null,
            'bagian_id' => $data['bagian_id'] ?: null,
            'username' => $data['username'],
            'aktif' => (bool) ($data['aktif'] ?? true),
        ];

        if (! empty($data['password'])) {
            $payload['password'] = Hash::make($data['password']);
        } elseif ($isCreate) {
            $payload['password'] = Hash::make('password123');
        }

        if ($table === 'pengguna') {
            $payload['role'] = $data['role'] === 'kasir' ? 'admin' : $data['role'];
            // kasir role should not be stored in pengguna; but guard
            if ($data['role'] === 'kasir') {
                $payload['role'] = 'admin';
            } else {
                $payload['role'] = $data['role'];
            }
        }

        return $payload;
    }

    private function findKaryawanOrFail(string $table, int $id): object
    {
        if (! in_array($table, ['kasir', 'pengguna'], true)) {
            abort(404);
        }
        $row = DB::table($table)->where('id', $id)->first();
        if (! $row) {
            abort(404);
        }

        return $row;
    }
}
