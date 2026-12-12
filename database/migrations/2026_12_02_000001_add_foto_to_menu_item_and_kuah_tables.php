<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('menu_item') && ! Schema::hasColumn('menu_item', 'foto')) {
            Schema::table('menu_item', function (Blueprint $table) {
                $table->string('foto')->nullable()->after('harga_satuan');
            });
        }

        if (Schema::hasTable('kuah') && ! Schema::hasColumn('kuah', 'foto')) {
            Schema::table('kuah', function (Blueprint $table) {
                $table->string('foto')->nullable()->after('harga');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('menu_item', 'foto')) {
            Schema::table('menu_item', function (Blueprint $table) {
                $table->dropColumn('foto');
            });
        }

        if (Schema::hasColumn('kuah', 'foto')) {
            Schema::table('kuah', function (Blueprint $table) {
                $table->dropColumn('foto');
            });
        }
    }
};
