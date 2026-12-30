<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Pelanggan extends Model
{
    use HasFactory;

    protected $table = 'pelanggan';

    public $timestamps = false;

    protected $fillable = ['nama_pelanggan', 'id_meja', 'waktu_masuk'];

    public function meja()
    {
        return $this->belongsTo(Meja::class, 'id_meja');
    }
}
