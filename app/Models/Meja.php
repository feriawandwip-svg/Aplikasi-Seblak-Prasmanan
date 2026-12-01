<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Meja extends Model
{
    protected $table = 'meja';

    public $timestamps = false;

    protected $fillable = ['nomor_meja', 'aktif'];

    protected $casts = ['aktif' => 'boolean'];
}
