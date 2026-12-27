<?php

use App\Http\Controllers\CustomerController;
use App\Http\Controllers\KasirController;
use App\Http\Controllers\MenuTerlarisController;
use App\Http\Controllers\OmzetController;
use App\Http\Controllers\OwnerHistoryController;
use App\Http\Controllers\OwnerKaryawanController;
use App\Http\Controllers\QrController;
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
Route::post('/login', [StaffAuthController::class, 'login'])
    ->middleware('throttle:staff-login')
    ->name('staff.login.post');
Route::post('/logout', [StaffAuthController::class, 'logout'])->name('staff.logout');

Route::middleware('staff.auth')->group(function () {
    Route::get('/password', [StaffAuthController::class, 'showChangePassword'])->name('staff.password');
    Route::post('/password', [StaffAuthController::class, 'updatePassword'])->name('staff.password.update');

    Route::middleware('staff.auth:kasir,admin')->group(function () {
        Route::get('/kasir', [KasirController::class, 'index'])->name('kasir.index');
        Route::get('/omzet', [OmzetController::class, 'index'])->name('omzet.index');
        Route::get('/menu-terlaris', [MenuTerlarisController::class, 'index'])->name('menu-terlaris.index');
        Route::post('/kasir/pesanan/{id}/lunas', [KasirController::class, 'confirmPaid'])->name('kasir.lunas');
        Route::post('/kasir/pesanan/{id}/batal', [KasirController::class, 'cancel'])->name('kasir.batal');
        Route::post('/kasir/pesanan/{id}/selesai', [KasirController::class, 'finish'])->name('kasir.selesai');

        Route::get('/stok', [StokController::class, 'index'])->name('stok.index');
        Route::post('/stok/kategori', [StokController::class, 'storeKategori'])->name('stok.kategori.store');
        Route::post('/stok/kategori/reorder', [StokController::class, 'reorderKategori'])->name('stok.kategori.reorder');
        Route::put('/stok/kategori/{id}', [StokController::class, 'updateKategori'])->name('stok.kategori.update');
        Route::delete('/stok/kategori/{id}', [StokController::class, 'destroyKategori'])->name('stok.kategori.destroy');

        Route::post('/stok/menu', [StokController::class, 'storeMenu'])->name('stok.menu.store');
        Route::put('/stok/menu/{id}', [StokController::class, 'updateMenu'])->name('stok.menu.update');
        Route::delete('/stok/menu/{id}', [StokController::class, 'destroyMenu'])->name('stok.menu.destroy');

        Route::post('/stok/kuah', [StokController::class, 'storeKuah'])->name('stok.kuah.store');
        Route::put('/stok/kuah/{id}', [StokController::class, 'updateKuah'])->name('stok.kuah.update');
        Route::delete('/stok/kuah/{id}', [StokController::class, 'destroyKuah'])->name('stok.kuah.destroy');

        Route::post('/stok/meja', [StokController::class, 'storeMeja'])->name('stok.meja.store');
        Route::put('/stok/meja/{id}', [StokController::class, 'updateMeja'])->name('stok.meja.update');
        Route::delete('/stok/meja/{id}', [StokController::class, 'destroyMeja'])->name('stok.meja.destroy');
        Route::post('/stok/meja/{id}/toggle', [StokController::class, 'toggleMeja'])->name('stok.meja.toggle');

        Route::get('/qr', [QrController::class, 'index'])->name('qr.index');
        Route::post('/qr/meja', [QrController::class, 'store'])->name('qr.meja.store');
        Route::post('/qr/meja/generate', [QrController::class, 'generate'])->name('qr.meja.generate');
        Route::put('/qr/meja/{id}', [QrController::class, 'update'])->name('qr.meja.update');
        Route::delete('/qr/meja/{id}', [QrController::class, 'destroy'])->name('qr.meja.destroy');
    });

    // Hak manajemen penuh (dulu pemilik) kini menjadi hak admin.
    Route::middleware('staff.auth:admin')->group(function () {
        Route::get('/owner/history', [OwnerHistoryController::class, 'index'])->name('owner.history');

        Route::get('/owner/karyawan', [OwnerKaryawanController::class, 'index'])->name('owner.karyawan');
        Route::post('/owner/bagian', [OwnerKaryawanController::class, 'storeBagian'])->name('owner.bagian.store');
        Route::post('/owner/bagian/{id}', [OwnerKaryawanController::class, 'updateBagian'])->name('owner.bagian.update');
        Route::post('/owner/bagian/{id}/delete', [OwnerKaryawanController::class, 'destroyBagian'])->name('owner.bagian.destroy');

        Route::post('/owner/karyawan', [OwnerKaryawanController::class, 'storeKaryawan'])->name('owner.karyawan.store');
        Route::post('/owner/karyawan/{table}/{id}', [OwnerKaryawanController::class, 'updateKaryawan'])->name('owner.karyawan.update');
        Route::delete('/owner/karyawan/{table}/{id}', [OwnerKaryawanController::class, 'destroyKaryawan'])->name('owner.karyawan.destroy');
        Route::post('/owner/karyawan/{table}/{id}/toggle', [OwnerKaryawanController::class, 'toggleKaryawan'])->name('owner.karyawan.toggle');
    });
});
