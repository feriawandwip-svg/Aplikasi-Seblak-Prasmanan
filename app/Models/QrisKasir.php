<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QrisKasir extends Model
{
    protected $table = 'qris_kasir';

    public $timestamps = false;

    protected $fillable = [
        'merchant_label',
        'foto',
        'catatan',
        'aktif',
        'dibuat_pada',
        'diperbarui_pada',
    ];

    protected $casts = [
        'aktif' => 'boolean',
        'dibuat_pada' => 'datetime',
        'diperbarui_pada' => 'datetime',
    ];
}
