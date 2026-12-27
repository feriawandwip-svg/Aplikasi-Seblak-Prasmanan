<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Kategori lama yang tidak dipakai lagi dinonaktifkan (bukan dihapus) agar
     * foreign key dari menu_item dan riwayat pesanan tetap utuh.
     */
    public function up(): void
    {
        if (Schema::hasTable('kategori') && ! Schema::hasColumn('kategori', 'aktif')) {
            Schema::table('kategori', function (Blueprint $table) {
                $table->boolean('aktif')->default(true)->after('urutan');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('kategori', 'aktif')) {
            Schema::table('kategori', function (Blueprint $table) {
                $table->dropColumn('aktif');
            });
        }
    }
};
