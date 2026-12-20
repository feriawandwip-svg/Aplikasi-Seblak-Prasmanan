<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Kasir extends Model
{
    protected $table = 'kasir';

    public $timestamps = false;

    protected $fillable = ['kode_karyawan', 'nama_kasir', 'kontak', 'bagian_id', 'username', 'password', 'aktif'];

    protected $hidden = ['password'];

    protected $casts = [
        'aktif' => 'boolean',
    ];

    public function bagian()
    {
        return $this->belongsTo(Bagian::class, 'bagian_id');
    }
}
