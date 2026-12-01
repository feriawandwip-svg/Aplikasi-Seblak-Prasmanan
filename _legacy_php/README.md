# Seblak Prasmanan — Aplikasi Pemesanan

Sistem pemesanan seblak prasmanan berbasis web: pelanggan memilih bahan secara *custom* dari HP (scan QR di meja), kasir mengonfirmasi pembayaran **tunai**, dan dapur melihat pesanan lewat *Kitchen Display*. Dilengkapi dashboard omzet & KPI, manajemen stok menu, dan cetak struk.

- **Teknologi:** HTML, CSS, JavaScript (vanilla), PHP 8, MySQL/MariaDB (XAMPP)
- **Tanpa framework**; otentikasi sederhana untuk staf (kasir & dapur) — pelanggan tanpa login
- **Multi-perangkat:** satu server di jaringan LAN; pelanggan buka lewat QR, kasir & dapur buka di browser komputer mereka

---

## Alur Penggunaan

1. Pelanggan scan QR di meja (atau buka `index.php?meja=N`) → isi **Nama** + pilih **Nomor Meja** atau **Takeaway**.
2. Pilih bahan per kategori (Karbo, Protein & Topping, Sayur & Pelengkap, Minuman), pilih **Kuah** dan **Level** pedas 0–5.
3. Klik **"Pesan Sekarang"** — pesanan dibuat, pelanggan mendapat **kode pesanan**.
4. Belum bayar? Pelanggan dapat **mengubah pesanannya** lewat tombol **"Edit Pesanan"** di halaman sukses (selama masih `pending` & `baru`).
5. Pelanggan **membayar tunai di kasir** dengan menyebutkan kode/nama.
6. Kasir (login ke `kasir.php`) menerima uang lalu mengklik **"Konfirmasi Lunas &amp; Setujui"** — status jadi `lunas` + `disetujui_kasir`.
7. Pesanan muncul di **Kitchen Display** (hanya yang sudah disetujui kasir); koki cukup mengklik **"Selesai"** sekali setelah pesanan matang.
8. Status *Selesai* menghilang dari layar dapur.
9. Kasir dapat **mencetak struk** untuk pesanan yang sudah lunas.

Pembayaran: **tunai saja di kasir** (kolom `metode_bayar` bernilai `tunai`).
Status pembayaran: `pending` → `lunas` (kasir), atau `pending` → `batal` (kasir membatalkan yang belum lunas).
Status pesanan: `baru` → `disetujui_kasir` → `disajikan` (dapur menyelesaikan dengan satu klik; lompatan/aksi tak sah ditolak); `baru` → `batal` hanya oleh kasir untuk pesanan yang belum lunas. Semua transisi tercatat di tabel `pesanan_log` sebagai riwayat/jejak audit.
**Edit pesanan:** hanya **pembeli** (pemilik pesanan) yang dapat mengubah pesanannya, dan **hanya selama `pending` & `baru`** (belum dikonfirmasi kasir). Setelah kasir konfirmasi, order dikunci.

---

## Struktur File

```
/
├── index.php        Halaman awal pelanggan (nama + meja/takeaway)
├── menu.php         Katalog menu, kuah, level, keranjang (localStorage); mode ubah pesanan (`?edit=KODE`)
├── checkout.php     Ringkasan pesanan + kirim/simpan perubahan pesanan (bayar tunai di kasir)
├── sukses.php       Konfirmasi kode pesanan, total & tombol Edit Pesanan
├── kasir.php        Dashboard kasir (KPI, pembayaran, persetujuan, struk)
├── dapur.php        Kitchen display (tombol Selesai)
├── stok.php         Manajemen kategori/menu/kuah/meja (kasir): tambah, ubah, hapus, ketersediaan
├── qr.php           Cetak QR per meja (qr.php?meja=N)
├── login.php        Login staf (kasir & dapur)
├── logout.php       Keluar dari sesi staf
├── api/
│   ├── pesan.php    Simpan/buat pesanan + detail (hitung harga dari DB, transaksi); dukung ubah pesanan (`edit_kode`)
│   ├── status.php   Update pembayaran & status (transaksi + log, wajib login)
│   └── stok.php     CRUD kategori/menu/kuah/meja + toggle ketersediaan (kasir)
├── includes/
│   ├── db.php       Koneksi PDO (atur kredensial di sini)
│   ├── auth.php     Helper login staf & cek peran (kasir/dapur)
│   ├── notif.php    Snackbar notifikasi (flash sekali per login)
│   └── functions.php Helper: rupiah, hitung harga, kode pesanan
├── assets/
│   ├── style.css    Gaya aplikasi
│   ├── script.js    Logika keranjang
│   ├── staf.js      Snackbar 5 detik + konfirmasi logout (halaman staf)
│   └── vendor/qrcode.js  Library QR (self-host, offline)
└── sql/
    ├── seblak_db.sql  Skema database
    ├── seed.sql       Data contoh (menu, kuah, level, meja) — termasuk kategori Minuman
    ├── migrasi.sql    Upgrade DB lama (kolom & tabel baru, tanpa hapus data)
    ├── migrasi_status.sql  Sederhanakan alur status (dimasak/siap → disetujui_kasir)
    ├── migrasi_tunai.sql   Beralih ke tunai saja (hapus kolom bayar_online)
    └── migrasi_minuman.sql Tambah kategori Minuman + daftar minuman (aman dijalankan berulang)
```

---

## Cara Setup (XAMPP)

1. **Salin folder** proyek ini ke `C:\xampp\htdocs\seblak-app` (atau nama lain).

2. **Nyalakan MySQL** di XAMPP Control Panel (Apache tidak wajib — cukup jalankan:
   ```
   php -S 0.0.0.0:8080 -t C:\xampp\htdocs\seblak-app
   ```
   dari terminal. `0.0.0.0` agar bisa diakses perangkat lain di LAN.)

3. **Buat database** — buka phpMyAdmin (`http://localhost/phpmyadmin`) lalu import:
   - `sql/seblak_db.sql` (membuat DB `seblak_db` + tabel)
   - `sql/seed.sql` (mengisi data contoh)

   Atau via terminal:
   ```
   C:\xampp\mysql\bin\mysql.exe -u root < sql\seblak_db.sql
   C:\xampp\mysql\bin\mysql.exe -u root < sql\seed.sql
   ```

   **Sudah punya DB versi lama (tanpa `metode_bayar`/`pesanan_log`)?** Jalankan cukup `sql/migrasi.sql` — kolom & tabel baru ditambahkan tanpa menghapus data lama.

   **Punya DB yang masih memakai status lama `dimasak`/`selesai_dimasak`?** Jalankan `sql/migrasi_status.sql` untuk mengembalikannya ke antrean dapur (`disetujui_kasir`) dan mempersempit ENUM status — aman tanpa menghapus data.

   **Punya DB yang masih punya kolom `bayar_online` / metode `qris`/`ewallet`?** Jalankan `sql/migrasi_tunai.sql` untuk beralih ke tunai saja (semua pesanan jadi `tunai`, kolom `bayar_online` dihapus) — aman tanpa menghapus data.

   **Belum punya kategori Minuman?** Jalankan `sql/migrasi_minuman.sql` untuk menambahkan kategori Minuman beserta daftar minumannya — aman dijalankan berulang tanpa menggandakan data.

4. **Sesuaikan kredensial DB** bila bukan default (`root` tanpa password) di `includes/db.php`.

5. **Cari IP server** di jaringan (mis. `ipconfig` → `IPv4: 192.168.x.x`).

6. **Cetak QR meja** — buka `http://localhost:8080/qr.php?meja=1` (ganti nomor meja), tempel di meja masing-masing. URL QR otomatis memakai host/IP yang membuka halaman tersebut.

---

## Login Staf

Halaman kasir & dapur kini wajib login. Satu akun bisa dibuka lewat `http://<ip>:8080/login.php`:

- **Kasir:** `kasir` / `kasir123` → diarahkan ke `kasir.php`
- **Dapur:** `dapur` / `dapur123` → diarahkan ke `dapur.php`

Tanpa login, `kasir.php` / `dapur.php` otomatis mengarahkan ke `login.php`. Tombol **Keluar** ada di header kedua halaman. Password disimpan sebagai hash (`password_hash`/bcrypt) di tabel `kasir` dan `dapur`.

Setelah berhasil login, muncul **snackbar** "Selamat datang, {username}!" yang otomatis hilang setelah **5 detik** (hanya sekali per login). Saat menekan **Keluar**, staf diminta konfirmasi **"Yakin untuk keluar?"** terlebih dahulu (dialog, tombol Batal/Keluar) sebelum sesi ditutup.

Dashboard **kasir** dan **dapur** terpisah: tidak ada tautan silang antar keduanya. Kasir masuk ke `kasir.php` (plus `stok.php`/`qr.php`), sedangkan dapur hanya mengakses `dapur.php`.

---

## Uji Cepat

- **Pelanggan:** buka `http://<ip>:8080/index.php?meja=3` → pilih bahan → **Pesan Sekarang** → simpan kode → (opsional) **Edit Pesanan** sebelum bayar, lalu bayar tunai di kasir.
- **Kasir:** buka `http://<ip>:8080/login.php` (login `kasir/kasir123`) → lihat **Dashboard &amp; KPI** di atas; order muncul → **Konfirmasi Lunas &amp; Setujui** → **Cetak Struk**; kelola **kategori, menu, kuah, dan meja** (tambah/ubah/hapus + ketersediaan) lewat `stok.php`.
- **Dapur:** buka `http://<ip>:8080/login.php` (login `dapur/dapur123`) → pesanan yang sudah disetujui muncul di **Antre Masak** → klik **Selesai** saat pesanan matang.

Halaman kasir & dapur auto-refresh (5–8 detik). Pelanggan tidak perlu login.

---

## Catatan Desain

- Harga dihitung ulang **di server dari database** saat pesan (`api/pesan.php`), tidak dipercaya dari client — aman dari manipulasi harga.
- `pesanan_detail` menyimpan **snapshot** harga (`nama_barang`, `harga_satuan`) agar perubahan harga menu tidak mengubah pesanan lama, sekaligus menyimpan `id_menu_item` untuk keperluan referensi.
- Data pelanggan disimpan di tabel `pelanggan` (dibuat saat pelanggan mengisi nama/meja di `index.php`); `pesanan` mereferensikan `id_pelanggan`.
- Setiap pesanan mencatat `kasir` yang melunasi/menyetujui dan `dapur` (koki) yang menyelesaikan pesanan.
- Keranjang disimpan di `localStorage` — tetap ada saat refresh/pindah halaman.
- Level 0–5 mendukung *surcharge* opsional (`level_pedas.surcharge`) dan `nama_level` (Tidak Pedas … Maut).
- Setiap transisi pembayaran & status pesanan dicatat di `pesanan_log` sebagai riwayat/jejak audit.
- Pembayaran **tunai di kasir**: pesanan dibuat dengan status `pending`, kasir menerima uang lalu mengonfirmasi lunas (`konfirmasi lunas & setujui`). Kolom `pesanan.metode_bayar` selalu bernilai `tunai`.
- **Ubah pesanan oleh pelanggan:** dari halaman sukses, tombol **Edit Pesanan** membuka `menu.php?edit=KODE`. Server hanya menyajikan data jika `pesanan.id_pelanggan` milik sesi pelanggan **dan** status masih `pending`/`baru`. Saat disimpan, `api/pesan.php` mengunci baris (`SELECT ... FOR UPDATE`) di dalam transaksi, memvalidasi ulang kepemilikan & status, lalu mengganti detail pesanan dengan harga yang dihitung ulang dari DB. Pesanan tetap memakai kode yang sama dan tahapan di `pesanan_log` bertambah sebagai "Pelanggan memperbarui pesanan". Bila kasir sudah mengonfirmasi lebih dulu, perubahan ditolak (HTTP 409).
- Menu "Habis" = `menu_item.aktif=0` (diatur di `stok.php`); otomatis hilang dari katalog dan ditolak di `api/pesan.php`.
- Kategori **Minuman** (Es Teh Manis/Tawar, Es Jeruk Manis/Original, Air Es, Air Mineral Dingin/Biasa) dipesan sebagai item biasa. Karena alur pesan masih mewajibkan pemilihan **Kuah**, pesanan minuman saja cukup memilih kuah *Original* (gratis).
- `stok.php` menyediakan CRUD penuh untuk **kategori** (nama, urutan), **menu** (nama, kategori, harga), **kuah** (nama, harga), dan **meja** (nomor) plus tombol cepat Tersedia/Habis. Menghapus menu/kuah/meja aman: FK `pesanan_detail.id_menu_item` dan `pesanan.id_kuah` bersifat `ON DELETE SET NULL`, sehingga riwayat transaksi tetap utuh (nama & harga lama tersimpan sebagai snapshot). Kategori hanya bisa dihapus bila tidak punya menu (`ON DELETE RESTRICT`), dan kuah terakhir tidak boleh dihapus agar pelanggan selalu bisa memilih kuah.
- Dashboard KPI kasir menghitung omzet & menu terlaris dari pesanan status `lunas` pada hari berjalan.
- Tambah menu/kuah/meja/akun staf cukup dengan menambah baris di database (data aktif otomatis muncul).

## Reset Data

Untuk kembali ke kondisi awal (hapus semua pesanan, isi ulang data contoh):

```
C:\xampp\mysql\bin\mysql.exe -u root < sql\seblak_db.sql
C:\xampp\mysql\bin\mysql.exe -u root < sql\seed.sql
```