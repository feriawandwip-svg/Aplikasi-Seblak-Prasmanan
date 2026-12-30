<?php

return [
    /*
     |--------------------------------------------------------------------------
     | Telemetri pengujian / evaluasi kuantitatif
     |--------------------------------------------------------------------------
     |
     | Nonaktif secara bawaan agar log default aplikasi tetap bersih. Aktifkan
     | saat sesi pengujian dengan TELEMETRY_ENABLED=true. Catatan ditulis dalam
     | format JSON per baris ke kanal terpisah (storage/logs/telemetry.log),
     | tanpa body permintaan, cookie, token, kredensial, atau data pribadi.
     |
     */
    'enabled' => env('TELEMETRY_ENABLED', false),

    'channel' => env('TELEMETRY_CHANNEL', 'telemetry'),

    'path' => env('TELEMETRY_PATH', storage_path('logs/telemetry.log')),

    /*
     | Nama kunci yang diblokir dari konteks telemetri sebagai perlindungan
     | tambahan terhadap anonimisasi data staf/pelanggan.
     */
    'redact_keys' => [
        'password', 'password_confirmation', 'current_password', 'token', 'api_token',
        'csrf_token', '_token', 'username', 'nama', 'nama_pelanggan', 'nama_kasir',
        'nama_orang', 'kontak', 'alamat', 'catatan', 'ip', 'email', 'telepon',
        'kode_karyawan', 'edit_kode',
    ],
];
