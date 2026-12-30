<?php

namespace Tests\Feature;

use App\Models\Pelanggan;
use App\Models\Pesanan;
use App\Models\QrisKasir;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class QrisKasirTest extends TestCase
{
    use RefreshDatabase;

    /** PNG 1x1 valid agar validasi image tidak memerlukan ekstensi GD. */
    private const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    /** @var array<int, string> */
    private array $fileDibuat = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    protected function tearDown(): void
    {
        foreach ($this->fileDibuat as $path) {
            $file = public_path(ltrim($path, '/'));
            if (is_file($file)) {
                @unlink($file);
            }
        }

        parent::tearDown();
    }

    public function test_halaman_qris_khusus_admin_dan_menampilkan_daftar(): void
    {
        $this->get(route('owner.qris.index'))->assertRedirect(route('staff.login'));

        $this->withSession($this->sesi('kasir', 1))
            ->get(route('owner.qris.index'))
            ->assertRedirect(route('kasir.index'));

        $this->withSession($this->sesi('kasir', 1))
            ->postJson(route('owner.qris.store'), ['merchant_label' => 'QRIS Kasir'])
            ->assertStatus(403);

        QrisKasir::create([
            'merchant_label' => 'Warung Uji',
            'foto' => '/uploads/qris/tidak-dipakai.png',
            'catatan' => 'Catatan uji',
            'aktif' => true,
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);

        $this->withSession($this->sesi('admin', 1))
            ->get(route('owner.qris.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('Staff/Owner/Qris');
                $props = $page->toArray()['props'];
                $this->assertCount(1, $props['qris']);
                $this->assertSame('Warung Uji', $props['qris'][0]['merchant_label']);
                $this->assertTrue($props['qris'][0]['aktif']);
            });
    }

    public function test_admin_dapat_menambah_qris_dan_validasi_gambar_serta_field(): void
    {
        $this->withSession($this->sesi('admin', 1))
            ->postJson(route('owner.qris.store'), [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['merchant_label', 'foto']);

        $this->withSession($this->sesi('admin', 1))
            ->postJson(route('owner.qris.store'), [
                'merchant_label' => 'QRIS Salah Format',
                'foto' => UploadedFile::fake()->createWithContent('qris.txt', 'bukan gambar'),
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('foto');

        $this->assertDatabaseCount('qris_kasir', 0);

        $this->withSession($this->sesi('admin', 1))
            ->post(route('owner.qris.store'), [
                'merchant_label' => 'Seblak Prasmanan',
                'catatan' => 'Gunakan QRIS atas nama usaha.',
                'aktif' => 1,
                'foto' => $this->gambar('qris-pertama.png'),
            ])
            ->assertSessionHas('ok');

        $qris = QrisKasir::firstOrFail();
        $this->fileDibuat[] = $qris->foto;

        $this->assertSame('Seblak Prasmanan', $qris->merchant_label);
        $this->assertSame('Gunakan QRIS atas nama usaha.', $qris->catatan);
        $this->assertTrue($qris->aktif);
        $this->assertStringStartsWith('/uploads/qris/', $qris->foto);
        $this->assertFileExists(public_path(ltrim($qris->foto, '/')));
        $this->assertDatabaseHas('riwayat_sistem', [
            'aksi' => 'create',
            'modul' => 'qris_kasir',
            'ref_type' => 'qris_kasir',
            'ref_id' => $qris->id,
        ]);

        $this->withSession($this->sesi('admin', 1))
            ->post(route('owner.qris.store'), [
                'merchant_label' => 'QRIS Kedua',
                'aktif' => 1,
                'foto' => $this->gambar('qris-kedua.png'),
            ])
            ->assertSessionHas('ok');

        $kedua = QrisKasir::where('merchant_label', 'QRIS Kedua')->firstOrFail();
        $this->fileDibuat[] = $kedua->foto;

        // Hanya satu QRIS yang boleh aktif.
        $this->assertTrue($kedua->fresh()->aktif);
        $this->assertFalse($qris->fresh()->aktif);
        $this->assertSame(1, QrisKasir::where('aktif', true)->count());
    }

    public function test_admin_dapat_mengubah_mengganti_gambar_toggle_dan_menghapus_qris(): void
    {
        $qris = QrisKasir::create([
            'merchant_label' => 'QRIS Lama',
            'foto' => '/uploads/qris/foto-lama.jpeg',
            'catatan' => 'Catatan lama',
            'aktif' => true,
            'dibuat_pada' => now()->subDay(),
            'diperbarui_pada' => now()->subDay(),
        ]);

        $fotoLama = $this->buatFileFisik($qris->foto);
        $this->fileDibuat[] = $qris->foto;

        // Ubah tanpa mengganti gambar: path foto lama dipertahankan.
        $this->withSession($this->sesi('admin', 1))
            ->put(route('owner.qris.update', $qris->id), [
                'merchant_label' => 'QRIS Diperbarui',
                'catatan' => 'Catatan baru',
                'aktif' => 1,
            ])
            ->assertSessionHas('ok');

        $qris->refresh();
        $this->assertSame('QRIS Diperbarui', $qris->merchant_label);
        $this->assertSame('Catatan baru', $qris->catatan);
        $this->assertSame('/uploads/qris/foto-lama.jpeg', $qris->foto);
        $this->assertFileExists($fotoLama);

        // Ganti gambar: file lama dihapus dan file baru tersimpan.
        $this->withSession($this->sesi('admin', 1))
            ->put(route('owner.qris.update', $qris->id), [
                'merchant_label' => 'QRIS Diperbarui',
                'aktif' => 1,
                'foto' => $this->gambar('qris-baru.png'),
            ])
            ->assertSessionHas('ok');

        $qris->refresh();
        $this->fileDibuat[] = $qris->foto;
        $this->assertNotSame('/uploads/qris/foto-lama.jpeg', $qris->foto);
        $this->assertFileDoesNotExist($fotoLama);
        $this->assertFileExists(public_path(ltrim($qris->foto, '/')));

        // Nonaktifkan lalu aktifkan kembali.
        $this->withSession($this->sesi('admin', 1))
            ->post(route('owner.qris.toggle', $qris->id))
            ->assertSessionHas('ok');
        $this->assertFalse($qris->fresh()->aktif);

        $this->withSession($this->sesi('admin', 1))
            ->post(route('owner.qris.toggle', $qris->id))
            ->assertSessionHas('ok');
        $this->assertTrue($qris->fresh()->aktif);

        // Pesanan historis dengan metode_bayar qris tetap utuh setelah QRIS dihapus.
        $pelanggan = Pelanggan::create(['nama_pelanggan' => 'Pelanggan QRIS Lama', 'id_meja' => null]);
        $pesanan = Pesanan::create([
            'kode' => 'SBL-QRIS-LAMA',
            'id_pelanggan' => $pelanggan->id,
            'nama_pelanggan' => $pelanggan->nama_pelanggan,
            'tipe' => 'dine-in',
            'no_meja' => 1,
            'metode_bayar' => 'qris',
            'level' => 0,
            'harga_subtotal' => 15000,
            'harga_kuah' => 0,
            'surcharge_level' => 0,
            'tot_harga' => 15000,
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disajikan',
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ]);

        $fotoSebelumHapus = public_path(ltrim($qris->foto, '/'));
        $this->withSession($this->sesi('admin', 1))
            ->delete(route('owner.qris.destroy', $qris->id))
            ->assertSessionHas('ok');

        $this->assertDatabaseMissing('qris_kasir', ['id' => $qris->id]);
        $this->assertFileDoesNotExist($fotoSebelumHapus);
        $this->assertDatabaseHas('pesanan', [
            'id' => $pesanan->id,
            'metode_bayar' => 'qris',
            'status_pembayaran' => 'lunas',
        ]);
        $this->assertSame('qris', DB::table('pesanan')->where('id', $pesanan->id)->value('metode_bayar'));
    }

    /**
     * @return array{sbl_staf: array{id: int, role: string, nama: string, table: string}}
     */
    private function sesi(string $role, int $id): array
    {
        return [
            'sbl_staf' => [
                'id' => $id,
                'role' => $role,
                'nama' => $role === 'admin' ? 'Admin Utama' : 'Kasir Utama',
                'table' => $role === 'admin' ? 'pengguna' : 'kasir',
            ],
        ];
    }

    private function gambar(string $nama): UploadedFile
    {
        return UploadedFile::fake()->createWithContent(
            $nama,
            base64_decode(self::PNG_BASE64),
        );
    }

    private function buatFileFisik(string $path): string
    {
        $file = public_path(ltrim($path, '/'));
        $dir = dirname($file);
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        file_put_contents($file, base64_decode(self::PNG_BASE64));

        return $file;
    }
}
