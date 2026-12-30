<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Karyawan pada bagian non-kasir (Dapur, Pelayanan, dll.) tidak memiliki
     * akun login kasir, sehingga username/password boleh NULL. Unique index
     * pada username tetap dipertahankan untuk akun kasir yang aktif.
     *
     * Migration ini idempoten dan aman dijalankan pada database yang sudah
     * berisi data: hanya mengubah nullability bila kolom masih NOT NULL.
     */
    public function up(): void
    {
        if (! Schema::hasTable('kasir')) {
            return;
        }

        $kolom = collect(Schema::getColumns('kasir'))->keyBy('name');
        $tambah = [];
        if (! $kolom->has('username')) {
            $tambah[] = 'username';
        }
        if (! $kolom->has('password')) {
            $tambah[] = 'password';
        }

        if ($tambah !== []) {
            Schema::table('kasir', function (Blueprint $table) use ($tambah) {
                foreach ($tambah as $nama) {
                    if ($nama === 'username') {
                        $table->string('username', 50)->nullable();
                    } else {
                        $table->string('password')->nullable();
                    }
                }
            });

            $kolom = collect(Schema::getColumns('kasir'))->keyBy('name');
        }

        $ubah = [];
        foreach (['username', 'password'] as $nama) {
            if (isset($kolom[$nama]) && ! $kolom[$nama]['nullable']) {
                $ubah[] = $nama;
            }
        }

        if ($ubah !== []) {
            Schema::table('kasir', function (Blueprint $table) use ($ubah) {
                foreach ($ubah as $nama) {
                    if ($nama === 'username') {
                        $table->string('username', 50)->nullable()->change();
                    } else {
                        $table->string('password')->nullable()->change();
                    }
                }
            });
        }
    }

    public function down(): void
    {
        // Sengaja tidak mengubah kembali ke NOT NULL agar baris karyawan
        // non-login yang sudah dibuat tidak gagal saat rollback.
    }
};
