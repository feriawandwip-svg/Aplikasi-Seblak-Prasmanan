<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PesananDetail extends Model
{
    protected $table = 'pesanan_detail';

    public $timestamps = false;

    protected $fillable = ['id_pesanan', 'id_racikan', 'id_menu_item', 'nama_barang', 'harga_satuan', 'qty', 'catatan', 'subtotal'];

    protected $casts = ['harga_satuan' => 'decimal:2', 'subtotal' => 'decimal:2'];

    public function racikan()
    {
        return $this->belongsTo(PesananRacikan::class, 'id_racikan');
    }
}
