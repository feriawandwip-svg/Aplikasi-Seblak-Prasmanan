<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class JenisKuah extends Model
{
    protected $table = 'jenis_kuah';

    public $timestamps = false;

    protected $fillable = ['kode', 'nama', 'harga_tambahan', 'urutan', 'aktif', 'deskripsi_singkat'];

    protected $casts = [
        'harga_tambahan' => 'decimal:2',
        'urutan' => 'integer',
        'aktif' => 'boolean',
    ];
}
