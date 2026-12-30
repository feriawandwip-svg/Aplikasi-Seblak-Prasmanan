<?php

namespace App\Http\Controllers;

use App\Http\Requests\KaryawanRequest;
use App\Models\Bagian;
use App\Models\Kasir;
use App\Models\Pesanan;
use App\Support\AuditLog;
use App\Support\StaffAccess;
use App\Support\Telemetry;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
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
            'karyawan' => $this->karyawanRows($request),
            'kata_sandi_awal' => self::PASSWORD_AWAL,
            'filter' => [
                'q' => trim((string) $request->query('q', '')),
                'bagian_id' => $request->query('bagian_id', ''),
                'status' => $request->query('status', 'aktif'),
            ],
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
    public function storeKaryawan(KaryawanRequest $request)
    {
        $this->authorizeAdmin($request);
        $request->ensureUnique();
        $data = $request->validatedData();
        $isKasir = $request->isKasirBagian();

        $id = DB::transaction(function () use ($data, $isKasir) {
            $aktif = (bool) ($data['aktif'] ?? true);
            return DB::table('kasir')->insertGetId([
                'kode_karyawan' => ($data['kode_karyawan'] ?? null) ?: null,
                'nama_kasir' => $data['nama'],
                'kontak' => ($data['kontak'] ?? null) ?: null,
                'tanggal_masuk' => ($data['tanggal_masuk'] ?? null) ?: now()->toDateString(),
                'tanggal_resign' => $aktif ? null : (($data['tanggal_resign'] ?? null) ?: now()->toDateString()),
                'alamat' => ($data['alamat'] ?? null) ?: null,
                'catatan' => ($data['catatan'] ?? null) ?: null,
                'alasan_resign' => $aktif ? null : (($data['alasan_resign'] ?? null) ?: null),
                'bagian_id' => ($data['bagian_id'] ?? null) ?: null,
                'username' => $isKasir ? $data['username'] : null,
                'password' => $isKasir ? Hash::make(self::PASSWORD_AWAL) : null,
                'aktif' => $aktif,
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
            : 'Karyawan ditambahkan. Bagian ini tidak memerlukan akun kasir.';

        return back()->with('ok', $pesan);
    }

    public function updateKaryawan(KaryawanRequest $request, string $table, int $id)
    {
        $this->authorizeAdmin($request);
        $row = $this->karyawanRow($table, $id);
        $request->ensureUnique($id);
        $data = $request->validatedData();
        $isKasir = $request->isKasirBagian();
        $punyaLoginSebelumnya = filled($row->username ?? null) || filled($row->password ?? null);

        DB::transaction(function () use ($request, $data, $id, $isKasir, $row, $punyaLoginSebelumnya) {
            $aktif = (bool) ($data['aktif'] ?? true);
            $update = [
                'kode_karyawan' => ($data['kode_karyawan'] ?? null) ?: null,
                'nama_kasir' => $data['nama'],
                'kontak' => ($data['kontak'] ?? null) ?: null,
                'tanggal_masuk' => ($data['tanggal_masuk'] ?? null) ?: null,
                'tanggal_resign' => $aktif ? null : (($data['tanggal_resign'] ?? null) ?: ($row->tanggal_resign ?? now()->toDateString())),
                'alamat' => ($data['alamat'] ?? null) ?: null,
                'catatan' => ($data['catatan'] ?? null) ?: null,
                'alasan_resign' => $aktif ? null : (($data['alasan_resign'] ?? null) ?: null),
                'bagian_id' => ($data['bagian_id'] ?? null) ?: null,
                'aktif' => $aktif,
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

            // Pencabutan akun login dan penghapusan identitas sesi terjadi pada
            // transaksi yang sama: tidak ada jendela sesi yang masih berlaku.
            if ((! $isKasir && $punyaLoginSebelumnya) || ! $aktif) {
                $this->hapusIdentitasSesi($request, $id);
            }
        });

        AuditLog::record($request, 'update', 'karyawan', "Memperbarui karyawan {$data['nama']}", [
            'username' => $isKasir ? $data['username'] : null,
            'table' => 'kasir',
            'aktif' => (bool) ($data['aktif'] ?? true),
            'bagian_kasir' => $isKasir,
            'login_dicabut' => ! $isKasir && $punyaLoginSebelumnya,
        ], 'kasir', $id);

        $pesan = 'Data karyawan diperbarui.';
        if (! $isKasir && $punyaLoginSebelumnya) {
            $pesan = 'Data karyawan diperbarui. Akun kasir dicabut karena bagian bukan Kasir.';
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

        DB::transaction(function () use ($request, $id) {
            // FK id_kasir memakai nullOnDelete; pastikan juga aman di semua driver.
            Pesanan::where('id_kasir', $id)->update(['id_kasir' => null]);
            DB::table('kasir')->where('id', $id)->delete();
            // Sesi pada perangkat admin yang sedang menghapus ikut dicabut
            // dalam transaksi yang sama dengan penghapusan akun.
            $this->hapusIdentitasSesi($request, $id);
        });

        Telemetry::record('karyawan.revoked', ['reason' => 'delete', 'target_id' => $id]);
        AuditLog::record($request, 'delete', 'karyawan', "Menghapus karyawan {$nama}", [
            'username' => $row->username, 'table' => 'kasir',
        ], 'kasir', $id);

        return back()->with('ok', 'Karyawan dan akun kasirnya dihapus.');
    }

    public function toggleKaryawan(Request $request, string $table, int $id)
    {
        $this->authorizeAdmin($request);
        $row = $this->karyawanRow($table, $id);

        $aktif = ! (bool) ($row->aktif ?? true);

        $staf = $request->attributes->get('staf');
        if (! $aktif && is_array($staf) && ($staf['table'] ?? null) === 'kasir' && (int) ($staf['id'] ?? 0) === $id) {
            return back()->with('error', 'Akun sendiri tidak bisa dinonaktifkan.');
        }

        $dataResign = ['tanggal_resign' => null, 'alasan_resign' => null];
        if (! $aktif) {
            $dataResign = $request->validate([
                'tanggal_resign' => ['required', 'date'],
                'alasan_resign' => ['nullable', 'string', 'max:1000'],
            ], [
                'tanggal_resign.required' => 'Tanggal resign wajib diisi saat menonaktifkan karyawan.',
                'tanggal_resign.date' => 'Tanggal resign tidak valid.',
                'alasan_resign.max' => 'Catatan alasan resign maksimal 1000 karakter.',
            ]);
        }

        DB::transaction(function () use ($request, $id, $aktif, $dataResign) {
            DB::table('kasir')->where('id', $id)->update([
                'aktif' => $aktif,
                'tanggal_resign' => $aktif ? null : ($dataResign['tanggal_resign'] ?? now()->toDateString()),
                'alasan_resign' => $aktif ? null : (($dataResign['alasan_resign'] ?? null) ?: null),
            ]);
            if (! $aktif) {
                $this->hapusIdentitasSesi($request, $id);
            }
        });
        AuditLog::record($request, $aktif ? 'activate' : 'deactivate', 'karyawan', ($aktif ? 'Mengaktifkan ' : 'Menonaktifkan/resign ').'karyawan '.$row->nama_kasir, [
            'table' => 'kasir',
            'aktif' => $aktif,
            'tanggal_resign' => $aktif ? null : ($dataResign['tanggal_resign'] ?? null),
            'alasan_resign' => $aktif ? null : ($dataResign['alasan_resign'] ?? null),
        ], 'kasir', $id);

        return back()->with('ok', $aktif ? 'Karyawan diaktifkan kembali.' : 'Karyawan dinonaktifkan/resign. Akses login kasir (jika ada) dicabut.');
    }

    private function authorizeAdmin(Request $request): void
    {
        StaffAccess::authorize($request, ['admin'], 'karyawan');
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
    private function karyawanRows(?Request $request = null): array
    {
        $bagian = Bagian::pluck('nama', 'id');
        $q = DB::table('kasir');

        if ($request) {
            $status = $request->query('status', 'aktif');
            if ($status === 'aktif') $q->where('aktif', true);
            elseif ($status === 'nonaktif') $q->where('aktif', false);

            $bagianId = $request->query('bagian_id');
            if (filled($bagianId) && $bagianId !== 'semua') $q->where('bagian_id', (int) $bagianId);

            $cari = trim((string) $request->query('q', ''));
            if ($cari !== '') {
                $q->where(function ($w) use ($cari) {
                    $w->where('nama_kasir', 'like', "%{$cari}%")
                        ->orWhere('kode_karyawan', 'like', "%{$cari}%")
                        ->orWhere('username', 'like', "%{$cari}%");
                });
            }
        }

        return $q->orderByDesc('aktif')->orderBy('nama_kasir')->get()->map(fn ($r) => [
            'key' => 'kasir-'.$r->id,
            'id' => (int) $r->id,
            'table' => 'kasir',
            'kode_karyawan' => $r->kode_karyawan ?? null,
            'nama' => $r->nama_kasir,
            'kontak' => $r->kontak ?? null,
            'tanggal_masuk' => $r->tanggal_masuk ?? null,
            'tanggal_resign' => $r->tanggal_resign ?? null,
            'alamat' => $r->alamat ?? null,
            'catatan' => $r->catatan ?? null,
            'alasan_resign' => $r->alasan_resign ?? null,
            'bagian_id' => isset($r->bagian_id) && $r->bagian_id ? (int) $r->bagian_id : null,
            'bagian_nama' => isset($r->bagian_id) && $r->bagian_id ? ($bagian[$r->bagian_id] ?? null) : null,
            'bagian' => isset($r->bagian_id) && $r->bagian_id ? ($bagian[$r->bagian_id] ?? null) : null,
            'username' => $r->username,
            'role' => filled($r->username ?? null) ? 'kasir' : null,
            'aktif' => (bool) ($r->aktif ?? true),
        ])->values()->all();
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
