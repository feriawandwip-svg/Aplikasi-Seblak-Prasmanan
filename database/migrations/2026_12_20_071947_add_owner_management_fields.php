<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('bagian')) {
            Schema::create('bagian', function (Blueprint $table) {
                $table->increments('id');
                $table->string('nama', 80)->unique();
                $table->boolean('aktif')->default(true);
                $table->dateTime('dibuat_pada')->useCurrent();
                $table->dateTime('diperbarui_pada')->useCurrent()->useCurrentOnUpdate();
            });
        }

        if (Schema::hasTable('kasir')) {
            Schema::table('kasir', function (Blueprint $table) {
                if (! Schema::hasColumn('kasir', 'kode_karyawan')) {
                    $table->string('kode_karyawan', 30)->nullable()->unique()->after('id');
                }
                if (! Schema::hasColumn('kasir', 'kontak')) {
                    $table->string('kontak', 50)->nullable()->after('nama_kasir');
                }
                if (! Schema::hasColumn('kasir', 'bagian_id')) {
                    $table->unsignedInteger('bagian_id')->nullable()->after('kontak');
                }
                if (! Schema::hasColumn('kasir', 'aktif')) {
                    $table->boolean('aktif')->default(true)->after('password');
                }
            });
        }

        if (Schema::hasTable('pengguna')) {
            Schema::table('pengguna', function (Blueprint $table) {
                if (! Schema::hasColumn('pengguna', 'kode_karyawan')) {
                    $table->string('kode_karyawan', 30)->nullable()->unique()->after('id');
                }
                if (! Schema::hasColumn('pengguna', 'kontak')) {
                    $table->string('kontak', 50)->nullable()->after('nama');
                }
                if (! Schema::hasColumn('pengguna', 'bagian_id')) {
                    $table->unsignedInteger('bagian_id')->nullable()->after('kontak');
                }
                if (! Schema::hasColumn('pengguna', 'aktif')) {
                    $table->boolean('aktif')->default(true)->after('role');
                }
            });
        }

        if (Schema::hasTable('pesanan')) {
            Schema::table('pesanan', function (Blueprint $table) {
                if (! Schema::hasColumn('pesanan', 'approved_by_type')) {
                    $table->string('approved_by_type', 20)->nullable()->after('id_kasir');
                }
                if (! Schema::hasColumn('pesanan', 'approved_by_id')) {
                    $table->unsignedInteger('approved_by_id')->nullable()->after('approved_by_type');
                }
                if (! Schema::hasColumn('pesanan', 'approved_by_name')) {
                    $table->string('approved_by_name', 80)->nullable()->after('approved_by_id');
                }
                if (! Schema::hasColumn('pesanan', 'approved_at')) {
                    $table->dateTime('approved_at')->nullable()->after('approved_by_name');
                }
            });
        }

        if (! Schema::hasTable('riwayat_sistem')) {
            Schema::create('riwayat_sistem', function (Blueprint $table) {
                $table->increments('id');
                $table->dateTime('waktu')->useCurrent();
                $table->string('user_type', 20)->nullable();
                $table->unsignedInteger('user_id')->nullable();
                $table->string('user_name', 80)->nullable();
                $table->string('role', 20)->nullable();
                $table->string('aksi', 60);
                $table->string('modul', 60);
                $table->string('ref_type', 60)->nullable();
                $table->unsignedInteger('ref_id')->nullable();
                $table->string('keterangan', 255)->nullable();
                $table->text('meta')->nullable();
                $table->string('ip', 45)->nullable();
                $table->index('waktu');
                $table->index(['modul', 'aksi']);
                $table->index(['ref_type', 'ref_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('riwayat_sistem');

        if (Schema::hasTable('pesanan')) {
            Schema::table('pesanan', function (Blueprint $table) {
                $cols = ['approved_by_type', 'approved_by_id', 'approved_by_name', 'approved_at'];
                $drop = array_values(array_filter($cols, fn ($c) => Schema::hasColumn('pesanan', $c)));
                if ($drop) {
                    $table->dropColumn($drop);
                }
            });
        }

        foreach (['pengguna', 'kasir'] as $tbl) {
            if (Schema::hasTable($tbl)) {
                Schema::table($tbl, function (Blueprint $table) use ($tbl) {
                    $cols = ['kode_karyawan', 'kontak', 'bagian_id', 'aktif'];
                    $drop = array_values(array_filter($cols, fn ($c) => Schema::hasColumn($tbl, $c)));
                    if ($drop) {
                        $table->dropColumn($drop);
                    }
                });
            }
        }

        Schema::dropIfExists('bagian');
    }
};
