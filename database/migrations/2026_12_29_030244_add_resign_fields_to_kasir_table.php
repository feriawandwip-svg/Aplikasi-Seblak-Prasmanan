<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('kasir')) {
            return;
        }

        if (! Schema::hasColumn('kasir', 'tanggal_resign')) {
            Schema::table('kasir', function (Blueprint $table) {
                $table->date('tanggal_resign')->nullable()->after('tanggal_masuk');
            });
        }

        if (! Schema::hasColumn('kasir', 'alasan_resign')) {
            Schema::table('kasir', function (Blueprint $table) {
                $table->text('alasan_resign')->nullable()->after('catatan');
            });
        }
    }

    public function down(): void
    {
        // Kolom resign dipertahankan agar data riwayat karyawan tidak hilang.
    }
};
