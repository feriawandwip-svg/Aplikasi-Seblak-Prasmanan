<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Satukan peran pemilik ke admin tanpa mengubah sesi, username, atau
     * struktur tabel pesanan/QR/stok. Kolom karyawan baru ditambahkan ke
     * tabel akun yang sudah ada agar data lama tetap terbaca.
     */
    public function up(): void
    {
        if (Schema::hasTable('pengguna') && Schema::hasColumn('pengguna', 'role')) {
            DB::table('pengguna')->where('role', 'pemilik')->update(['role' => 'admin']);
        }

        foreach (['kasir', 'pengguna'] as $tabel) {
            if (! Schema::hasTable($tabel)) {
                continue;
            }

            Schema::table($tabel, function (Blueprint $table) use ($tabel) {
                if (! Schema::hasColumn($tabel, 'tanggal_masuk')) {
                    $table->date('tanggal_masuk')->nullable()->after('kontak');
                }
                if (! Schema::hasColumn($tabel, 'alamat')) {
                    $table->string('alamat', 255)->nullable()->after('tanggal_masuk');
                }
                if (! Schema::hasColumn($tabel, 'catatan')) {
                    $table->string('catatan', 255)->nullable()->after('alamat');
                }
            });
        }
    }

    public function down(): void
    {
        foreach (['pengguna', 'kasir'] as $tabel) {
            if (! Schema::hasTable($tabel)) {
                continue;
            }

            Schema::table($tabel, function (Blueprint $table) use ($tabel) {
                $kolom = array_values(array_filter(
                    ['catatan', 'alamat', 'tanggal_masuk'],
                    fn ($c) => Schema::hasColumn($tabel, $c),
                ));
                if ($kolom) {
                    $table->dropColumn($kolom);
                }
            });
        }
        // Peran pemilik yang sudah disatukan ke admin tidak dipulihkan.
    }
};
