<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Pesanan extends Model
{
    use HasFactory;

    protected $table = 'pesanan';

    public $timestamps = false;

    protected $fillable = [
        'kode', 'id_pelanggan', 'nama_pelanggan', 'jumlah_orang', 'no_meja', 'id_kasir', 'id_dapur',
        'approved_by_type', 'approved_by_id', 'approved_by_name', 'approved_at',
        'qris_dibayar_pada', 'qris_dikonfirmasi_pada', 'qris_referensi',
        'tipe', 'metode_bayar', 'id_kuah', 'level', 'jenis_seblak', 'rasa', 'harga_subtotal', 'harga_kuah', 'harga_jenis_kuah',
        'surcharge_level', 'tot_harga', 'jumlah_bayar', 'kembalian', 'status_pembayaran', 'status_pesanan', 'catatan',
        'dibuat_pada', 'diperbarui_pada',
    ];

    // Kolom rasa hanya dipertahankan untuk riwayat transaksi lama;
    // tidak pernah dikirim ke tampilan atau API aktif.
    protected $hidden = ['rasa'];

    protected $casts = [
        'jumlah_orang' => 'integer',
        'harga_subtotal' => 'decimal:2',
        'harga_kuah' => 'decimal:2',
        'harga_jenis_kuah' => 'decimal:2',
        'surcharge_level' => 'decimal:2',
        'tot_harga' => 'decimal:2',
        'jumlah_bayar' => 'decimal:2',
        'kembalian' => 'decimal:2',
        'dibuat_pada' => 'datetime',
        'diperbarui_pada' => 'datetime',
        'approved_at' => 'datetime',
        'qris_dibayar_pada' => 'datetime',
        'qris_dikonfirmasi_pada' => 'datetime',
    ];

    public function details()
    {
        return $this->hasMany(PesananDetail::class, 'id_pesanan');
    }

    public function racikan()
    {
        return $this->hasMany(PesananRacikan::class, 'id_pesanan')->orderBy('urutan')->orderBy('id');
    }

    public function kuah()
    {
        return $this->belongsTo(Kuah::class, 'id_kuah');
    }

    public function kasir()
    {
        return $this->belongsTo(Kasir::class, 'id_kasir');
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

