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
                if (! Schema::hasColumn('pesanan', 'harga_jenis_kuah')) {
                    $table->decimal('harga_jenis_kuah', 10, 2)->default(0)->after('harga_kuah');
                }
            });
        }
        if (Schema::hasTable('pesanan_racikan')) {
            Schema::table('pesanan_racikan', function (Blueprint $table) {
                if (! Schema::hasColumn('pesanan_racikan', 'harga_jenis_kuah')) {
                    $table->decimal('harga_jenis_kuah', 10, 2)->default(0)->after('harga_kuah');
                }
            });
        }
    }

    public function down(): void
    {
        // Non-destruktif.
    }
};
