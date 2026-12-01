<?php

use App\Http\Controllers\CustomerController;
use App\Http\Controllers\DapurController;
use App\Http\Controllers\KasirController;
use App\Http\Controllers\StaffAuthController;
use App\Http\Controllers\StokController;
use Illuminate\Support\Facades\Route;

Route::get('/', [CustomerController::class, 'index'])->name('customer.index');
Route::post('/mulai', [CustomerController::class, 'start'])->name('customer.start');
Route::get('/menu', [CustomerController::class, 'menu'])->name('customer.menu');
Route::get('/checkout', [CustomerController::class, 'checkout'])->name('customer.checkout');
Route::post('/pesan', [CustomerController::class, 'storeOrder'])->name('customer.order.store');
Route::get('/sukses/{kode}', [CustomerController::class, 'success'])->name('customer.success');

Route::get('/login', [StaffAuthController::class, 'showLogin'])->name('staff.login');
Route::post('/login', [StaffAuthController::class, 'login'])->name('staff.login.post');
Route::post('/logout', [StaffAuthController::class, 'logout'])->name('staff.logout');

Route::middleware('staff.auth')->group(function () {
    Route::get('/kasir', [KasirController::class, 'index'])->name('kasir.index');
    Route::post('/kasir/pesanan/{id}/lunas', [KasirController::class, 'confirmPaid'])->name('kasir.lunas');
    Route::post('/kasir/pesanan/{id}/batal', [KasirController::class, 'cancel'])->name('kasir.batal');

    Route::get('/dapur', [DapurController::class, 'index'])->name('dapur.index');
    Route::post('/dapur/pesanan/{id}/selesai', [DapurController::class, 'finish'])->name('dapur.selesai');

    Route::get('/stok', [StokController::class, 'index'])->name('stok.index');
});
