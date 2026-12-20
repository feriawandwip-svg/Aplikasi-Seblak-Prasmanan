<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Bagian extends Model
{
    protected $table = 'bagian';

    public $timestamps = false;

    protected $fillable = ['nama', 'aktif', 'dibuat_pada', 'diperbarui_pada'];

    protected $casts = [
        'aktif' => 'boolean',
        'dibuat_pada' => 'datetime',
        'diperbarui_pada' => 'datetime',
    ];

    public function kasir()
    {
        return $this->hasMany(Kasir::class, 'bagian_id');
    }

    public function pengguna()
    {
        return $this->hasMany(Pengguna::class, 'bagian_id');
    }
}
