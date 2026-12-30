<?php

use App\Http\Controllers\CustomerController;
use App\Http\Controllers\KasirController;
use App\Http\Controllers\MasterMenuController;
use App\Http\Controllers\MenuTerlarisController;
use App\Http\Controllers\OmzetController;
use App\Http\Controllers\OwnerHistoryController;
use App\Http\Controllers\OwnerKaryawanController;
use App\Http\Controllers\QrController;
use App\Http\Controllers\QrisKasirController;
use App\Http\Controllers\StaffAuthController;
use App\Http\Controllers\StokController;
use Illuminate\Support\Facades\Route;

Route::get('/', [CustomerController::class, 'index'])->name('customer.index');
Route::post('/mulai', [CustomerController::class, 'start'])->name('customer.start');
Route::get('/menu', [CustomerController::class, 'menu'])->name('customer.menu');
Route::get('/checkout', [CustomerController::class, 'checkout'])->name('customer.checkout');
Route::post('/pesan', [CustomerController::class, 'storeOrder'])
    ->middleware('throttle:checkout')
    ->name('customer.order.store');
Route::get('/pesanan/{kode}/qris', [CustomerController::class, 'qris'])->name('customer.qris');
Route::get('/pesanan/{kode}/status', [CustomerController::class, 'qrisStatus'])
    ->middleware('throttle:checkout')
    ->name('customer.qris.status');
Route::post('/pesanan/{kode}/batal-qris', [CustomerController::class, 'cancelQris'])
    ->middleware('throttle:checkout')
    ->name('customer.qris.cancel');
Route::post('/pesanan/{kode}/ubah-ke-tunai', [CustomerController::class, 'changeQrisToCash'])
    ->middleware('throttle:checkout')
    ->name('customer.qris.to_cash');
Route::get('/sukses/{kode}', [CustomerController::class, 'success'])->name('customer.success');

Route::get('/login', [StaffAuthController::class, 'showLogin'])->name('staff.login');
Route::post('/login', [StaffAuthController::class, 'login'])
    ->middleware('throttle:staff-login')
    ->name('staff.login.post');
Route::post('/logout', [StaffAuthController::class, 'logout'])->name('staff.logout');

Route::middleware('staff.auth')->group(function () {
    Route::get('/password', [StaffAuthController::class, 'showChangePassword'])->name('staff.password');
    Route::post('/password', [StaffAuthController::class, 'updatePassword'])
        ->middleware('throttle:staff-mutation')
        ->name('staff.password.update');

    Route::middleware('staff.auth:kasir,admin')->group(function () {
        Route::get('/kasir', [KasirController::class, 'index'])->middleware('throttle:staff-read')->name('kasir.index');
        Route::get('/omzet', [OmzetController::class, 'index'])->middleware('throttle:staff-read')->name('omzet.index');
        Route::get('/menu-terlaris', [MenuTerlarisController::class, 'index'])->middleware('throttle:staff-read')->name('menu-terlaris.index');
        Route::get('/stok', [StokController::class, 'index'])->middleware('throttle:staff-read')->name('stok.index');
        Route::get('/qr', [QrController::class, 'index'])->middleware('throttle:staff-read')->name('qr.index');

        // Seluruh endpoint mutasi kasir/stok/QR wajib melewati otorisasi
        // server-side dan pembatasan laju, bukan sekadar penyembunyian tombol UI.
        Route::middleware('throttle:staff-mutation')->group(function () {
            Route::post('/kasir/pesanan/{id}/lunas', [KasirController::class, 'confirmPaid'])->name('kasir.lunas');
            Route::post('/kasir/pesanan/{id}/batal', [KasirController::class, 'cancel'])->name('kasir.batal');
            Route::post('/kasir/pesanan/{id}/selesai', [KasirController::class, 'finish'])->name('kasir.selesai');

            Route::post('/stok/kategori', [StokController::class, 'storeKategori'])->name('stok.kategori.store');
            Route::post('/stok/kategori/reorder', [StokController::class, 'reorderKategori'])->name('stok.kategori.reorder');
            Route::put('/stok/kategori/{id}', [StokController::class, 'updateKategori'])->name('stok.kategori.update');
            Route::delete('/stok/kategori/{id}', [StokController::class, 'destroyKategori'])->name('stok.kategori.destroy');

            Route::post('/stok/menu', [StokController::class, 'storeMenu'])->name('stok.menu.store');
            Route::put('/stok/menu/{id}', [StokController::class, 'updateMenu'])->name('stok.menu.update');
            Route::delete('/stok/menu/{id}/foto', [StokController::class, 'destroyMenuFoto'])->name('stok.menu.foto.destroy');
            Route::delete('/stok/menu/{id}', [StokController::class, 'destroyMenu'])->name('stok.menu.destroy');

            Route::post('/stok/kuah', [StokController::class, 'storeKuah'])->name('stok.kuah.store');
            Route::put('/stok/kuah/{id}', [StokController::class, 'updateKuah'])->name('stok.kuah.update');
            Route::delete('/stok/kuah/{id}', [StokController::class, 'destroyKuah'])->name('stok.kuah.destroy');
            Route::post('/stok/jenis-kuah', [MasterMenuController::class, 'storeJenisKuah'])->name('stok.jenis-kuah.store');
            Route::put('/stok/jenis-kuah/{id}', [MasterMenuController::class, 'updateJenisKuah'])->name('stok.jenis-kuah.update');
            Route::post('/stok/jenis-kuah/{id}/toggle', [MasterMenuController::class, 'toggleJenisKuah'])->name('stok.jenis-kuah.toggle');
            Route::delete('/stok/jenis-kuah/{id}', [MasterMenuController::class, 'destroyJenisKuah'])->name('stok.jenis-kuah.destroy');

            Route::post('/stok/level-pedas', [MasterMenuController::class, 'storeLevelPedas'])->name('stok.level-pedas.store');
            Route::put('/stok/level-pedas/{level}', [MasterMenuController::class, 'updateLevelPedas'])->name('stok.level-pedas.update');
            Route::post('/stok/level-pedas/{level}/toggle', [MasterMenuController::class, 'toggleLevelPedas'])->name('stok.level-pedas.toggle');
            Route::delete('/stok/level-pedas/{level}', [MasterMenuController::class, 'destroyLevelPedas'])->name('stok.level-pedas.destroy');

            Route::post('/stok/meja', [StokController::class, 'storeMeja'])->name('stok.meja.store');
            Route::put('/stok/meja/{id}', [StokController::class, 'updateMeja'])->name('stok.meja.update');
            Route::delete('/stok/meja/{id}', [StokController::class, 'destroyMeja'])->name('stok.meja.destroy');
            Route::post('/stok/meja/{id}/toggle', [StokController::class, 'toggleMeja'])->name('stok.meja.toggle');

            Route::post('/qr/meja', [QrController::class, 'store'])->name('qr.meja.store');
            Route::post('/qr/meja/generate', [QrController::class, 'generate'])->name('qr.meja.generate');
            Route::put('/qr/meja/{id}', [QrController::class, 'update'])->name('qr.meja.update');
            Route::post('/qr/meja/{id}/toggle', [QrController::class, 'toggle'])->name('qr.meja.toggle');
            Route::delete('/qr/meja/{id}', [QrController::class, 'destroy'])->name('qr.meja.destroy');
        });
    });

    // Hak manajemen penuh (dulu pemilik) kini menjadi hak admin.
    Route::middleware('staff.auth:admin')->group(function () {
        Route::get('/owner/history', [OwnerHistoryController::class, 'index'])->middleware('throttle:staff-read')->name('owner.history');
        Route::get('/owner/karyawan', [OwnerKaryawanController::class, 'index'])->middleware('throttle:staff-read')->name('owner.karyawan');
        Route::get('/owner/qris', [QrisKasirController::class, 'index'])->middleware('throttle:staff-read')->name('owner.qris.index');

        Route::middleware('throttle:staff-mutation')->group(function () {
            Route::post('/owner/bagian', [OwnerKaryawanController::class, 'storeBagian'])->name('owner.bagian.store');
            Route::post('/owner/bagian/{id}', [OwnerKaryawanController::class, 'updateBagian'])->name('owner.bagian.update');
            Route::post('/owner/bagian/{id}/delete', [OwnerKaryawanController::class, 'destroyBagian'])->name('owner.bagian.destroy');

            Route::post('/owner/karyawan', [OwnerKaryawanController::class, 'storeKaryawan'])->name('owner.karyawan.store');
            Route::post('/owner/karyawan/{table}/{id}', [OwnerKaryawanController::class, 'updateKaryawan'])->name('owner.karyawan.update');
            Route::delete('/owner/karyawan/{table}/{id}', [OwnerKaryawanController::class, 'destroyKaryawan'])->name('owner.karyawan.destroy');
            Route::post('/owner/karyawan/{table}/{id}/toggle', [OwnerKaryawanController::class, 'toggleKaryawan'])->name('owner.karyawan.toggle');

            Route::post('/owner/qris', [QrisKasirController::class, 'store'])->name('owner.qris.store');
            Route::put('/owner/qris/{id}', [QrisKasirController::class, 'update'])->name('owner.qris.update');
            Route::post('/owner/qris/{id}/toggle', [QrisKasirController::class, 'toggle'])->name('owner.qris.toggle');
            Route::delete('/owner/qris/{id}', [QrisKasirController::class, 'destroy'])->name('owner.qris.destroy');
        });
    });
});


