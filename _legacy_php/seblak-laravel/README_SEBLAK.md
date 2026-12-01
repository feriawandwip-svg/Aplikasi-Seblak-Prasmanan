# Seblak Prasmanan — Laravel 9 + Bootstrap 5 (Migrasi)

Versi Laravel + Bootstrap dari aplikasi Seblak Prasmanan (asli: PHP native). Dibuat agar tampilan lebih modern dan struktur kode lebih rapi.

## Persyaratan
- PHP 8.0+ (Laravel 9; untuk Laravel 10/11 butuh PHP 8.1+/8.2+)
- Composer
- MySQL/MariaDB (XAMPP)

## Cara Menjalankan
1. Masuk folder proyek Laravel:
   ```bash
   cd seblak-laravel
   composer install
   ```
2. Salin/atur `.env` (sudah ada): pastikan koneksi DB sesuai.
   ```env
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=seblak_db
   DB_USERNAME=root
   DB_PASSWORD=
   ```
3. **Database**: Anda bisa memakai database `seblak_db` yang sudah ada dari aplikasi lama (struktur tabel kompatibel), **atau** jalankan migrasi Laravel pada DB kosong:
   ```bash
   php artisan migrate
   ```
   Lalu isi data awal (kategori, menu, kuah, level, meja, akun staf) dari `../sql/seed.sql` / data yang sesuai.
4. Jalankan server:
   ```bash
   php artisan serve --host=0.0.0.0 --port=8081
   ```
5. Buka:
   - Pelanggan: `http://localhost:8081/` (atau `/?meja=1`)
   - Login staf: `http://localhost:8081/login` (akun mengikuti tabel `kasir`/`dapur`/`pengguna`, mis. `kasir/kasir123`, `dapur/dapur123` jika pakai seed lama)

## Fitur yang sudah dimigrasikan
- **Pelanggan (Bootstrap UI):** mulai pesanan (nama/meja/takeaway), pilih kuah/level/bahan (keranjang), checkout, simpan pesanan, halaman sukses, edit pesanan selama `pending & baru`.
- **Staf:** login multi-role (kasir, dapur, admin, pemilik), dashboard kasir (KPI, konfirmasi lunas & setujui, batal, daftar lunas), kitchen display dapur (selesai), tampilan stok/menu ringkas.
- **Backend:** migrasi skema `seblak_db`, model Eloquent, controller, validasi, transaksi & penguncian saat ubah pesanan, log pesanan, perhitungan harga di server.

## Catatan
- Proyek asli (PHP native) tetap ada di root folder untuk referensi.
- Beberapa fitur lanjutan dari versi asli (CRUD stok penuh, cetak struk/QR, ganti password, API terpisah, dll.) dapat dikembangkan lebih lanjut dari struktur ini.
- UI menggunakan Bootstrap 5 (CDN) agar tampilan lebih menarik dan responsif.
