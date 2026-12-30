<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Pastikan kolom urutan kategori ada dan terisi urutan awal yang stabil,
     * tanpa menghapus/mereset data kategori maupun menu yang sudah ada.
     */
    public function up(): void
    {
        if (! Schema::hasTable('kategori')) {
            return;
        }

        if (! Schema::hasColumn('kategori', 'urutan')) {
            Schema::table('kategori', function (Blueprint $table) {
                $table->unsignedInteger('urutan')->default(0);
            });
        }

        // Normalisasi nilai urutan agar deterministik (mengikuti urutan saat ini: urutan, id).
        // Idempoten: menjalankan ulang tidak mengubah urutan relatif kategori.
        DB::transaction(function () {
            $rows = DB::table('kategori')->orderBy('urutan')->orderBy('id')->get(['id']);
            $pos = 1;
            foreach ($rows as $row) {
                DB::table('kategori')->where('id', $row->id)->update(['urutan' => $pos++]);
            }
        });
    }

    public function down(): void
    {
        // Kolom urutan dipertahankan; rollback tidak menghapus data/kolom.
    }
};
