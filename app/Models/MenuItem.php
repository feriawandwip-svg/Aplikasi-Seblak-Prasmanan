<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MenuItem extends Model
{
    protected $table = 'menu_item';

    public $timestamps = false;

    protected $fillable = ['id_kategori', 'nama', 'harga_satuan', 'satuan', 'stok', 'foto', 'aktif'];

    protected $casts = ['aktif' => 'boolean', 'harga_satuan' => 'decimal:2', 'stok' => 'integer'];

    public function kategori()
    {
        return $this->belongsTo(Kategori::class, 'id_kategori');
    }
}
