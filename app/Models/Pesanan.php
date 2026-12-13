<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pesanan extends Model
{
    protected $table = 'pesanan';

    public $timestamps = false;

    protected $fillable = [
        'kode', 'id_pelanggan', 'nama_pelanggan', 'no_meja', 'id_kasir', 'id_dapur',
        'tipe', 'metode_bayar', 'id_kuah', 'level', 'jenis_seblak', 'rasa', 'harga_subtotal', 'harga_kuah',
        'surcharge_level', 'tot_harga', 'status_pembayaran', 'status_pesanan', 'catatan',
        'dibuat_pada', 'diperbarui_pada',
    ];

    protected $casts = [
        'harga_subtotal' => 'decimal:2',
        'harga_kuah' => 'decimal:2',
        'surcharge_level' => 'decimal:2',
        'tot_harga' => 'decimal:2',
        'dibuat_pada' => 'datetime',
        'diperbarui_pada' => 'datetime',
    ];

    public function details()
    {
        return $this->hasMany(PesananDetail::class, 'id_pesanan');
    }

    public function kuah()
    {
        return $this->belongsTo(Kuah::class, 'id_kuah');
    }

    public function pelanggan()
    {
        return $this->belongsTo(Pelanggan::class, 'id_pelanggan');
    }

    public function logs()
    {
        return $this->hasMany(PesananLog::class, 'id_pesanan');
    }
}
