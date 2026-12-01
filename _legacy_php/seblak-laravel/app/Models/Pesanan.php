<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pesanan extends Model
{
    protected $table = 'pesanan';

    public $timestamps = false;

    protected $fillable = [
        'kode', 'id_pelanggan', 'nama_pelanggan', 'no_meja', 'id_kasir', 'id_dapur', 'tipe', 'metode_bayar',
        'id_kuah', 'level', 'harga_subtotal', 'harga_kuah', 'surcharge_level', 'tot_harga',
        'status_pembayaran', 'status_pesanan', 'catatan', 'dibuat_pada', 'diperbarui_pada',
    ];

    public function details()
    {
        return $this->hasMany(PesananDetail::class, 'id_pesanan');
    }

    public function kuah()
    {
        return $this->belongsTo(Kuah::class, 'id_kuah');
    }
}
