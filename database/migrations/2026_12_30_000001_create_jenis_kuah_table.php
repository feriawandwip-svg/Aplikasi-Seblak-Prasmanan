<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('jenis_kuah')) {
            Schema::create('jenis_kuah', function (Blueprint $table) {
                $table->increments('id');
                $table->string('kode', 30)->unique();
                $table->string('nama', 60);
                $table->decimal('harga_tambahan', 10, 2)->default(0);
                $table->unsignedInteger('urutan')->default(0);
                $table->boolean('aktif')->default(true);
                $table->string('deskripsi_singkat', 120)->nullable();
            });
        }

        if (Schema::hasTable('jenis_kuah') && DB::table('jenis_kuah')->count() === 0) {
            DB::table('jenis_kuah')->insert([
                ['kode' => 'nyemek', 'nama' => 'Nyemek', 'harga_tambahan' => 0, 'urutan' => 1, 'aktif' => 1, 'deskripsi_singkat' => 'Kuah kental, bumbu meresap'],
                ['kode' => 'kuah', 'nama' => 'Kuah Biasa', 'harga_tambahan' => 0, 'urutan' => 2, 'aktif' => 1, 'deskripsi_singkat' => 'Kuah pas, hangat nikmat'],
                ['kode' => 'kuah_banyak', 'nama' => 'Kuah Banyak', 'harga_tambahan' => 0, 'urutan' => 3, 'aktif' => 1, 'deskripsi_singkat' => 'Kuah melimpah'],
            ]);
        }
    }

    public function down(): void
    {
        // Non-destruktif: jangan hapus tabel master.
    }
};
