<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kategori', function (Blueprint $table) {
            $table->increments('id');
            $table->string('nama', 50);
            $table->unsignedInteger('urutan')->default(0);
        });

        Schema::create('menu_item', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('id_kategori');
            $table->string('nama', 100);
            $table->decimal('harga_satuan', 10, 2)->default(0);
            $table->boolean('aktif')->default(true);
            $table->index('id_kategori');
            $table->foreign('id_kategori')->references('id')->on('kategori')->restrictOnDelete()->cascadeOnUpdate();
        });

        Schema::create('kuah', function (Blueprint $table) {
            $table->increments('id');
            $table->string('nama', 50);
            $table->decimal('harga', 10, 2)->default(0);
            $table->boolean('aktif')->default(true);
        });

        Schema::create('level_pedas', function (Blueprint $table) {
            $table->unsignedTinyInteger('level')->primary();
            $table->string('nama_level', 30)->default('');
            $table->decimal('surcharge', 10, 2)->default(0);
        });

        Schema::create('meja', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('nomor_meja')->unique();
            $table->boolean('aktif')->default(true);
        });

        Schema::create('kasir', function (Blueprint $table) {
            $table->increments('id');
            $table->string('nama_kasir', 80);
            $table->string('username', 50)->unique();
            $table->string('password');
        });

        Schema::create('dapur', function (Blueprint $table) {
            $table->increments('id');
            $table->string('nama_koki', 80);
            $table->string('username', 50)->unique();
            $table->string('password');
        });

        Schema::create('pengguna', function (Blueprint $table) {
            $table->increments('id');
            $table->string('nama', 80);
            $table->string('username', 50)->unique();
            $table->string('password');
            $table->enum('role', ['admin', 'pemilik'])->default('admin');
        });

        Schema::create('pelanggan', function (Blueprint $table) {
            $table->increments('id');
            $table->string('nama_pelanggan', 80);
            $table->unsignedInteger('id_meja')->nullable();
            $table->dateTime('waktu_masuk')->useCurrent();
            $table->index('id_meja');
            $table->foreign('id_meja')->references('id')->on('meja')->nullOnDelete()->cascadeOnUpdate();
        });

        Schema::create('pesanan', function (Blueprint $table) {
            $table->increments('id');
            $table->string('kode', 30)->unique();
            $table->unsignedInteger('id_pelanggan');
            $table->string('nama_pelanggan', 80);
            $table->unsignedInteger('no_meja')->nullable();
            $table->unsignedInteger('id_kasir')->nullable();
            $table->unsignedInteger('id_dapur')->nullable();
            $table->enum('tipe', ['dine-in', 'takeaway'])->default('dine-in');
            $table->enum('metode_bayar', ['tunai'])->default('tunai');
            $table->unsignedInteger('id_kuah')->nullable();
            $table->unsignedTinyInteger('level')->default(0);
            $table->decimal('harga_subtotal', 10, 2)->default(0);
            $table->decimal('harga_kuah', 10, 2)->default(0);
            $table->decimal('surcharge_level', 10, 2)->default(0);
            $table->decimal('tot_harga', 10, 2)->default(0);
            $table->enum('status_pembayaran', ['pending', 'lunas', 'batal'])->default('pending');
            $table->enum('status_pesanan', ['baru', 'disetujui_kasir', 'disajikan', 'batal'])->default('baru');
            $table->string('catatan', 255)->nullable();
            $table->dateTime('dibuat_pada')->useCurrent();
            $table->dateTime('diperbarui_pada')->useCurrent()->useCurrentOnUpdate();

            $table->index('dibuat_pada');
            $table->index('status_pesanan');
            $table->index('id_kuah');
            $table->index('id_pelanggan');
            $table->index('id_kasir');
            $table->index('id_dapur');

            $table->foreign('id_pelanggan')->references('id')->on('pelanggan')->restrictOnDelete()->cascadeOnUpdate();
            $table->foreign('id_kasir')->references('id')->on('kasir')->nullOnDelete()->cascadeOnUpdate();
            $table->foreign('id_dapur')->references('id')->on('dapur')->nullOnDelete()->cascadeOnUpdate();
            $table->foreign('id_kuah')->references('id')->on('kuah')->nullOnDelete()->cascadeOnUpdate();
            $table->foreign('level')->references('level')->on('level_pedas')->restrictOnDelete()->cascadeOnUpdate();
        });

        Schema::create('pesanan_detail', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('id_pesanan');
            $table->unsignedInteger('id_menu_item')->nullable();
            $table->string('nama_barang', 100);
            $table->decimal('harga_satuan', 10, 2)->default(0);
            $table->unsignedInteger('qty')->default(1);
            $table->decimal('subtotal', 10, 2)->default(0);
            $table->index('id_pesanan');
            $table->index('id_menu_item');
            $table->foreign('id_pesanan')->references('id')->on('pesanan')->cascadeOnDelete()->cascadeOnUpdate();
            $table->foreign('id_menu_item')->references('id')->on('menu_item')->nullOnDelete()->cascadeOnUpdate();
        });

        Schema::create('pesanan_log', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('id_pesanan');
            $table->string('status_pembayaran', 20)->default('');
            $table->string('status_pesanan', 30)->default('');
            $table->string('keterangan', 100)->default('');
            $table->dateTime('dibuat_pada')->useCurrent();
            $table->index('id_pesanan');
            $table->foreign('id_pesanan')->references('id')->on('pesanan')->cascadeOnDelete()->cascadeOnUpdate();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pesanan_log');
        Schema::dropIfExists('pesanan_detail');
        Schema::dropIfExists('pesanan');
        Schema::dropIfExists('pelanggan');
        Schema::dropIfExists('pengguna');
        Schema::dropIfExists('dapur');
        Schema::dropIfExists('kasir');
        Schema::dropIfExists('meja');
        Schema::dropIfExists('level_pedas');
        Schema::dropIfExists('kuah');
        Schema::dropIfExists('menu_item');
        Schema::dropIfExists('kategori');
    }
};
