<?php

use App\Http\Controllers\MenuApiController;
use Illuminate\Support\Facades\Route;

// Katalog publik baca-only: sumber data yang sama dengan /stok dan /menu.
Route::get('/menu', [MenuApiController::class, 'index'])->name('api.menu');
