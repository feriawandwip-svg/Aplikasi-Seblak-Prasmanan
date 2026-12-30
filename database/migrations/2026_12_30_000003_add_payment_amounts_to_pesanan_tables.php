<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('pesanan')) {
            Schema::table('pesanan', function (Blueprint $table) {
                if (! Schema::hasColumn('pesanan', 'jumlah_bayar')) {
                    $table->decimal('jumlah_bayar', 12, 2)->nullable()->after('tot_harga');
                }
                if (! Schema::hasColumn('pesanan', 'kembalian')) {
                    $table->decimal('kembalian', 12, 2)->nullable()->after('jumlah_bayar');
                }
            });
        }

        if (Schema::hasTable('pesanan_racikan')) {
            Schema::table('pesanan_racikan', function (Blueprint $table) {
                if (! Schema::hasColumn('pesanan_racikan', 'jumlah_bayar')) {
                    $table->decimal('jumlah_bayar', 12, 2)->nullable()->after('tot_harga');
                }
                if (! Schema::hasColumn('pesanan_racikan', 'kembalian')) {
                    $table->decimal('kembalian', 12, 2)->nullable()->after('jumlah_bayar');
                }
            });
        }
    }

    public function down(): void
    {
        // Non-destruktif.
    }
};
