<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PesananRacikan extends Model
{
    protected $table = 'pesanan_racikan';

    public $timestamps = false;

    protected $fillable = [
        'id_pesanan', 'nama_orang', 'urutan', 'id_kuah', 'level', 'jenis_seblak', 'rasa',
        'harga_subtotal', 'harga_kuah', 'harga_jenis_kuah', 'surcharge_level', 'tot_harga', 'jumlah_bayar', 'kembalian', 'catatan',
    ];

    // Kolom rasa hanya dipertahankan untuk riwayat transaksi lama;
    // tidak pernah dikirim ke tampilan atau API aktif.
    protected $hidden = ['rasa'];

    protected $casts = [
        'level' => 'integer',
        'urutan' => 'integer',
        'harga_subtotal' => 'decimal:2',
        'harga_kuah' => 'decimal:2',
        'harga_jenis_kuah' => 'decimal:2',
        'surcharge_level' => 'decimal:2',
        'tot_harga' => 'decimal:2',
        'jumlah_bayar' => 'decimal:2',
        'kembalian' => 'decimal:2',
    ];

    public function pesanan()
    {
        return $this->belongsTo(Pesanan::class, 'id_pesanan');
    }

    public function kuah()
    {
        return $this->belongsTo(Kuah::class, 'id_kuah');
    }

    public function details()
    {
        return $this->hasMany(PesananDetail::class, 'id_racikan');
    }
}

