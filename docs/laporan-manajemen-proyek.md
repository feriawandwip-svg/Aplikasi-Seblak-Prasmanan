# Laporan Proyek: Aplikasi Pemesanan Seblak Prasmanan

**Mata Kuliah:** Manajemen Proyek `[Perlu diisi manual: kode dan nama mata kuliah]`  
**Nama Tim / Anggota:** `[Perlu diisi manual]`  
**Dosen Pengampu:** `[Perlu diisi manual]`  
**Institusi:** `[Perlu diisi manual]`  
**Tanggal Penyusunan:** `[Perlu diisi manual]`

> Catatan penyusunan: seluruh pernyataan teknis dalam laporan ini diperiksa langsung terhadap kode sumber, migrasi, konfigurasi, berkas pengujian, dan riwayat git di direktori proyek. Data yang tidak dapat dibuktikan dari berkas proyek—seperti jadwal rencana tanggal pasti, rincian biaya riil, pembagian tugas antaranggota, serta luaran HKI/video demo—ditandai dengan `[Perlu diisi manual]` agar tidak diisi dengan perkiraan.

---

## BAB I. PENDAHULUAN

### 1. Latar Belakang Proyek

Seblak Prasmanan menjalankan alur pemesanan yang melibatkan beberapa pihak sekaligus: pelanggan yang meracik pesanan sendiri, kasir yang memverifikasi pembayaran dan mencetak struk, serta pengelola yang mengatur katalog, stok, meja, karyawan, dan laporan omzet. Sebelum proyek ini dibangun, dokumentasi dan sisa berkas di `_legacy_php/` menunjukkan bahwa proses masih ditangani oleh skrip PHP native terpisah. Pemisahan antara data master, reservasi stok, dan pembukuan tidak terpusat, sehingga perubahan harga atau nama item berisiko mengubah angka pada transaksi yang sudah selesai.

Proyek ini mengumpulkan seluruh alur tersebut ke dalam satu aplikasi web berbasis Laravel 13, Inertia.js 3, React 19, Bootstrap 5, dan MySQL/MariaDB. Arsitektur yang dipilih memisahkan empat lapisan yang sebelumnya sering tercampur: antarmuka pelanggan (`/`, `/mulai`, `/menu`, `/checkout`, halaman QRIS, `/sukses/{kode}`), antarmuka kasir dan manajemen (`/kasir`, `/omzet`, `/menu-terlaris`, `/stok`, `/qr`, `/owner/*`), lapisan aturan bisnis pada controller dan `app/Support`/`app/Services`, serta skema data yang menyimpan snapshot transaksi secara tersendiri dari data master. Seluruh antarmuka, pesan validasi, dan halaman kesalahan memakai bahasa Indonesia (`config/app.php`, `lang/id/`).

Riwayat git memperlihatkan pekerjaan berlangsung dari 21 September 2026 hingga 30 Desember 2026 dalam 19 commit pada cabang `main`, dengan dua nama penulis (`Feriawan Dwi Prasetyo` dan `feriawandwip-svg`). Komit awal `9a682eb` memuat proyek dasar, kemudian pekerjaan berlanjut pada desain antarmuka, pengelolaan stok, dasbor kasir, pelaporan, hingga penambahan QRIS, data resign karyawan, dan struk pada komit terakhir `b7a9303`. Di luar riwayat yang sudah di-commit, terdapat perubahan lanjutan pada pohon kerja yang menambahkan master `jenis_kuah`, pengelolaan `level_pedas`, kolom nominal pembayaran, serta perbaikan halaman `/checkout`; seluruh berkas ini sudah dibahas dalam laporan ini sebagai bagian dari hasil yang berjalan.

### 2. Rumusan Masalah

Berdasarkan kondisi yang diamati pada kode dan data proyek, beberapa masalah yang harus diselesaikan adalah:

1. **Alur pemesanan multiperson dan racikan yang kompleks.** Satu pesanan dapat berisi beberapa orang dengan kuah, jenis seblak, level pedas, catatan, dan topping yang berbeda-beda. Perhitungan harga tidak boleh dipercayakan kepada browser karena harga dan stok dapat berubah saat pelanggan masih menyusun keranjang.
2. **Konsistensi stok saat permintaan bersamaan.** Pemotongan stok, sunting pesanan, dan pembatalan harus berjalan atomik agar dua pelanggan yang memesan item terakhir tidak sama-sama berhasil, dan stok yang dikembalikan tidak terhitung dua kali.
3. **Integritas riwayat transaksi.** Perubahan pada master kategori, menu, kuah, level pedas, maupun data karyawan tidak boleh mengubah nominal omzet dan rincian racikan pada transaksi lama.
4. **Pembagian hak akses yang jelas.** Kasir, admin, dan pelanggan memakai jalur masuk dan batas wewenang yang berbeda; endpoint admin tidak boleh dapat diakses oleh peran yang lebih rendah maupun oleh sesi yang sudah dicabut.
5. **Pembayaran QRIS tanpa gateway.** Gambar QRIS statis dikelola admin, sedangkan penentuan status lunas tetap berada di tangan kasir. Halaman tunggu pelanggan perlu memantau status tanpa mengubah kontrak respons yang sudah dipakai.
6. **Kestabilan antarmuka pada data master yang belum terisi.** Halaman `/menu` dan `/checkout` harus tetap dapat dirender ketika tabel master kosong atau seluruh data master dinonaktifkan, sebagaimana terjadi pada perbaikan `ReferenceError` di `Checkout.jsx`.

### 3. Tujuan Proyek

Tujuan yang dirumuskan dari masalah tersebut adalah:

- Membangun alur pemesanan mandiri dari pemindaian QR meja atau pilihan bawa pulang hingga penerbitan kode pesanan `SBL-YYYYMMDD-XXXX`, dengan perhitungan ulang harga di sisi server.
- Menyediakan dasbor kasir untuk menyetujui pembayaran tunai maupun QRIS, membatalkan pesanan, menandai pesanan disajikan, dan mencetak struk, baik gabungan maupun per orang.
- Menyatukan perhitungan omzet dan peringkat menu terlaris pada satu sumber agregasi (`app/Support/OmzetReport.php`) yang hanya menghitung transaksi lunas bukan batal.
- Menyediakan pengelolaan master kategori, item menu, kuah, jenis kuah, level pedas, meja, bagian, karyawan, dan gambar QRIS dengan proteksi terhadap penghapusan data yang masih dipakai transaksi.
- Menjaga keamanan melalui validasi server, otorisasi berlapis, pembatasan laju permintaan, pencatatan audit, dan pengujian otomatis yang dapat dijalankan tanpa menyentuh database produksi.
- Menghasilkan dokumentasi proyek yang dapat dipertanggungjawabkan secara akademis sekaligus bahan deskripsi sistem untuk luaran HKI.

### 4. Manfaat Proyek

Bagi pelanggan, alur pemesanan menjadi lebih jelas karena pilihan meja, jumlah orang, kuah, jenis seblak, level pedas, dan catatan dikumpulkan sebelum pesanan dikirim; pesanan masih dapat diubah selama berstatus `pending/baru`. Bagi kasir, pemisahan pesanan menunggu, lunas, dan batal disertai detail racikan per orang memperlancar verifikasi pembayaran dan pencetakan struk. Bagi pengelola, rekap harian dan bulanan, peringkat menu terlaris, serta riwayat persetujuan dan sistem memberi dasar yang dapat ditelusuri saat terjadi selisih kas.

Dari sisi rekayasa perangkat lunak, proyek ini menghasilkan pola migrasi idempoten yang aman diterapkan pada database yang sudah berisi data lama, transaksi dengan kunci baris untuk mencegah pemrosesan ganda, serta 113 pengujian otomatis yang berjalan di SQLite dalam memori. Pemisahan kontrak JSON juga memudahkan pengembangan klien lain tanpa mengubah endpoint yang sudah dipakai halaman yang ada.

---

## BAB II. PERENCANAAN PROYEK

### 1. Deskripsi dan Ruang Lingkup Proyek

Aplikasi ini mencakup dua sisi utama. **Sisi pelanggan** terdiri dari halaman awal (`/`), pendaftaran profil dan konteks pesanan (`POST /mulai`), penyusunan keranjang multiperson (`/menu`), konfirmasi dan pemilihan metode bayar (`/checkout`), pengiriman pesanan (`POST /pesan`), halaman tunggu QRIS (`/pesanan/{kode}/qris`), pemeriksaan status (`GET /pesanan/{kode}/status`), pembatalan QRIS, perubahan ke tunai, dan halaman keberhasilan (`/sukses/{kode}`). Katalog diperbarui berkala oleh klien melalui `GET /api/menu` memakai header `X-Sbl-Poll` dan `X-Sbl-Versi`.

**Sisi staf** terdiri dari login dan ganti kata sandi (`/login`, `/password`), dasbor kasir (`/kasir`), omzet (`/omzet`), menu terlaris (`/menu-terlaris`), stok (`/stok`), QR meja (`/qr`), serta tiga halaman khusus admin: riwayat (`/owner/history`), karyawan (`/owner/karyawan`), dan pengelolaan QRIS (`/owner/qris`). Terdapat pula `POST /api/telemetry` untuk telemetri sisi klien yang bersifat opt-in dan perintah `php artisan seblak:telemetry-export`.

Ruang lingkup dibatasi pada aplikasi web lokal yang memakai gambar QRIS statis, bukan integrasi gateway pembayaran; tidak ada modul dapur aktif pada rilis ini. Peran login yang dikenali sistem hanya `kasir` dan `admin` (`pemilik` dari data lama dinormalisasi menjadi `admin`). Kata `Dapur` tetap ada sebagai nama bagian pada master `bagian` dan sebagai tabel peninggalan pada migrasi awal, tetapi tidak memiliki route maupun controller aktif.

### 2. Identifikasi Kebutuhan Proyek

Kebutuhan dirumuskan menjadi empat kelompok berikut.

**Kebutuhan fungsional pelanggan**

| Kebutuhan | Implementasi dalam kode |
|---|---|
| Masuk via QR meja atau bawa pulang | `CustomerController::index`, `terapkanScan`; kunci sesi `sbl_qr`, `sbl_tipe_locked`, `sbl_meja_locked` |
| Data pemesan dan jumlah orang (maks. 10) | `CustomerProfileForm.jsx`, `CustomerController::start`, `MAKS_ORANG = 10` |
| Racikan per orang: kuah, jenis seblak, level pedas, catatan, item | `Customer/Menu.jsx`, `StoreOrderRequest`, `pesanan_racikan`, `pesanan_detail` |
| Pilihan bayar tunai atau QRIS | `Customer/Checkout.jsx`, `metode_bayar`, `qris_kasir.aktif` |
| Ubah pesanan selama belum diproses | `CustomerController::storeOrder` jalur `edit_kode`, cek `pending` + `baru` |
| Pantau status QRIS dan batalkan / ubah ke tunai | `/pesanan/{kode}/status`, `/batal-qris`, `/ubah-ke-tunai` |

**Kebutuhan fungsional staf**

| Kebutuhan | Implementasi dalam kode |
|---|---|
| Login, multi-role dalam satu sesi, ganti sandi | `StaffAuthController`, `StaffAuth`, `sbl_staf_peran`, `STRICT_SESSION_CHECK` |
| Verifikasi lunas, batal, disajikan, cetak struk | `KasirController::confirmPaid/cancel/finish`, `Staff/Kasir.jsx` |
| Omzet dan menu terlaris | `OmzetReport`, `OmzetController`, `MenuTerlarisController` |
| CRUD kategori, menu, kuah, jenis kuah, level pedas | `StokController`, `MasterMenuController`, tab internal di `Staff/Stok.jsx` |
| Buat, sunting, aktifkan, hapus QR meja | `QrController`, tab `QR Meja` dan `Daftar Meja` di `Staff/Qr.jsx` |
| Kelola bagian, karyawan, dan gambar QRIS | `OwnerKaryawanController`, `QrisKasirController`, `OwnerHistoryController` |

**Kebutuhan nonfungsional**

- **Atomisitas dan idempotensi:** `DB::transaction` + `lockForUpdate()` pada `MenuItem` dan `Pesanan`; respons 409 JSON untuk `stok_habis`, `item_habis`, `qr_lock_conflict`, `konflik_transaksi`, dan `already_processed`.
- **Snapshot historis:** `pesanan.nama_pelanggan`, `no_meja`, `approved_by_*`, `pesanan_detail.nama_barang/harga_satuan/subtotal`, serta kolom `harga_jenis_kuah` dan `jumlah_bayar`/`kembalian` pada `pesanan` dan `pesanan_racikan`.
- **Keamanan:** `staff.auth` di `bootstrap/app.php`, `StaffAccess::authorize` di controller, FormRequest (`StoreOrderRequest`, `LoginRequest`, `KaryawanRequest`, `ReorderKategoriRequest`), rate limit di `AppServiceProvider`, dan `AuditLog` ke `riwayat_sistem`.
- **Kompatibilitas migrasi:** 23 berkas migrasi dengan penjagaan `Schema::hasTable`/`Schema::hasColumn`, sebagian besar `down()` sengaja tidak merusak data.
- **Pengujian:** 20 berkas tes, 113 tes / 2.215 assertion lulus dengan SQLite `:memory:` (`phpunit.xml`).

**Kebutuhan data utama** (19 tabel domain dan pendukung): `kategori`, `menu_item`, `kuah`, `jenis_kuah`, `level_pedas`, `meja`, `kasir`, `pengguna`, `bagian`, `dapur` (legacy), `pelanggan`, `pesanan`, `pesanan_racikan`, `pesanan_detail`, `pesanan_log`, `qris_kasir`, `riwayat_sistem`, ditambah tabel bawaan Laravel `users`, `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `password_reset_tokens`.

### 3. Pembagian Tugas dan Tanggung Jawab Tim

`[Perlu diisi manual: nama anggota, NIM, peran formal dalam tim, dan rincian tugas tiap orang]`

Berdasarkan artefak yang tersedia, riwayat git mencatat dua identitas penulis: `Feriawan Dwi Prasetyo` pada komit awal `9a682eb` (21 September 2026) dan `feriawandwip-svg` pada 18 komit berikutnya (2 Desember–30 Desember 2026). Pembagian kerja fungsional menurut area kode dapat dipetakan sebagai berikut apabila diselaraskan dengan struktur tim yang sesungguhnya:

- Perancangan skema, migrasi, dan seeder: `database/migrations/`, `database/seeders/`.
- Backend pelanggan dan transaksi: `CustomerController.php`, `StoreOrderRequest.php`, `MenuKatalog.php`.
- Backend operasional staf dan otorisasi: `StaffAuthController.php`, `StaffAuth.php`, `StaffAccess.php`, `KasirController.php`, `OmzetReport.php`.
- Backend master dan manajemen: `StokController.php`, `MasterMenuController.php`, `QrController.php`, `Owner*.php`, `QrisKasirController.php`.
- Antarmuka: `resources/js/Pages/Customer/`, `resources/js/Pages/Staff/`, `resources/js/Layouts/`, `resources/css/app.css`.
- Pengujian dan dokumentasi: `tests/`, `README.md`, `docs/`.

### 4. Jadwal Pelaksanaan Proyek (Gantt Chart)

Rencana jadwal resmi, durasi per paket kerja, dan penanggung jawab jadwal: `[Perlu diisi manual]`.

Sebagai gambaran kronologis yang **benar-benar tercatat di git** (bukan rencana), urutan pengerjaan adalah:

| Periode (tanggal commit) | Komit | Kegiatan yang tercatat |
|---|---|---|
| 21 Sep 2026 | `9a682eb` | Inisialisasi proyek Tugas Proyek TIK |
| 2 Des 2026 | `6f475a1`, `e49eb43` | Unggah berkas awal, bahasa Indonesia, keranjang, tema merah |
| 12 Des 2026 | `73d6b8f`, `a8de6a3`, `b1d4c1c` | Menu 6 kategori, tab sticky, placeholder foto, desain ulang racikan dan level pedas |
| 13 Des 2026 | `e7f8332`, `219c9c7`, `65198cb`, `b73c60c` | Dasbor kasir, halaman omzet, menu terlaris, bar navigasi kategori stok |
| 14 Des 2026 | `7425cc0`, `e8c3340` | Stok awal dari halaman stok, sesi peran kasir/dapur aktif bersamaan |
| 15 Des 2026 | `35f3219`, `a69e05d` | CRUD QR meja, notifikasi logout, navigasi dasbor, pemindahan omzet ke fitur terpisah |
| 16–27 Des 2026 | `79ce814`, `cb394db`, `00e641a`, `941e0d2` | Penyesuaian lanjutan dan penyatuan perubahan |
| 30 Des 2026 | `b7a9303` | Pembaruan fitur QRIS, resign, dan struk |

Representasi Gantt dalam bentuk tabel mingguan atau diagram batang: `[Perlu diisi manual: baris paket kerja × kolom minggu/tanggal rencana]`.

### 5. Estimasi Biaya dan Sumber Daya

Estimasi biaya rencana, biaya riil, dan sumber dana: `[Perlu diisi manual]`.

Sumber daya yang teridentifikasi dari konfigurasi proyek bersifat teknis dan dapat dipastikan:

| Jenis | Spesifikasi yang tercatat di proyek |
|---|---|
| Bahasa dan runtime | PHP `^8.3`, Node.js + npm |
| Kerangka backend | Laravel `^13.17`, Inertia.js `^3.8` |
| Antarmuka | React 19, Bootstrap 5, Bootstrap Icons, Chart.js, Vite |
| Basis data | MySQL/MariaDB (`seblak_db` pada `.env`); SQLite `:memory:` untuk pengujian |
| Penyimpanan berkas | `public/uploads/menu`, `public/uploads/kuah`, `public/uploads/qris`; log di `storage/logs/` |
| Perangkat pengembangan | `[Perlu diisi manual: spesifikasi komputer, perangkat uji ponsel/meja, printer struk]` |
| Lisensi aset | Foto contoh di `public/images/` berasal dari Wikimedia Commons dengan rincian pada `public/images/CREDITS.md` |

Biaya lisensi perangkat lunak untuk tumpukan di atas tidak tercatat dalam repositori; seluruh komponen yang dipakai adalah paket sumber terbuka. `[Perlu diisi manual: biaya hosting/server, domain, printer, kertas struk, dan tenaga kerja bila diperlukan]`

---

## BAB III. PELAKSANAAN PROYEK

### 1. Tahapan Pelaksanaan Proyek

Pelaksanaan dapat dibaca kembali dari urutan perubahan kode dan migrasi menjadi lima tahapan:

1. **Fondasi data dan autentikasi.** Migrasi `2026_11_24_160242_create_seblak_tables.php` membentuk tabel domain awal (`kategori`, `menu_item`, `kuah`, `level_pedas`, `meja`, `kasir`, `pengguna`, `pelanggan`, `pesanan`, `pesanan_detail`, `pesanan_log`). `SeblakSeeder` mengisi master tanpa menghapus data lama. `StaffAuthController` dan `StaffAuth` menerapkan login berbasis `pengguna` dan `kasir` dengan normalisasi `pemilik` ke `admin`.
2. **Antarmuka pelanggan dan transaksi inti.** Halaman `/`, `/menu`, `/checkout` dibangun dengan keranjang lokal, racikan per orang, dan tab kategori sticky. `CustomerController::storeOrder` memusatkan validasi stok, pemotongan stok, dan penulisan `pesanan`/`pesanan_racikan`/`pesanan_detail`/`pesanan_log` dalam satu transaksi dengan `lockForUpdate()`. Migrasi `2026_12_14_000001_add_multi_person_to_orders.php` menambah tabel `pesanan_racikan`.
3. **Operasional kasir, analitik, dan stok.** `KasirController`, `OmzetController`, `MenuTerlarisController`, `StokController`, dan `OmzetReport` menghadirkan dasbor kasir, rekap omzet, peringkat item terlaris, serta CRUD kategori/menu/kuah/meja. Kunci baris dipakai pada konfirmasi lunas, pembatalan, dan penyelesaian pesanan agar aksi ganda tidak menggandakan omzet.
4. **Pengelolaan staf dan QR meja.** Migrasi `2026_12_20_071947_add_owner_management_fields.php` menambah `bagian`, `riwayat_sistem`, dan kolom persetujuan; `2026_12_26_000000_allow_non_kasir_karyawan_without_login.php` mengizinkan karyawan non-Kasir tanpa kredensial login; `2026_12_29_030244_add_resign_fields_to_kasir_table.php` menambah tanggal dan alasan resign. `QrController` mengelola meja dan URL QR `/menu?meja={nomor}` serta `/menu?tipe=takeaway`.
5. **QRIS, master racikan, dan stabilisasi akhir.** Migrasi `2026_12_28_000000_add_qris_kasir_and_widen_metode_bayar.php` menambah `qris_kasir` dan metode `qris`; `QrisKasirController` mengelola satu gambar QRIS aktif; `Customer/Qris.jsx` memantau `/pesanan/{kode}/status` setiap 4 detik. Empat migrasi `2026_12_30_00000*` menambah `jenis_kuah`, kolom pengelolaan `level_pedas`, nominal `jumlah_bayar`/`kembalian`, dan `harga_jenis_kuah` pada tabel transaksi. `MasterMenuController` menyediakan CRUD master baru, dan perbaikan terakhir pada `Checkout.jsx` menghilangkan `ReferenceError` akibat props yang tidak di-destructure.

### 2. Dokumentasi Kegiatan Proyek

Sumber dokumentasi yang ada di repositori:

- `README.md`: prasyarat, langkah pemasangan, akun seeder, penjelasan fitur, keamanan, telemetri, dan skenario uji manual. Perlu diselaraskan kembali dengan rilis saat ini (lihat Bab IV.3).
- `AGENTS.md` dan `CLAUDE.md`: petunjuk pengembangan dan konteks aplikasi untuk agen/penjelajah kode.
- `public/images/CREDITS.md`: daftar kredit dan lisensi foto contoh dari Wikimedia Commons.
- `mockups/`: berkas tangkapan layar antarmuka untuk kasir, menu, omzet, stok, dan QR dalam varian desktop maupun mobile.
- `_legacy_php/`: arsip aplikasi PHP native lama, tidak diregistrasi sebagai route aktif.
- `tests/`: 18 berkas feature test dan 1 berkas unit test sebagai dokumentasi perilaku yang dapat dieksekusi.
- Riwayat commit git: 19 commit dengan pesan yang sebagian besar berbahasa Indonesia dan dapat dipakai untuk menelusuri keputusan perubahan.

Dokumentasi rapat, notulen, kartu tugas, laporan mingguan, video demo, dan berkas pendukung HKI: `[Perlu diisi manual]`.

### 3. Hasil Pengerjaan Setiap Tahapan

| Tahapan | Keluaran yang dapat dibuktikan |
|---|---|
| Fondasi data | 23 migrasi seluruhnya berstatus `Ran` (`php artisan migrate:status`), 17 model Eloquent, `SeblakSeeder` idempoten, `SyntheticDataSeeder` terpisah dengan pengaman produksi |
| Pelanggan | 5 halaman Inertia (`Index`, `Menu`, `Checkout`, `Qris`, `Success`), `POST /pesan` mengembalikan 201/200 JSON dengan `redirect_url`, `GET /api/menu` dengan header anti-cache |
| Kasir dan analitik | 3 halaman `Staff/` (`Kasir`, `Omzet`, `MenuTerlaris`), `OmzetReport` sebagai satu sumber agregasi, struk cetak, auto-refresh 8 detik (kasir) dan 30 detik (omzet/menu terlaris) |
| Stok dan master | `Staff/Stok.jsx` dengan tab internal **Kategori Menu** (default), **Jenis Kuah**, **Level Pedas**; modal tambah Jenis Kuah/Level Pedas; `MasterMenuController` dengan proteksi kode/hapus terhadap transaksi |
| QR dan meja | `Staff/Qr.jsx` dengan tab **QR Meja** (tampilan QR) dan **Daftar Meja** (CRUD, generate 1–200 meja, edit, toggle aktif, cetak, hapus dengan proteksi transaksi) |
| Staf dan admin | 3 halaman `Staff/Owner/` (`History`, `Karyawan`, `Qris`), `sbl_staf_peran` untuk penyimpanan identitas per peran, pencabutan sesi saat akun dinonaktifkan/dihapus |
| Pengujian | 113 tes lulus, 2.215 assertion (`php artisan test --compact`), mencakup alur QRIS E2E, otorisasi, stok, resign, struk, dan regresi `/checkout` |

### 4. Kendala dan Solusi Selama Pelaksanaan

**Kendala 1 — Halaman `/checkout` kosong saat dibuka pelanggan.** Pemeriksaan bundel `public/build/assets/Checkout-*.js` menunjukkan `levelList` dan `jenisKuahList` dirujuk sebagai variabel bebas di dalam `useMemo`, bukan sebagai props yang di-destructure. Hal ini memicu `ReferenceError: levelList is not defined` pada render pertama. Solusinya: `Checkout.jsx` kini mendestructure kedua props tersebut beserta `levelMap`, `kuahList`, dan `katalogVersi`, lalu menyediakan `JENIS_FALLBACK` dan fallback `levelLabel`. Di sisi server, `CustomerController::levelPedasAktif()` dan `jenisKuahAktif()` memberi daftar bawaan bila master kosong atau seluruhnya nonaktif, dan `qrisAktif()` mendapat penjagaan `Schema::hasTable('qris_kasir')` setelah log historis pernah mencatat `Table 'seblak_db.qris_kasir' doesn't exist`.

**Kendala 2 — Migrasi pada database yang sudah berisi data.** Tabel dan kolom lama tidak boleh dihapus atau diganti nama. Seluruh migrasi baru memakai `Schema::hasTable`/`Schema::hasColumn`, menambah kolom nullable atau dengan nilai bawaan, mengisi data awal hanya saat tabel kosong, dan membiarkan `down()` tanpa aksi destruktif. Data master, nomor meja, dan riwayat transaksi lama tetap utuh.

**Kendala 3 — Penghapusan master dan meja yang masih dipakai transaksi.** `MasterMenuController` menolak perubahan `kode` dan penghapusan `jenis_kuah` atau `level_pedas` bila sudah muncul di `pesanan` atau `pesanan_racikan`. `QrController::destroy` menolak menghapus meja yang masih dirujuk `pesanan.no_meja` atau `pelanggan.id_meja` dan mengarahkan pengguna untuk menonaktifkannya. `OwnerKaryawanController::destroyBagian` dan `StokController::destroyKategori` menerapkan pola serupa.

**Kendala 4 — Omzet ganda akibat konfirmasi berulang.** `KasirController::confirmPaid` memakai `DB::transaction` dan `lockForUpdate()`, menolak pesanan yang bukan `pending`, serta menyimpan `jumlah_bayar` dan `kembalian` sekali saja. `OmzetReport::sah()` membatasi agregasi pada `status_pembayaran = lunas` dan `status_pesanan != batal`, sehingga pembatalan atau kembalian tidak menambah omzet.

**Kendala 5 — Akun karyawan non-Kasir yang tidak memerlukan login.** Karena tabel `kasir` merangkap sebagai daftar karyawan, `2026_12_26_000000_allow_non_kasir_karyawan_without_login.php` membuat `username` dan `password` nullable. `KaryawanRequest::isKasirBagian()` mewajibkan kredensial hanya untuk bagian bernama `Kasir`, sementara `StaffAuth::identitasMasihBerlaku()` menolak identitas yang tidak memiliki `username`.

**Kendala 6 — Keterbatasan ekstensi PHP di lingkungan uji.** Ekstensi GD tidak terpasang, sehingga unggahan foto pada pengujian memakai `UploadedFile::fake()->create(..., 'image/jpeg')` dan ekstensi `intl` yang pernah memicu `RuntimeException` pada pemformatan angka tidak lagi diandalkan pada jalur render aktif. `[Perlu diisi manual: kendala lapangan saat uji coba dengan pengguna nyata, bila ada]`

---

## BAB IV. HASIL DAN EVALUASI PROYEK

### 1. Hasil Akhir Proyek yang Dibangun

Aplikasi yang berjalan saat ini terdiri dari **67 route aplikasi** (di luar 6 route vendor/framework), **14 berkas controller**, **17 model**, **23 migrasi**, **3 seeder**, dan **15 halaman Inertia**. Ringkasan kemampuan yang benar-benar ada di kode:

- **Pemesanan pelanggan:** QR meja atau takeaway, hingga 10 orang per pesanan, racikan per orang dengan kuah (`kuah`), jenis seblak (`jenis_kuah`), level pedas (`level_pedas`), catatan per orang dan per item, pemotongan stok atomik, sunting pesanan `pending/baru`, pembayaran tunai atau QRIS, kode pesanan unik `SBL-YYYYMMDD-XXXX`.
- **QRIS:** satu gambar QRIS aktif dikelola admin di `/owner/qris`; pelanggan diarahkan ke `/pesanan/{kode}/qris`, memantau `/pesanan/{kode}/status` tiap 4 detik, dapat membatalkan (`/batal-qris`) atau beralih ke tunai (`/ubah-ke-tunai`); konfirmasi lunas tetap dilakukan kasir di `/kasir`.
- **Kasir:** filter status dan tipe, KPI harian/bulanan, detail racikan, konfirmasi lunas dengan `jumlah_bayar` dan `kembalian`, pembatalan dengan pengembalian stok, penandaan `disajikan`, cetak struk gabungan atau per racikan, auto-refresh 8 detik.
- **Laporan:** `/omzet` dengan filter periode `hari_ini`, `7_hari`, `30_hari`, `kustom`, pencarian, rekap harian/bulanan, dan grafik Chart.js; `/menu-terlaris` dengan peringkat item, kuah, dan level.
- **Master dan operasional:** `/stok` mengelola kategori, item menu (stok `null` = tanpa batas, `0` = tidak tersedia), kuah, `jenis_kuah`, dan `level_pedas` lewat tab internal; `/qr` memisahkan tampilan QR meja dan pengelolaan Daftar Meja; `/owner/karyawan` mengelola `bagian`, data karyawan, tanggal dan alasan resign, serta hak login kasir; `/owner/history` menampilkan riwayat persetujuan dan `riwayat_sistem`.
- **Keamanan dan observabilitas:** middleware `staff.auth`, `StaffAccess`, lima rate limiter, `AuditLog`, telemetri opt-in ke `storage/logs/telemetry.log` dengan perintah ekspor `seblak:telemetry-export`, serta halaman kesalahan khusus 403/404/419/429/500/503 berbahasa Indonesia.

Kontrak JSON yang dipertahankan mencakup `GET /api/menu` (`{kategori, menuFlat, versi}`), `POST /api/telemetry`, `POST /pesan` (`{ok, metode_bayar, kode, total, redirect_url, status_url}`), `GET /pesanan/{kode}/status` (`{ok, kode, status_pembayaran, status_pesanan, metode_bayar, redirect_url, updated_at}`), `POST /pesanan/{kode}/batal-qris`, dan `POST /pesanan/{kode}/ubah-ke-tunai`. Respons 401/403/404/409 bersih diformat JSON untuk permintaan `expectsJson()` atau `api/*`.

### 2. Dokumentasi Produk atau Sistem

**Identitas sistem:** Aplikasi Pemesanan Seblak Prasmanan, berbasis web, bahasa antarmuka Indonesia, tema merah cabai dengan variabel CSS terpusat di `resources/css/app.css` dan terpisahnya palet pelanggan (`--sp-*`) serta staf (`--sb-*`).

**Peta halaman utama:**

| Route | Peran | Fungsi |
|---|---|---|
| `/`, `/mulai`, `/menu`, `/checkout`, `/pesanan/{kode}/qris`, `/sukses/{kode}` | Publik | Alur pemesanan dan status QRIS |
| `/login`, `/logout`, `/password` | Staf | Autentikasi dan ganti kata sandi |
| `/kasir` | `kasir`, `admin` | Verifikasi pembayaran dan struk |
| `/omzet`, `/menu-terlaris` | `kasir`, `admin` | Laporan omzet dan peringkat menu |
| `/stok`, `/qr` | `kasir`, `admin` | Master menu/racikan dan QR meja |
| `/owner/history`, `/owner/karyawan`, `/owner/qris` | `admin` | Riwayat, kepegawaian, dan gambar QRIS |
| `/api/menu`, `/api/telemetry` | Publik | Katalog JSON dan telemetri |

**Alur data inti:** `terapkanScan` → `start` (sesi pelanggan) → `Menu.jsx` (keranjang `seblak_cart`) → `checkout` (harga dihitung ulang dari `menuFlat`, `levelMap`, `jenisKuahList`) → `POST /pesan` (transaksi + `lockForUpdate`) → `redirect_url` (tunai ke `/sukses/{kode}`, QRIS ke `/pesanan/{kode}/qris`) → `KasirController::confirmPaid` (transaksi + snapshot `approved_by_*`) → `OmzetReport` (agregasi transaksi lunas).

**Bukti visual:** `mockups/` memuat tangkapan layar menu, kasir, struk, omzet, stok, dan QR pada ukuran desktop dan mobile. Dokumentasi foto produk dan kredit aset: `public/images/CREDITS.md`. Berkas video demo dan sertifikat/HKI: `[Perlu diisi manual]`.

### 3. Kesesuaian Hasil dengan Perencanaan

Kebutuhan fungsional inti yang dirumuskan di Bab II.2 terpenuhi di kode dan diuji oleh 113 tes otomatis. Seluruh route, tabel, dan peran yang disebut dalam laporan ini berasal dari berkas aktif, bukan dari `README.md` lama.

Terdapat satu ketidaksesuaian dokumentasi yang perlu ditindaklanjuti: `README.md` masih menyebut peran login `dapur` dan `pemilik`, akun `dapur`/`pemilik`, serta enam kategori kode `KRP, ACI, FRZ, PRT, SYR, MNM` dengan 36 item. Kode aktif hanya mengenali `kasir` dan `admin` (normalisasi `pemilik → admin`), tidak memiliki route dapur, dan `SeblakSeeder` memakai kode kategori `SYR, KRP, JMR, PRT, FRZ, TLR` dengan 28 item aktif. Selain itu, `qris_dibayar_pada` dan `qris_referensi` sudah ada di skema tetapi belum ditulis controller mana pun; yang ditulis saat konfirmasi lunas adalah `qris_dikonfirmasi_pada`. Perubahan pada pohon kerja yang belum di-commit juga perlu disinkronkan ke riwayat versi resmi agar hasil akhir dan riwayat git tidak berbeda.

### 4. Evaluasi Waktu, Biaya, dan Kualitas Proyek

**Waktu.** Riwayat git mencatat rentang 21 September–30 Desember 2026 dengan konsentrasi komit pada 12–15 Desember (antarmuka dan dasbor) serta 30 Desember (QRIS, resign, struk). Evaluasi terhadap ketepatan jadwal rencana: `[Perlu diisi manual: bandingkan dengan baseline jadwal dan catatan keterlambatan]`.

**Biaya.** Realisasi biaya dibandingkan dengan anggaran: `[Perlu diisi manual]`. Tidak ada catatan biaya dalam repositori.

**Kualitas.** Indikator yang terukur dari kode:

- `php artisan test --compact`: **113 lulus, 0 gagal, 2.215 assertion**, berjalan sekitar 14 detik pada SQLite dalam memori.
- Cakupan pengujian mencakup multi-person order (`MultiPersonOrderTest`, 20 tes), hardening keamanan (`BackendHardeningTest`, 13 tes), karyawan admin (`AdminKaryawanTest`, 12 tes), alur pesanan (`OrderFlowTest`, 12 tes), omzet (`OmzetPageTest`, 8 tes), sesi staf (`StaffSessionTest`, 7 tes), metode bayar (`PaymentMethodTest`, 6 tes), stok/menu (`StokMenuTest`, 6 tes), master menu dan regresi `/checkout` (`MasterMenuStokPembayaranTest`, 6 tes), serta E2E QRIS/resign/struk (`QrisResignStrukE2ETest`, 3 tes).
- `npm run build` dan pemeriksaan sintaks PHP (`php -l`) bersih; `view:clear`, `route:clear`, dan `config:clear` dijalankan setelah perubahan terakhir.
- Uji HTTP manual terhadap `seblak_db` untuk `GET /checkout` menghasilkan status 200 pada konteks `dine-in/meja 1` maupun `takeaway`, dengan komponen Inertia `Customer/Checkout` dan props lengkap (`jenisKuahList`, `levelList`, `menuFlat`, `qrisAktif`).
- Catatan keterbatasan lingkungan: pada saat audit data layer, koneksi MySQL `127.0.0.1:3306` dari proses CLI tidak dapat dijangkau, sehingga inventarisasi kolom live bergantung pada `migrate:status` (23 migrasi `Ran`) serta definisi migrasi dan model; uji HTTP `/checkout` sebelumnya berhasil dijalankan pada database yang sama saat layanan tersedia.

### 5. Evaluasi Kinerja Tim

Penilaian kinerja individu, kehadiran, dan kontribusi per anggota: `[Perlu diisi manual]`.

Yang dapat dipastikan dari artefak proyek adalah kontinuitas pengembangan: 19 commit tersebar dari September hingga Desember 2026 dengan pesan yang merangkum tiap paket fitur, keberadaan 20 berkas pengujian yang ikut dipelihara, serta penyelesaian kendala lapangan seperti blank screen `/checkout` dan proteksi data historis tanpa menjalankan `migrate:fresh`/`migrate:reset` pada database yang berisi transaksi.

---

## BAB V. PENUTUP

### 1. Kesimpulan

Aplikasi Pemesanan Seblak Prasmanan telah terbangun sebagai satu sistem web yang menghubungkan pemesanan mandiri pelanggan, verifikasi kasir, pembayaran QRIS, pengelolaan master dan stok, kepegawaian, serta pelaporan omzet dan menu terlaris. Seluruh alur transaksi bertumpu pada `DB::transaction` dan `lockForUpdate()` dengan snapshot data historis, sehingga perubahan master tidak mengubah catatan penjualan lama dan permintaan bersamaan tidak memotong stok dua kali. Otorisasi berlapis membatasi `kasir` dan `admin` pada route yang sesuai, sedangkan pelanggan hanya mengakses jalur pemesanan dan status pesanannya sendiri.

Dari sisi pengujian, 113 tes otomatis lulus dengan 2.215 assertion, dan perbaikan terakhir pada `/checkout` menghilangkan kesalahan render yang sempat membuat halaman kosong. Dengan pembaruan dokumentasi `README.md`, sinkronisasi commit yang masih berada di pohon kerja, serta pengisian data administratif yang ditandai `[Perlu diisi manual]`, laporan ini dapat menjadi bagian dari luaran akademik mata kuliah Manajemen Proyek sekaligus bahan deskripsi sistem HKI.

### 2. Saran Pengembangan

1. **Menyelaraskan dokumentasi dengan rilis aktif.** Perbarui `README.md` agar tidak lagi mencantumkan peran `dapur`/`pemilik`, akun demo keduanya, dan kode kategori lama; cantumkan tab `/stok`, tab `/qr`, master `jenis_kuah`/`level_pedas`, dan alur `/pesanan/{kode}/qris`.
2. **Melengkapi kolom pelacakan QRIS.** `pesanan.qris_dibayar_pada` dan `pesanan.qris_referensi` tersedia di skema namun belum diisi; apabila suatu saat integrasi gateway atau pencatatan referensi pembayaran diperlukan, alur penulisannya dapat ditambahkan tanpa mengubah kontrak JSON yang sudah ada.
3. **Menambah pengujian antarmuka.** Pengujian yang ada berfokus pada lapisan HTTP, otorisasi, dan data; uji render komponen React untuk tab `/stok`, tab `/qr`, dan `/checkout` dapat mencegah regresi seperti `ReferenceError`props tak terdefinisi.
4. **Memisahkan data transaksi dari tabel karyawan dalam jangka panjang.** Penggunaan tabel `kasir` sebagai daftar karyawan sekaligus akun login saat ini sudah dijaga oleh kolom `username`/`password` nullable dan validasi bagian, tetapi pemisahan entitas `karyawan` dan `akun` akan mempermudah penambahan peran lain.
5. **Meninjau ulang modul dapur.** Tabel `dapur` dan kolom `pesanan.id_dapur` masih ada sebagai warisan migrasi awal. Apabila antrean dapur akan diaktifkan kembali, sebaiknya dirancang sebagai modul tersendiri dengan route dan pengujian khusus, bukan menghidupkan berkas di `_legacy_php/`.
6. **Melengkapi berkas luaran.** Isi placeholder jadwal Gantt, estimasi biaya, pembagian tugas, identitas tim, video demo, dan berkas HKI sesuai kebutuhan pengumpulan. `[Perlu diisi manual]`

---

## Deskripsi Sistem untuk HKI

**Judul sistem:** Aplikasi Pemesanan dan Pengelolaan Penjualan Seblak Prasmanan Berbasis Web  
**Kategori:** Perangkat lunak aplikasi web (manajemen pemesanan, kasir, dan inventaris)  
**Bahasa pemrograman dan teknologi:** PHP 8.3+, Laravel 13, Inertia.js 3, React 19, Bootstrap 5, JavaScript/JSX, CSS, MySQL/MariaDB, Vite  
**Lisensi aset pendukung:** Foto contoh dari Wikimedia Commons dengan kredit pada `public/images/CREDITS.md`; komponen pihak ketiga bersumber terbuka

**Ringkasan sistem:** Sistem ini mengelola siklus pemesanan Seblak Prasmanan dari pemindaian kode QR meja atau pilihan bawa pulang hingga pelunasan dan pelaporan. Pelanggan menentukan konteks pesanan (meja atau takeaway, nama panggilan, hingga 10 orang), menyusun racikan per orang yang terdiri atas kuah, jenis seblak, level pedas, catatan, serta item dan topping dengan jumlah tertentu, lalu memilih pembayaran tunai atau QRIS. Harga dihitung ulang di server dan stok dipotong dalam satu transaksi basis data berkunci agar tidak terjadi pemesanan ganda atas stok terakhir. Setiap pesanan memperoleh kode unik `SBL-YYYYMMDD-XXXX` dan dapat disunting selama berstatus `pending/baru`.

Kasir memeriksa daftar pesanan, detail racikan per orang, dan nominal pembayaran, kemudian menyetujui pelunasan untuk tunai maupun QRIS, membatalkan pesanan dengan pengembalian stok, menandai pesanan disajikan, serta mencetak struk gabungan atau per orang. Untuk pembayaran QRIS, sistem menampilkan gambar QRIS statis yang dikelola admin dan menyediakan halaman tunggu dengan pemantauan status berkala; keputusan lunas tetap berada pada konfirmasi kasir. Pengelola mengatur kategori, item menu, kuah, jenis kuah, level pedas, meja dan URL QR-nya, bagian dan data karyawan beserta masa resign, riwayat persetujuan dan log sistem, serta laporan omzet harian/bulanan dan peringkat menu terlaris yang hanya menghitung transaksi lunas bukan batal.

**Keunggulan teknis:** (1) migrasi idempoten yang dapat diterapkan pada basis data yang sudah berisi data lama tanpa penghapusan tabel; (2) penyimpanan snapshot harga, nama item, racikan, dan identitas penyetuju pada tabel transaksi sehingga perubahan master tidak mengubah riwayat omzet; (3) otorisasi berlapis dengan validasi identitas sesi ke basis data, pembatasan laju permintaan, dan pencatatan audit; (4) kontrak JSON yang stabil untuk katalog, pengiriman pesanan, dan pemantauan QRIS; (5) 113 pengujian otomatis yang berjalan terisolasi pada SQLite dalam memori.

**Berkas pendukung luaran HKI:** `[Perlu diisi manual: dokumen permohonan, surat pernyataan kepemilikan, kode sumber final yang di-commit,/video demo, dan tangkapan layar terpilih dari folder mockups/]`
