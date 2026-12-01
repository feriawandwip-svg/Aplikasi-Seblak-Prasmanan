<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Dapur extends Model
{
    protected $table = 'dapur';

    public $timestamps = false;

    protected $fillable = ['nama_koki', 'username', 'password'];

    protected $hidden = ['password'];
}
