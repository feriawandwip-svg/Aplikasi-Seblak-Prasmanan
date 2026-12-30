<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('pesanan')) {
            return;
        }

        if (! Schema::hasColumn('pesanan', 'qris_dibayar_pada')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->dateTime('qris_dibayar_pada')->nullable()->after('approved_at');
            });
        }

        if (! Schema::hasColumn('pesanan', 'qris_dikonfirmasi_pada')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->dateTime('qris_dikonfirmasi_pada')->nullable()->after('qris_dibayar_pada');
            });
        }

        if (! Schema::hasColumn('pesanan', 'qris_referensi')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->string('qris_referensi', 100)->nullable()->after('qris_dikonfirmasi_pada');
            });
        }
    }

    public function down(): void
    {
        // Kolom pelacakan QRIS dipertahankan untuk riwayat audit.
    }
};
