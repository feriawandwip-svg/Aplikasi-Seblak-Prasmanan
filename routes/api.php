<?php

use App\Http\Controllers\Api\TelemetryController;
use App\Http\Controllers\MenuApiController;
use Illuminate\Support\Facades\Route;

// Katalog publik baca-only: sumber data yang sama dengan /stok dan /menu.
Route::get('/menu', [MenuApiController::class, 'index'])
    ->middleware('throttle:staff-read')
    ->name('api.menu');

// Event telemetri klien (opt-in); ketat whitelist dan dibatasi lajunya.
Route::post('/telemetry', [TelemetryController::class, 'store'])
    ->middleware('throttle:telemetry')
    ->name('api.telemetry');
