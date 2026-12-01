<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('pesanan_detail', 'catatan')) {
            Schema::table('pesanan_detail', function (Blueprint $table) {
                $table->string('catatan', 100)->nullable()->after('qty');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('pesanan_detail', 'catatan')) {
            Schema::table('pesanan_detail', function (Blueprint $table) {
                $table->dropColumn('catatan');
            });
        }
    }
};
