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
     */
    public function up(): void
    {
        Schema::table('kasir', function (Blueprint $table) {
            $table->string('username', 50)->nullable()->change();
            $table->string('password')->nullable()->change();
        });
    }

    public function down(): void
    {
        // Sengaja tidak mengubah kembali ke NOT NULL agar baris karyawan
        // non-login yang sudah dibuat tidak gagal saat rollback.
    }
};
