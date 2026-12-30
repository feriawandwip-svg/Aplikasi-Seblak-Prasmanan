<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pengguna extends Model
{
    protected $table = 'pengguna';

    public $timestamps = false;

    protected $fillable = [
        'kode_karyawan', 'nama', 'kontak', 'tanggal_masuk', 'alamat', 'catatan',
        'bagian_id', 'username', 'password', 'role', 'aktif',
    ];

    protected $hidden = ['password'];

    protected $casts = [
        'aktif' => 'boolean',
    ];

    public function bagian()
    {
        return $this->belongsTo(Bagian::class, 'bagian_id');
    }
}
