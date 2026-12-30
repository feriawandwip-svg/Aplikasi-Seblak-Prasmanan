<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Sinkronisasi skema idempoten untuk database yang sudah berisi data.
     * Tidak ada tabel/kolom lama yang dihapus; hanya memastikan tabel/kolom
     * yang dipakai model, controller, dan halaman tersedia dengan tipe yang
     * sesuai. Seluruh langkah memakai pengecekan Schema::hasTable/hasColumn.
     */
    public function up(): void
    {
        $this->pastikanQrisKasir();
        $this->pastikanKasir();
        $this->pastikanKategori();
        $this->pastikanPesanan();
        $this->pastikanPesananDetail();
    }

    private function pastikanQrisKasir(): void
    {
        if (! Schema::hasTable('qris_kasir')) {
            Schema::create('qris_kasir', function (Blueprint $table) {
                $table->increments('id');
                $table->string('merchant_label', 100);
                $table->string('foto', 255)->nullable();
                $table->text('catatan')->nullable();
                $table->boolean('aktif')->default(false);
                $table->dateTime('dibuat_pada')->useCurrent();
                $table->dateTime('diperbarui_pada')->nullable();
                $table->timestamps();
            });
        } else {
            $kolom = collect(Schema::getColumns('qris_kasir'))->keyBy('name');
            $tambah = array_values(array_filter([
                'merchant_label', 'foto', 'catatan', 'aktif',
                'dibuat_pada', 'diperbarui_pada', 'created_at', 'updated_at',
            ], fn ($nama) => ! $kolom->has($nama)));

            if ($tambah !== []) {
                Schema::table('qris_kasir', function (Blueprint $table) use ($tambah) {
                    foreach ($tambah as $nama) {
                        match ($nama) {
                            'merchant_label' => $table->string('merchant_label', 100)->default('QRIS Kasir'),
                            'foto' => $table->string('foto', 255)->nullable(),
                            'catatan' => $table->text('catatan')->nullable(),
                            'aktif' => $table->boolean('aktif')->default(false),
                            'dibuat_pada' => $table->dateTime('dibuat_pada')->nullable(),
                            'diperbarui_pada' => $table->dateTime('diperbarui_pada')->nullable(),
                            'created_at' => $table->timestamp('created_at')->nullable(),
                            'updated_at' => $table->timestamp('updated_at')->nullable(),
                        };
                    }
                });
            }
        }

        $indeks = collect(Schema::getIndexes('qris_kasir'))
            ->pluck('columns')
            ->map(fn ($cols) => implode(',', (array) $cols));
        if (! $indeks->contains('aktif')) {
            Schema::table('qris_kasir', function (Blueprint $table) {
                $table->index('aktif');
            });
        }
    }

    private function pastikanKasir(): void
    {
        if (! Schema::hasTable('kasir')) {
            return;
        }

        $kolom = collect(Schema::getColumns('kasir'))->keyBy('name');
        $tambah = array_values(array_filter([
            'kode_karyawan', 'nama_kasir', 'kontak', 'bagian_id', 'username', 'password', 'aktif',
        ], fn ($nama) => ! $kolom->has($nama)));

        if ($tambah !== []) {
            Schema::table('kasir', function (Blueprint $table) use ($tambah) {
                foreach ($tambah as $nama) {
                    match ($nama) {
                        'kode_karyawan' => $table->string('kode_karyawan', 30)->nullable(),
                        'nama_kasir' => $table->string('nama_kasir', 80)->default('Karyawan'),
                        'kontak' => $table->string('kontak', 50)->nullable(),
                        'bagian_id' => $table->unsignedInteger('bagian_id')->nullable(),
                        'username' => $table->string('username', 50)->nullable(),
                        'password' => $table->string('password')->nullable(),
                        'aktif' => $table->boolean('aktif')->default(true),
                    };
                }
            });
            $kolom = collect(Schema::getColumns('kasir'))->keyBy('name');
        }

        $ubahNullable = [];
        foreach (['username', 'password'] as $nama) {
            if (isset($kolom[$nama]) && ! $kolom[$nama]['nullable']) {
                $ubahNullable[] = $nama;
            }
        }

        if ($ubahNullable !== []) {
            Schema::table('kasir', function (Blueprint $table) use ($ubahNullable) {
                foreach ($ubahNullable as $nama) {
                    if ($nama === 'username') {
                        $table->string('username', 50)->nullable()->change();
                    } else {
                        $table->string('password')->nullable()->change();
                    }
                }
            });
        }

        // Relasi kasir -> bagian. Tambahkan index bila belum ada tanpa mengubah data.
        $indeks = collect(Schema::getIndexes('kasir'))
            ->pluck('columns')
            ->map(fn ($cols) => implode(',', (array) $cols));
        if (! $indeks->contains('bagian_id')) {
            Schema::table('kasir', function (Blueprint $table) {
                $table->index('bagian_id');
            });
        }
    }

    private function pastikanKategori(): void
    {
        if (! Schema::hasTable('kategori')) {
            return;
        }

        $kolom = collect(Schema::getColumns('kategori'))->keyBy('name');
        $tambah = array_values(array_filter(
            ['kode', 'urutan', 'aktif'],
            fn ($nama) => ! $kolom->has($nama),
        ));

        if ($tambah !== []) {
            Schema::table('kategori', function (Blueprint $table) use ($tambah) {
                foreach ($tambah as $nama) {
                    match ($nama) {
                        'kode' => $table->string('kode', 10)->nullable(),
                        'urutan' => $table->unsignedInteger('urutan')->default(0),
                        'aktif' => $table->boolean('aktif')->default(true),
                    };
                }
            });
        }

        if (in_array('urutan', $tambah, true)) {
            DB::transaction(function () {
                $pos = 1;
                foreach (DB::table('kategori')->orderBy('id')->pluck('id') as $id) {
                    DB::table('kategori')->where('id', $id)->update(['urutan' => $pos++]);
                }
            });
        }
    }

    private function pastikanPesanan(): void
    {
        if (! Schema::hasTable('pesanan')) {
            return;
        }

        $kolom = collect(Schema::getColumns('pesanan'))->keyBy('name');
        $tambah = array_values(array_filter([
            'jumlah_orang', 'approved_by_type', 'approved_by_id', 'approved_by_name',
            'approved_at', 'jenis_seblak', 'rasa',
        ], fn ($nama) => ! $kolom->has($nama)));

        if ($tambah !== []) {
            Schema::table('pesanan', function (Blueprint $table) use ($tambah) {
                foreach ($tambah as $nama) {
                    match ($nama) {
                        'jumlah_orang' => $table->unsignedTinyInteger('jumlah_orang')->default(1),
                        'approved_by_type' => $table->string('approved_by_type', 20)->nullable(),
                        'approved_by_id' => $table->unsignedInteger('approved_by_id')->nullable(),
                        'approved_by_name' => $table->string('approved_by_name', 80)->nullable(),
                        'approved_at' => $table->dateTime('approved_at')->nullable(),
                        'jenis_seblak' => $table->string('jenis_seblak', 20)->nullable(),
                        'rasa' => $table->string('rasa', 30)->nullable(),
                    };
                }
            });
            $kolom = collect(Schema::getColumns('pesanan'))->keyBy('name');
        }

        if (! $kolom->has('metode_bayar')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->enum('metode_bayar', ['tunai', 'qris'])->default('tunai');
            });
        } else {
            $metode = $kolom['metode_bayar'];
            $tipe = strtolower((string) ($metode['type'] ?? ''));
            if (! str_contains($tipe, 'qris')) {
                Schema::table('pesanan', function (Blueprint $table) {
                    $table->enum('metode_bayar', ['tunai', 'qris'])->default('tunai')->change();
                });
            }
        }
    }

    private function pastikanPesananDetail(): void
    {
        if (! Schema::hasTable('pesanan_detail')) {
            return;
        }

        $kolom = collect(Schema::getColumns('pesanan_detail'))->keyBy('name');
        $tambah = array_values(array_filter(
            ['id_racikan', 'catatan'],
            fn ($nama) => ! $kolom->has($nama),
        ));

        if ($tambah !== []) {
            Schema::table('pesanan_detail', function (Blueprint $table) use ($tambah) {
                foreach ($tambah as $nama) {
                    if ($nama === 'id_racikan') {
                        $table->unsignedInteger('id_racikan')->nullable();
                    } else {
                        $table->string('catatan', 100)->nullable();
                    }
                }
            });
        }
    }

    public function down(): void
    {
        // Tidak menghapus tabel/kolom yang mungkin sudah berisi data.
    }
};
