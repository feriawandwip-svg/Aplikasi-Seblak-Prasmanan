# Seblak Prasmanan

Aplikasi pemesanan Seblak Prasmanan berbasis **Laravel 13 + Inertia.js 3 + React 19 + Bootstrap 5** dengan database MySQL.

Seluruh antarmuka, pesan validasi, pesan kesalahan, dan halaman error menggunakan **Bahasa Indonesia** (locale `id`).

Tema antarmuka menggunakan palet **merah pedas**: merah cabai `#DC2626`, marun `#991B1B`, oranye cabai rawit `#F97316`, dan latar krem `#FFF5F5`. Variabel warna dipusatkan di `resources/css/app.css` agar konsisten di halaman pelanggan, kasir, dapur, stok, dan QR.

Foto kuah tersimpan di kolom `foto` tabel `kuah` dan dapat diunggah langsung lewat halaman **Stok / Menu**. Kartu item menu pelanggan sengaja memakai **slot placeholder netral "Foto menu"** agar foto bisa diisi manual: unggah lewat halaman Stok/Menu (kolom `foto` database) atau tambahkan pemetaan slug di `resources/js/config/fotoMenu.js`. Seeder kuah mengisi foto contoh dari `public/images/kuah/` dengan kredit lengkap di [`public/images/CREDITS.md`](public/images/CREDITS.md); seeder tidak lagi memasang foto menu sehingga foto manual tidak tertimpa saat seeding ulang. Jika sebuah item belum punya foto, kartu menampilkan placeholder netral tanpa gambar rusak.

Halaman **/menu** pelanggan memakai 6 kategori standar (`KRP`, `ACI`, `FRZ`, `PRT`, `SYR`, `MNM`) dengan 36 item, satuan jual per item (porsi, biji, butir, gelas, dan sebagainya), serta navigasi kategori sticky yang dapat digeser horizontal di ponsel. Klik tab kategori akan menggulir halus ke section terkait. Seeder `SeblakSeeder` bersifat idempotent: aman dijalankan ulang untuk memperbarui master kategori/menu tanpa menghapus riwayat pesanan.

## Fitur

- **Pelanggan**: pilih makan di tempat/bawa pulang, scan/isi meja, racik kuah, jenis seblak (Nyemek/Kuah), rasa, serta level pedas berkarakter (Adem Ayem sampai Pedas Kiamat), jelajahi 6 kategori lewat tab sticky (smooth scroll + geser horizontal di ponsel), tambah item menu, kelola keranjang lewat drawer (ubah qty, hapus, catatan per item, opsi kuah/level/catatan), konfirmasi pesanan tunai, lihat kode pesanan, ubah pesanan selama masih `pending/baru`.
- **Kasir**: ringkasan status pesanan & omzet hari ini/bulan ini, rekap omzet 7 hari/6 bulan, filter status/tipe/pencarian (nama, kode, meja), detail racikan (jenis seblak, kuah, rasa, level, topping), auto-refresh 8 detik dengan jeda/manual, konfirmasi lunas & setujui ke dapur, batalkan pesanan, pratinjau & cetak struk.
- **Omzet** (`/omzet`, kasir/admin/pemilik): omzet hari ini & bulan berjalan, rincian harian per bulan dan rincian bulanan per tahun, filter tanggal/bulan, auto-refresh 30 detik dengan jeda/manual. Hanya transaksi lunas yang dihitung.
- **Menu Terlaris** (`/menu-terlaris`, kasir/admin/pemilik): peringkat item/topping (porsi, pesanan, nominal, kontribusi omzet), kuah, rasa, dan level pedas; filter periode Hari Ini/Bulan Ini/Semua; sorotan pemenang tiap kategori; auto-refresh 30 detik dengan jeda/manual. Tanpa foto bawaan pada item.
- **Dapur**: antrean pesanan `disetujui_kasir`, tandai selesai/disajikan.
- **Stok/Admin**: CRUD kategori/menu/kuah/meja, unggah & ganti foto menu/kuah. Status ketersediaan dikelola sistem (tanpa toggle manual), status tampil sebagai lencana hijau **Tersedia**. Bar **Kategori Menu** berbentuk pill di atas daftar (geser horizontal di ponsel) memfilter tampilan per kategori tanpa memuat ulang halaman; pilihan **Semua Kategori** menampilkan seluruh menu, dan tab kategori menampilkan jumlah menu di dalamnya. Tombol **+ Tambah Menu** tersedia di header utama dan di header tiap kategori (kategori otomatis terpilih di form). Modal tambah menu mengisi nama, kategori, harga, satuan, stok awal, dan foto opsional (placeholder netral bila kosong); stok awal tersimpan di kolom `stok` tabel `menu_item` (kosong = tanpa batas), stok `0` otomatis berstatus **Tidak tersedia**, dan status mengikuti stok saat menu disunting.
- **QR Meja**: generate/cetak QR menuju URL pemesanan meja.
- **Staf**: masuk dengan peran `kasir`, `dapur`, `admin`, `pemilik`, ganti kata sandi. `pemilik` mode baca saja. Kasir dan dapur dapat aktif bersamaan: identitas tiap peran disimpan terpisah pada sesi (`sbl_staf_peran`), sehingga login peran baru tidak mengeluarkan peran lain baik di perangkat yang sama maupun di perangkat/browser lain. Halaman `/login` tetap dapat dibuka saat sesi aktif (menampilkan sesi berjalan) dan sidebar menyediakan **Login Peran Lain**.

## Prasyarat

- PHP >= 8.3 (proyek ini dikembangkan dengan PHP 8.3+)
- Composer
- Node.js + npm
- MySQL/MariaDB (XAMPP/local)

## Setup

1. Install dependency PHP:

   ```bash
   composer install
   ```

2. Salin env dan atur database:

   ```bash
   copy .env.example .env
   ```

   Atur di `.env`:

   ```env
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=seblak_db
   DB_USERNAME=root
   DB_PASSWORD=
   ```

3. Buat database MySQL. Bisa lewat **phpMyAdmin** (`http://localhost/phpmyadmin` → tab **SQL**), jalankan:

   ```sql
   CREATE DATABASE IF NOT EXISTS seblak_db
       CHARACTER SET utf8mb4
       COLLATE utf8mb4_unicode_ci;
   ```

   Atau lewat terminal (XAMPP):

   ```bash
   C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE IF NOT EXISTS seblak_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```

   Cek dengan `SHOW DATABASES LIKE 'seblak_db';` — tabel tidak perlu dibuat manual, langkah berikutnya yang mengurus.

4. Generate key:

   ```bash
   php artisan key:generate
   ```

5. Migrasi dan seed data awal:

   ```bash
   php artisan migrate --force
   php artisan db:seed --force
   ```

   > Migration dibuat idempotent (`Schema::hasTable`) agar aman untuk database `seblak_db` yang sudah berisi tabel lama.

6. Install dependency frontend dan build:

   ```bash
   npm install
   npm run build
   ```

7. Jalankan aplikasi:

   ```bash
   php artisan serve
   ```

   Buka `http://127.0.0.1:8000`.

Jika `.env` diubah saat aplikasi berjalan, jalankan `php artisan config:clear` agar konfigurasi baru terbaca.

## Akun Default Seeder

| Role | Username | Password |
|---|---|---|
| Kasir | `kasir` | `kasir123` |
| Dapur | `dapur` | `dapur123` |
| Admin | `admin` | `admin123` |
| Pemilik | `pemilik` | `pemilik123` |

## Catatan Penting

- Jika PHP default sistem di bawah 8.3, jalankan artisan/composer dengan binary PHP 8.3+ secara eksplisit.
- Harga dihitung ulang di server saat checkout/update pesanan; harga dari browser tidak pernah dipercaya.
- Edit pesanan pelanggan hanya diizinkan untuk pemilik pesanan dengan status `pending/baru`.
- Kode pesanan memakai nomor urut harian (`SBL-YYYYMMDD-0001`). Nomor dihitung dari kode terbesar, bukan jumlah baris, sehingga tidak bentrok saat ada pesanan yang dihapus.
- Login staf dibatasi 6 percobaan per menit per kombinasi IP + nama pengguna (plus batas agregat 30 percobaan per menit per IP), sehingga kasir dan dapur di jaringan yang sama tidak saling memblokir. Session ID dan token CSRF diperbarui saat transisi anonim → login dan saat logout; menambah peran lain pada sesi yang sudah aktif tidak merotasi token agar tab peran yang lain tetap berjalan. Setiap browser/perangkat memakai cookie sesi sendiri, dan **Keluar** mengakhiri seluruh identitas staf pada perangkat itu saja.
- Konfirmasi lunas (kasir), pembatalan, dan penyelesaian pesanan (dapur) memakai transaksi + row lock agar tidak diproses ganda saat tombol diklik bersamaan.
- Omzet kasir hanya menghitung pesanan dengan `status_pembayaran = lunas` dan `status_pesanan != batal`, dikelompokkan berdasarkan `dibuat_pada`. Pesanan `pending`, `batal`, atau belum dibayar tidak dihitung. Rekap harian/bulanan diagregasi di PHP agar kompatibel dengan MySQL maupun SQLite (test). Perhitungan dipusatkan di `app/Support/OmzetReport.php` dan dipakai bersama oleh dasbor kasir, halaman `/omzet`, serta halaman `/menu-terlaris`; filter tanggal/bulan yang tidak valid otomatis kembali ke hari ini/bulan berjalan.
- Menu Terlaris memakai transaksi sah yang sama. Item/topping dihitung dari `SUM(pesanan_detail.qty)`, sedangkan kuah, rasa, dan level dihitung dari jumlah pesanan; kontribusi omzet = nominal kelompok ÷ total omzet periode. Filter periode tidak valid kembali ke `bulan-ini`, dan filter `Semua` sengaja tanpa batas tanggal.
- Data lama native PHP dipindahkan ke `_legacy_php/` sebagai backup (hanya arsip, tidak dipakai aplikasi).

## Keamanan, Integritas Data, Telemetri & Isolasi Uji

- **Transaksi & stok**: checkout pelanggan berjalan dalam satu `DB::transaction` dengan `lockForUpdate()` pada baris menu_item yang terlibat. Stok dipotong secara bersih (memperhitungkan reservasi lama saat edit), item berstok 0 dinonaktifkan otomatis, dan konflik mengembalikan HTTP 409 JSON `{ ok: false, kode: "stok_habis" | "item_habis" | "qr_lock_conflict" | "konflik_transaksi" }`. Pembatalan oleh kasir mengembalikan stok yang sempat terpotong tanpa mengubah snapshot detail pesanan.
- **Snapshot historis**: saat lunas, `pesanan` menyimpan nama pemesan, racikan (level & jenis seblak), harga satuan/subtotal item dari baris yang dikunci, serta identitas kasir penyetuju (`approved_by_*`). Perubahan nama/harga topping, reorder kategori, penghapusan karyawan, atau pembersihan field lama tidak mengubah omzet/riwayat transaksi.
- **Otorisasi & sesi**: seluruh aksi staf diverifikasi di server melalui middleware `StaffAuth` dan `StaffAccess` (JSON 401/403 untuk permintaan JSON/API, redirect untuk halaman). Memindahkan karyawan ke non-Kasir, menonaktifkan, atau menghapus akun mencabut kredensial login dan identitas sesi dalam transaksi yang sama. `STRICT_SESSION_CHECK=true` (default di luar `APP_ENV=testing`) memeriksa ulang identitas sesi ke database pada setiap permintaan.
- **Rate limit**: `staff-login` (6/menit IP+username, 30/menit IP), `checkout` (30/menit), `staff-mutation` (120/menit), `staff-read` (240/menit), `telemetry` (60/menit).
- **Kredensial demo**: hanya dikirim ke halaman login saat `DEMO_LOGIN=true` (default hanya `local`/`testing`).
- **Telemetri (opt-in)**: atur `TELEMETRY_ENABLED=true` untuk menulis event JSON-per-baris ke `storage/logs/telemetry.log` (atau `TELEMETRY_PATH`). Mencatat latency, hasil polling/auto-refresh, konflik checkout, dan event keamanan tanpa kredensial, token, IP, atau data pribadi. Ekspor ringkasan:

  ```bash
  php artisan seblak:telemetry-export --format=json
  php artisan seblak:telemetry-export --format=csv --from=2026-12-01 --to=2026-12-31
  php artisan seblak:telemetry-export --format=json --event=http.request --out=stdout
  ```

- **Data sintetis & isolasi uji**: `DatabaseSeeder` hanya menjalankan `SeblakSeeder`. Data transaksi sintetis dibuat terpisah dengan prefix kode `SBL-UJI-` dan nama `Pelanggan Uji …`:

  ```bash
  php artisan db:seed --class=SyntheticDataSeeder
  ```

  Seeder ini idempoten (menghapus hanya baris berprefix sintetis sebelum membuat ulang 60 pesanan/30 hari) dan menolak berjalan di `APP_ENV=production` kecuali dengan `--force` atau `ALLOW_SYNTHETIC_SEED=true`. Pengujian otomatis memakai SQLite `:memory:` (`phpunit.xml`) dengan `RefreshDatabase` sehingga tidak menyentuh database lokal/produksi. Untuk mereset database uji terpisah secara eksplisit:

  ```bash
  php artisan migrate:fresh --seed --env=testing
  php artisan test
  npm run build
  ```

- **Skenario uji manual**: normal (pesan → kasir lunas → omzet), checkout bersamaan/stok terakhir (dua pelanggan, satu mendapat 201 dan satunya 409 `stok_habis`), stok habis (item nonaktif otomatis), otorisasi (kasir membuka endpoint admin → 403; sesi karyawan yang dicabut → 401), dan QR meja nonaktif (409 `qr_lock_conflict`). Skenario otomatis terkait ada di `tests/Feature/BackendHardeningTest.php`.

## Verifikasi Cepat

```bash
php artisan route:list --except-vendor
php artisan migrate:status
php artisan test
npm run build
```

Untuk memastikan koneksi database sudah benar:

```bash
php artisan db:show
php artisan db:table pesanan
```
