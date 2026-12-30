<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Kasir extends Model
{
    protected $table = 'kasir';

    public $timestamps = false;

    protected $fillable = [
        'kode_karyawan', 'nama_kasir', 'kontak', 'tanggal_masuk', 'tanggal_resign', 'alamat', 'catatan', 'alasan_resign',
        'bagian_id', 'username', 'password', 'aktif',
    ];

    protected $hidden = ['password'];

    protected $casts = [
        'aktif' => 'boolean',
        'tanggal_masuk' => 'date',
        'tanggal_resign' => 'date',
    ];

    public function bagian()
    {
        return $this->belongsTo(Bagian::class, 'bagian_id');
    }
}
