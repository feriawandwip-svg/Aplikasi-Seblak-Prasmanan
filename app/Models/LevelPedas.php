<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LevelPedas extends Model
{
    protected $table = 'level_pedas';

    protected $primaryKey = 'level';

    public $incrementing = false;

    public $timestamps = false;

    protected $fillable = ['level', 'nama_level', 'surcharge'];

    protected $casts = ['surcharge' => 'decimal:2'];
}
