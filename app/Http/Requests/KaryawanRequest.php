<?php

namespace App\Http\Requests;

use App\Models\Bagian;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class KaryawanRequest extends FormRequest
{
    public function authorize(): bool
    {
        $staf = $this->attributes->get('staf');

        return is_array($staf) && ($staf['role'] ?? null) === 'admin';
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $isKasir = $this->isKasirBagian();

        return [
            'kode_karyawan' => ['nullable', 'string', 'max:30'],
            'nama' => ['required', 'string', 'max:80'],
            'kontak' => ['nullable', 'string', 'max:50'],
            'tanggal_masuk' => ['nullable', 'date'],
            'tanggal_resign' => ['nullable', 'date'],
            'alamat' => ['nullable', 'string', 'max:255'],
            'catatan' => ['nullable', 'string', 'max:255'],
            'alasan_resign' => ['nullable', 'string', 'max:1000'],
            'bagian_id' => ['nullable', 'integer', 'exists:bagian,id'],
            'username' => $isKasir
                ? ['required', 'string', 'max:50', 'alpha_dash']
                : ['nullable', 'string', 'max:50', 'alpha_dash'],
            'aktif' => ['nullable', 'boolean'],
        ];
    }

    protected function prepareForValidation(): void
    {
        // Penjagaan eksplisit: admin tidak boleh mengirim kata sandi/role karyawan.
        if ($this->exists('password') || $this->exists('password_confirmation')) {
            throw ValidationException::withMessages([
                'password' => 'Admin tidak diizinkan mengatur atau mengubah kata sandi karyawan.',
            ]);
        }
        if ($this->exists('role')) {
            throw ValidationException::withMessages([
                'role' => 'Akun karyawan selalu dibuat dengan peran kasir.',
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function validatedData(): array
    {
        $data = $this->validated();
        // Normalisasi: username non-kasir selalu null agar tidak tersimpan/usang.
        $data['username'] = $this->isKasirBagian() ? ($data['username'] ?? null) : null;

        return $data;
    }

    public function isKasirBagian(): bool
    {
        $bagianId = $this->input('bagian_id');
        if (blank($bagianId)) {
            return false;
        }

        $bagian = Bagian::query()->find($bagianId);

        return $bagian !== null && strcasecmp(trim((string) $bagian->nama), 'Kasir') === 0;
    }

    public function ensureUnique(?int $id = null): void
    {
        $data = $this->validatedData();
        $username = $data['username'] ?? null;
        $kode = $data['kode_karyawan'] ?? null;

        if (filled($username)) {
            foreach (['kasir', 'pengguna'] as $tbl) {
                $q = DB::table($tbl)->where('username', $username);
                if ($id && $tbl === 'kasir') {
                    $q->where('id', '!=', $id);
                }
                if ($q->exists()) {
                    throw ValidationException::withMessages(['username' => 'Nama pengguna sudah dipakai.']);
                }
            }
        }

        if (filled($kode)) {
            $q = DB::table('kasir')->where('kode_karyawan', $kode);
            if ($id) {
                $q->where('id', '!=', $id);
            }
            if ($q->exists()) {
                throw ValidationException::withMessages(['kode_karyawan' => 'Kode karyawan sudah dipakai.']);
            }
        }
    }
}
