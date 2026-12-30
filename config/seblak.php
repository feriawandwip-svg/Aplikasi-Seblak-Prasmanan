<?php

return [
    /*
     |--------------------------------------------------------------------------
     | Akun demo pada halaman login staf
     |--------------------------------------------------------------------------
     |
     | Kredensial demo TIDAK PERNAH dikirim ke view pada lingkungan produksi.
     | Aktifkan secara eksplisit melalui DEMO_LOGIN=true hanya untuk pelatihan
     | lokal / evaluasi non-produksi dengan data sintetis.
     |
     */
    'demo_login' => env('DEMO_LOGIN', in_array(env('APP_ENV', 'production'), ['local', 'testing'], true)),

    /*
     |--------------------------------------------------------------------------
     | Validasi identitas staf langsung dari database pada setiap permintaan
     |--------------------------------------------------------------------------
     |
     | Mencegah sesi lama tetap memiliki akses setelah akun dinonaktifkan,
     | dipindahkan ke bagian non-Kasir, atau dihapus dari database.
     |
     | Uji isolasi memakai sesi sintetis tanpa akun DB, sehingga pemeriksaan
     | ini dinyalakan otomatis di luar APP_ENV=testing; dapat dipaksa via env.
     |
     */
    'strict_session_check' => env('STRICT_SESSION_CHECK', env('APP_ENV', 'production') !== 'testing'),
];
