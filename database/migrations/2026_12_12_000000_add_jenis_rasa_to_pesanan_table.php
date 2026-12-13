<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('pesanan', 'jenis_seblak')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->string('jenis_seblak', 20)->nullable()->after('level');
            });
        }

        if (! Schema::hasColumn('pesanan', 'rasa')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->string('rasa', 30)->nullable()->after('jenis_seblak');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('pesanan', 'rasa')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->dropColumn('rasa');
            });
        }

        if (Schema::hasColumn('pesanan', 'jenis_seblak')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->dropColumn('jenis_seblak');
            });
        }
    }
};
