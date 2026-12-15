<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('pesanan_racikan')) {
            Schema::create('pesanan_racikan', function (Blueprint $table) {
                $table->increments('id');
                $table->unsignedInteger('id_pesanan');
                $table->string('nama_orang', 80);
                $table->unsignedTinyInteger('urutan')->default(1);
                $table->unsignedInteger('id_kuah')->nullable();
                $table->unsignedTinyInteger('level')->default(0);
                $table->string('jenis_seblak', 20)->nullable();
                $table->string('rasa', 30)->nullable();
                $table->decimal('harga_subtotal', 10, 2)->default(0);
                $table->decimal('harga_kuah', 10, 2)->default(0);
                $table->decimal('surcharge_level', 10, 2)->default(0);
                $table->decimal('tot_harga', 10, 2)->default(0);
                $table->string('catatan', 255)->nullable();

                $table->index('id_pesanan');
                $table->index('id_kuah');
                $table->foreign('id_pesanan')->references('id')->on('pesanan')->cascadeOnDelete()->cascadeOnUpdate();
                $table->foreign('id_kuah')->references('id')->on('kuah')->nullOnDelete()->cascadeOnUpdate();
                $table->foreign('level')->references('level')->on('level_pedas')->restrictOnDelete()->cascadeOnUpdate();
            });
        }

        if (! Schema::hasColumn('pesanan', 'jumlah_orang')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->unsignedTinyInteger('jumlah_orang')->default(1)->after('nama_pelanggan');
            });
        }

        if (! Schema::hasColumn('pesanan_detail', 'id_racikan')) {
            Schema::table('pesanan_detail', function (Blueprint $table) {
                $table->unsignedInteger('id_racikan')->nullable()->after('id_pesanan')->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('pesanan_detail', 'id_racikan')) {
            Schema::table('pesanan_detail', function (Blueprint $table) {
                $table->dropColumn('id_racikan');
            });
        }

        if (Schema::hasColumn('pesanan', 'jumlah_orang')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->dropColumn('jumlah_orang');
            });
        }

        Schema::dropIfExists('pesanan_racikan');
    }
};
