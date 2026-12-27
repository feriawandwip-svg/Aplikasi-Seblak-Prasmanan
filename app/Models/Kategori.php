<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Kategori extends Model
{
    protected $table = 'kategori';

    public $timestamps = false;

    protected $fillable = ['kode', 'nama', 'urutan', 'aktif'];

    protected $casts = ['aktif' => 'boolean'];

    public function menuItems()
    {
        return $this->hasMany(MenuItem::class, 'id_kategori');
    }
}
