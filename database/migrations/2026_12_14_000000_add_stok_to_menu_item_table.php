<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('menu_item') && ! Schema::hasColumn('menu_item', 'stok')) {
            Schema::table('menu_item', function (Blueprint $table) {
                // null = stok tidak dibatasi (menu lama tetap seperti sebelumnya)
                $table->unsignedInteger('stok')->nullable()->after('satuan');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('menu_item', 'stok')) {
            Schema::table('menu_item', function (Blueprint $table) {
                $table->dropColumn('stok');
            });
        }
    }
};
