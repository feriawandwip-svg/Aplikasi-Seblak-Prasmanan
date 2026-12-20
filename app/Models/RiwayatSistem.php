<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RiwayatSistem extends Model
{
    protected $table = 'riwayat_sistem';

    public $timestamps = false;

    protected $fillable = [
        'waktu', 'user_type', 'user_id', 'user_name', 'role', 'aksi', 'modul',
        'ref_type', 'ref_id', 'keterangan', 'meta', 'ip',
    ];

    protected $casts = [
        'waktu' => 'datetime',
        'meta' => 'array',
    ];
}
