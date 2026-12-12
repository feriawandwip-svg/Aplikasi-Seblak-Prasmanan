<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Kuah extends Model
{
    protected $table = 'kuah';

    public $timestamps = false;

    protected $fillable = ['nama', 'harga', 'foto', 'aktif'];

    protected $casts = ['aktif' => 'boolean', 'harga' => 'decimal:2'];
}
