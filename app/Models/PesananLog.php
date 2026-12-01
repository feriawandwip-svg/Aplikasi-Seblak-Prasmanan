<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PesananLog extends Model
{
    protected $table = 'pesanan_log';

    public $timestamps = false;

    protected $fillable = ['id_pesanan', 'status_pembayaran', 'status_pesanan', 'keterangan', 'dibuat_pada'];

    protected $casts = ['dibuat_pada' => 'datetime'];
}
