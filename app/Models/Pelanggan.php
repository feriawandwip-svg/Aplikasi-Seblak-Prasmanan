<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pelanggan extends Model
{
    protected $table = 'pelanggan';

    public $timestamps = false;

    protected $fillable = ['nama_pelanggan', 'id_meja', 'waktu_masuk'];

    public function meja()
    {
        return $this->belongsTo(Meja::class, 'id_meja');
    }
}
