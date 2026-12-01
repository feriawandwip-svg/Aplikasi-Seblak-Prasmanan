<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Kasir extends Model
{
    protected $table = 'kasir';

    public $timestamps = false;

    protected $fillable = ['nama_kasir', 'username', 'password'];

    protected $hidden = ['password'];
}
