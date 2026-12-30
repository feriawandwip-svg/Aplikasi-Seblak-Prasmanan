<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Perluas metode pembayaran tanpa menghapus data lama. Transaksi historis
        // yang sudah tersimpan sebagai `tunai` tetap utuh dan tetap dihitung.
        if (Schema::hasTable('pesanan') && Schema::hasColumn('pesanan', 'metode_bayar')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $table->enum('metode_bayar', ['tunai', 'qris'])->default('tunai')->change();
            });
        }

        if (! Schema::hasTable('qris_kasir')) {
            Schema::create('qris_kasir', function (Blueprint $table) {
                $table->increments('id');
                $table->string('merchant_label', 100);
                $table->string('foto', 255)->nullable();
                $table->text('catatan')->nullable();
                $table->boolean('aktif')->default(false);
                $table->dateTime('dibuat_pada')->useCurrent();
                $table->dateTime('diperbarui_pada')->nullable();
                $table->timestamps();
            });
        } else {
            // Tabel mungkin sudah dibuat sebagian oleh deployment sebelumnya.
            $kolom = collect(Schema::getColumns('qris_kasir'))->keyBy('name');
            $tambah = array_values(array_filter([
                'merchant_label', 'foto', 'catatan', 'aktif',
                'dibuat_pada', 'diperbarui_pada', 'created_at', 'updated_at',
            ], fn ($nama) => ! $kolom->has($nama)));

            if ($tambah !== []) {
                Schema::table('qris_kasir', function (Blueprint $table) use ($tambah) {
                    foreach ($tambah as $nama) {
                        match ($nama) {
                            'merchant_label' => $table->string('merchant_label', 100)->default('QRIS Kasir'),
                            'foto' => $table->string('foto', 255)->nullable(),
                            'catatan' => $table->text('catatan')->nullable(),
                            'aktif' => $table->boolean('aktif')->default(false),
                            'dibuat_pada' => $table->dateTime('dibuat_pada')->nullable(),
                            'diperbarui_pada' => $table->dateTime('diperbarui_pada')->nullable(),
                            'created_at' => $table->timestamp('created_at')->nullable(),
                            'updated_at' => $table->timestamp('updated_at')->nullable(),
                        };
                    }
                });
            }
        }
    }

    public function down(): void
    {
        // Perubahan skema dan data QRIS sengaja dipertahankan agar rollback
        // tidak menghapus konfigurasi maupun riwayat metode pembayaran.
    }
};
