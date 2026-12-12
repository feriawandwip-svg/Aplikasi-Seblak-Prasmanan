<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('kategori') && ! Schema::hasColumn('kategori', 'kode')) {
            Schema::table('kategori', function (Blueprint $table) {
                $table->string('kode', 10)->nullable()->after('nama');
            });
        }

        if (Schema::hasTable('menu_item') && ! Schema::hasColumn('menu_item', 'satuan')) {
            Schema::table('menu_item', function (Blueprint $table) {
                $table->string('satuan', 30)->default('porsi')->after('harga_satuan');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('kategori', 'kode')) {
            Schema::table('kategori', function (Blueprint $table) {
                $table->dropColumn('kode');
            });
        }

        if (Schema::hasColumn('menu_item', 'satuan')) {
            Schema::table('menu_item', function (Blueprint $table) {
                $table->dropColumn('satuan');
            });
        }
    }
};
