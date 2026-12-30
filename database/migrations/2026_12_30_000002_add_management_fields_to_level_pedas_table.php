<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('level_pedas')) {
            if (! Schema::hasColumn('level_pedas', 'urutan')) {
                Schema::table('level_pedas', function (Blueprint $table) {
                    $table->unsignedInteger('urutan')->default(0)->after('surcharge');
                });
            }
            if (! Schema::hasColumn('level_pedas', 'aktif')) {
                Schema::table('level_pedas', function (Blueprint $table) {
                    $table->boolean('aktif')->default(true)->after('urutan');
                });
            }
        }

        if (Schema::hasTable('level_pedas')) {
            $ada = DB::table('level_pedas')->count();
            if ($ada === 0) {
                DB::table('level_pedas')->insert([
                    ['level' => 0, 'nama_level' => 'Lvl 0 - Adem Ayem', 'surcharge' => 0, 'urutan' => 1, 'aktif' => 1],
                    ['level' => 1, 'nama_level' => 'Lvl 1 - Hangat', 'surcharge' => 0, 'urutan' => 2, 'aktif' => 1],
                    ['level' => 2, 'nama_level' => 'Lvl 2 - Hangat Manja', 'surcharge' => 0, 'urutan' => 3, 'aktif' => 1],
                    ['level' => 3, 'nama_level' => 'Lvl 3 - Pedas Galak', 'surcharge' => 0, 'urutan' => 4, 'aktif' => 1],
                    ['level' => 4, 'nama_level' => 'Lvl 4 - Bencana', 'surcharge' => 0, 'urutan' => 5, 'aktif' => 1],
                    ['level' => 5, 'nama_level' => 'Lvl 5 - Pedas Kiamat', 'surcharge' => 0, 'urutan' => 6, 'aktif' => 1],
                ]);
            } else {
                $rows = DB::table('level_pedas')->orderBy('level')->get();
                foreach ($rows as $i => $row) {
                    $update = [];
                    if (Schema::hasColumn('level_pedas', 'urutan') && (! isset($row->urutan) || (int) $row->urutan === 0)) {
                        $update['urutan'] = $i + 1;
                    }
                    if (Schema::hasColumn('level_pedas', 'aktif') && ! isset($row->aktif)) {
                        $update['aktif'] = 1;
                    }
                    if ($update) {
                        DB::table('level_pedas')->where('level', $row->level)->update($update);
                    }
                }
            }
        }
    }

    public function down(): void
    {
        // Non-destruktif.
    }
};
