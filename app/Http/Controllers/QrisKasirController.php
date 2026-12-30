<?php

namespace App\Http\Controllers;

use App\Models\QrisKasir;
use App\Support\AuditLog;
use App\Support\StaffAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class QrisKasirController extends Controller
{
    /**
     * Halaman kelola QRIS khusus admin. Daftar tidak pernah memuat data
     * sensitif; hanya label merchant, gambar, catatan, dan status aktif.
     */
    public function index(Request $request)
    {
        $this->guard($request);

        $qris = QrisKasir::query()
            ->orderByDesc('aktif')
            ->orderByDesc('diperbarui_pada')
            ->orderByDesc('id')
            ->get()
            ->map(fn (QrisKasir $q) => $this->baris($q))
            ->values();

        return Inertia::render('Staff/Owner/Qris', [
            'staf' => $request->attributes->get('staf'),
            'qris' => $qris,
        ]);
    }

    public function store(Request $request)
    {
        $this->guard($request);

        $data = $request->validate($this->aturan(true, $request), $this->pesanValidasi(), $this->namaAtribut());
        $foto = $this->simpanFoto($request, null);

        try {
            $qris = DB::transaction(function () use ($data, $foto, $request) {
                $aktif = $request->boolean('aktif');
                if ($aktif) {
                    QrisKasir::query()->update(['aktif' => false, 'diperbarui_pada' => now()]);
                }

                return QrisKasir::create([
                    'merchant_label' => $data['merchant_label'],
                    'foto' => $foto,
                    'catatan' => ($data['catatan'] ?? null) ?: null,
                    'aktif' => $aktif,
                    'dibuat_pada' => now(),
                    'diperbarui_pada' => now(),
                ]);
            });
        } catch (\Throwable $e) {
            $this->hapusFoto($foto);

            throw $e;
        }

        AuditLog::record($request, 'create', 'qris_kasir', "Menambahkan QRIS {$qris->merchant_label}", [
            'merchant_label' => $qris->merchant_label,
            'aktif' => (bool) $qris->aktif,
        ], 'qris_kasir', $qris->id);

        return back()->with('ok', $qris->aktif
            ? 'QRIS aktif berhasil ditambahkan.'
            : 'QRIS berhasil ditambahkan dengan status nonaktif.');
    }

    public function update(Request $request, $id)
    {
        $this->guard($request);

        $qris = QrisKasir::findOrFail($id);
        $data = $request->validate($this->aturan(false, $request), $this->pesanValidasi(), $this->namaAtribut());
        $fotoLama = $qris->foto;
        $fotoBaru = $this->simpanFoto($request, $fotoLama);

        try {
            DB::transaction(function () use ($qris, $data, $fotoBaru, $request) {
                $aktif = $request->has('aktif')
                    ? $request->boolean('aktif')
                    : (bool) $qris->aktif;
                if ($aktif) {
                    QrisKasir::query()
                        ->where('id', '!=', $qris->id)
                        ->update(['aktif' => false, 'diperbarui_pada' => now()]);
                }

                $qris->update([
                    'merchant_label' => $data['merchant_label'],
                    'foto' => $fotoBaru,
                    'catatan' => ($data['catatan'] ?? null) ?: null,
                    'aktif' => $aktif,
                    'diperbarui_pada' => now(),
                ]);
            });
        } catch (\Throwable $e) {
            if ($fotoBaru !== $fotoLama) {
                $this->hapusFoto($fotoBaru);
            }

            throw $e;
        }

        if ($fotoBaru !== $fotoLama) {
            $this->hapusFoto($fotoLama);
        }

        AuditLog::record($request, 'update', 'qris_kasir', "Memperbarui QRIS {$qris->merchant_label}", [
            'merchant_label' => $qris->merchant_label,
            'aktif' => (bool) $qris->aktif,
            'foto_diganti' => $fotoBaru !== $fotoLama,
        ], 'qris_kasir', $qris->id);

        return back()->with('ok', 'QRIS berhasil diperbarui.');
    }

    public function toggle(Request $request, $id)
    {
        $this->guard($request);

        $qris = DB::transaction(function () use ($id) {
            /** @var QrisKasir $qris */
            $qris = QrisKasir::lockForUpdate()->findOrFail($id);
            $aktifBaru = ! $qris->aktif;

            if ($aktifBaru) {
                QrisKasir::query()
                    ->where('id', '!=', $qris->id)
                    ->update(['aktif' => false, 'diperbarui_pada' => now()]);
            }

            $qris->update(['aktif' => $aktifBaru, 'diperbarui_pada' => now()]);

            return $qris;
        });

        AuditLog::record($request, 'update', 'qris_kasir', ($qris->aktif ? 'Mengaktifkan' : 'Menonaktifkan')." QRIS {$qris->merchant_label}", [
            'merchant_label' => $qris->merchant_label,
            'aktif' => (bool) $qris->aktif,
        ], 'qris_kasir', $qris->id);

        return back()->with('ok', $qris->aktif
            ? 'QRIS berhasil diaktifkan dan akan tampil di halaman pelanggan.'
            : 'QRIS berhasil dinonaktifkan.');
    }

    public function destroy(Request $request, $id)
    {
        $this->guard($request);

        $qris = QrisKasir::findOrFail($id);
        $label = $qris->merchant_label;
        $foto = $qris->foto;
        $qrisId = $qris->id;
        $qris->delete();
        $this->hapusFoto($foto);

        AuditLog::record($request, 'delete', 'qris_kasir', "Menghapus QRIS {$label}", [
            'merchant_label' => $label,
        ], 'qris_kasir', $qrisId);

        // Riwayat pesanan tetap menyimpan metode_bayar masing-masing.
        return back()->with('ok', 'QRIS berhasil dihapus. Metode pembayaran pada transaksi lama tetap tersimpan.');
    }

    private function guard(Request $request): void
    {
        StaffAccess::authorize($request, ['admin'], 'qris.kelola');
    }

    /**
     * @return array<string, mixed>
     */
    private function aturan(bool $wajibFoto, Request $request): array
    {
        return [
            'merchant_label' => ['required', 'string', 'max:100'],
            'catatan' => ['nullable', 'string', 'max:500'],
            'aktif' => ['nullable', 'boolean'],
            'foto' => [
                $wajibFoto && ! $request->hasFile('foto') ? 'required' : 'nullable',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:2048',
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    private function pesanValidasi(): array
    {
        return [
            'merchant_label.required' => 'Nama merchant QRIS wajib diisi.',
            'merchant_label.max' => 'Nama merchant QRIS maksimal 100 karakter.',
            'catatan.max' => 'Catatan maksimal 500 karakter.',
            'foto.required' => 'Gambar QRIS wajib diunggah.',
            'foto.file' => 'Gambar QRIS tidak valid.',
            'foto.image' => 'Berkas QRIS harus berupa gambar.',
            'foto.mimes' => 'Format gambar QRIS harus JPG, PNG, atau WEBP.',
            'foto.max' => 'Ukuran gambar QRIS maksimal 2 MB (2048 KB).',
            'foto.uploaded' => 'Gambar QRIS gagal diunggah. Pastikan ukuran maksimal 2 MB.',
        ];
    }

    /**
     * @return array<string, string>
     */
    private function namaAtribut(): array
    {
        return [
            'merchant_label' => 'nama merchant QRIS',
            'catatan' => 'catatan',
            'aktif' => 'status aktif',
            'foto' => 'gambar QRIS',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function baris(QrisKasir $q): array
    {
        return [
            'id' => $q->id,
            'merchant_label' => $q->merchant_label,
            'foto' => $q->foto,
            'catatan' => $q->catatan,
            'aktif' => (bool) $q->aktif,
            'dibuat_pada' => optional($q->dibuat_pada)->toDateTimeString(),
            'diperbarui_pada' => optional($q->diperbarui_pada)->toDateTimeString(),
        ];
    }

    /**
     * Simpan gambar QRIS ke public/uploads/qris dan kembalikan path publiknya.
     */
    private function simpanFoto(Request $request, ?string $lama): ?string
    {
        if (! $request->hasFile('foto')) {
            return $lama;
        }

        $file = $request->file('foto');
        $dir = public_path('uploads/qris');
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        $ext = strtolower($file->extension() ?: ($file->getClientOriginalExtension() ?: 'png'));
        if (! in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
            $ext = 'png';
        }
        $nama = uniqid('qris-', true).'.'.$ext;
        $file->move($dir, $nama);

        return '/uploads/qris/'.$nama;
    }

    private function hapusFoto(?string $path): void
    {
        if (! $path || ! str_starts_with($path, '/uploads/qris/')) {
            return;
        }

        $file = public_path(ltrim($path, '/'));
        if (is_file($file)) {
            @unlink($file);
        }
    }
}
