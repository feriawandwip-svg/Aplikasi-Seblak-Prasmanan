<?php

session_start();

require __DIR__.'/../includes/db.php';
require __DIR__.'/../includes/auth.php';

$staf = wajib_role(['kasir', 'admin', 'pemilik']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ../stok.php');
    exit;
}

function kilat(string $tipe, string $teks): void
{
    $_SESSION['sbl_flash'] = ['tipe' => $tipe, 'teks' => $teks];
}

function balik(): void
{
    header('Location: ../stok.php');
    exit;
}

$aksi = (string) ($_POST['aksi'] ?? '');

$aksi_akun = in_array($aksi, ['akun_kasir_simpan', 'akun_kasir_hapus', 'akun_dapur_simpan', 'akun_dapur_hapus'], true);

if (baca_saja()) {
    kilat('err', 'Akun pemilik hanya dapat melihat data, tidak dapat melakukan perubahan.');
    balik();
}
if ($aksi_akun && $staf['role'] !== 'admin') {
    kilat('err', 'Hanya admin yang dapat mengelola akun kasir dan dapur.');
    balik();
}

try {
    switch ($aksi) {
        case 'toggle':
            $id = (int) ($_POST['id'] ?? 0);
            $nilai = isset($_POST['nilai']) ? (int) $_POST['nilai'] : -1;
            $entitas = (string) ($_POST['entitas'] ?? 'menu');
            $tabel = ['menu' => 'menu_item', 'kuah' => 'kuah', 'meja' => 'meja'][$entitas] ?? 'menu_item';
            if ($id > 0 && in_array($nilai, [0, 1], true)) {
                $stmt = $pdo->prepare("UPDATE {$tabel} SET aktif = :nilai WHERE id = :id");
                $stmt->execute([':nilai' => $nilai, ':id' => $id]);
            }
            break;

        case 'menu_simpan':
            $id = (int) ($_POST['id'] ?? 0);
            $nama = trim((string) ($_POST['nama'] ?? ''));
            $id_kategori = (int) ($_POST['id_kategori'] ?? 0);
            $harga = (float) ($_POST['harga_satuan'] ?? 0);
            $aktif = ((int) ($_POST['aktif'] ?? 0) === 1) ? 1 : 0;

            if ($nama === '' || mb_strlen($nama) > 100) {
                kilat('err', 'Nama menu wajib diisi (maksimal 100 karakter).');
                balik();
            }
            if ($harga < 0) {
                $harga = 0;
            }

            $cek = $pdo->prepare('SELECT COUNT(*) FROM kategori WHERE id = :id');
            $cek->execute([':id' => $id_kategori]);
            if ((int) $cek->fetchColumn() === 0) {
                kilat('err', 'Kategori tidak valid.');
                balik();
            }

            if ($id > 0) {
                $stmt = $pdo->prepare(
                    'UPDATE menu_item SET nama = :nama, id_kategori = :kat, harga_satuan = :harga, aktif = :aktif
                     WHERE id = :id'
                );
                $stmt->execute([':nama' => $nama, ':kat' => $id_kategori, ':harga' => $harga, ':aktif' => $aktif, ':id' => $id]);
                kilat('ok', 'Menu "'.$nama.'" diperbarui.');
            } else {
                $stmt = $pdo->prepare(
                    'INSERT INTO menu_item (id_kategori, nama, harga_satuan, aktif)
                     VALUES (:kat, :nama, :harga, :aktif)'
                );
                $stmt->execute([':kat' => $id_kategori, ':nama' => $nama, ':harga' => $harga, ':aktif' => $aktif]);
                kilat('ok', 'Menu "'.$nama.'" ditambahkan.');
            }
            break;

        case 'menu_hapus':
            $id = (int) ($_POST['id'] ?? 0);
            if ($id > 0) {
                $stmt = $pdo->prepare('DELETE FROM menu_item WHERE id = :id');
                $stmt->execute([':id' => $id]);
                kilat('ok', 'Menu dihapus. Riwayat penjualan lama tetap tersimpan.');
            }
            break;

        case 'kategori_simpan':
            $id = (int) ($_POST['id'] ?? 0);
            $nama = trim((string) ($_POST['nama'] ?? ''));
            $urutan = (int) ($_POST['urutan'] ?? 0);

            if ($nama === '' || mb_strlen($nama) > 50) {
                kilat('err', 'Nama kategori wajib diisi (maksimal 50 karakter).');
                balik();
            }
            if ($urutan < 0) {
                $urutan = 0;
            }

            $cek = $pdo->prepare('SELECT COUNT(*) FROM kategori WHERE nama = :nama AND id <> :id');
            $cek->execute([':nama' => $nama, ':id' => $id]);
            if ((int) $cek->fetchColumn() > 0) {
                kilat('err', 'Kategori "'.$nama.'" sudah ada.');
                balik();
            }

            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE kategori SET nama = :nama, urutan = :urutan WHERE id = :id');
                $stmt->execute([':nama' => $nama, ':urutan' => $urutan, ':id' => $id]);
                kilat('ok', 'Kategori "'.$nama.'" diperbarui.');
            } else {
                $stmt = $pdo->prepare('INSERT INTO kategori (nama, urutan) VALUES (:nama, :urutan)');
                $stmt->execute([':nama' => $nama, ':urutan' => $urutan]);
                kilat('ok', 'Kategori "'.$nama.'" ditambahkan.');
            }
            break;

        case 'kategori_hapus':
            $id = (int) ($_POST['id'] ?? 0);
            if ($id > 0) {
                $cek = $pdo->prepare('SELECT COUNT(*) FROM menu_item WHERE id_kategori = :id');
                $cek->execute([':id' => $id]);
                $jml = (int) $cek->fetchColumn();
                if ($jml > 0) {
                    kilat('err', 'Kategori tidak bisa dihapus: masih ada '.$jml.' menu di dalamnya.');
                    balik();
                }
                $stmt = $pdo->prepare('DELETE FROM kategori WHERE id = :id');
                $stmt->execute([':id' => $id]);
                kilat('ok', 'Kategori dihapus.');
            }
            break;

        case 'kuah_simpan':
            $id = (int) ($_POST['id'] ?? 0);
            $nama = trim((string) ($_POST['nama'] ?? ''));
            $harga = (float) ($_POST['harga'] ?? 0);
            $aktif = ((int) ($_POST['aktif'] ?? 0) === 1) ? 1 : 0;

            if ($nama === '' || mb_strlen($nama) > 50) {
                kilat('err', 'Nama kuah wajib diisi (maksimal 50 karakter).');
                balik();
            }
            if ($harga < 0) {
                $harga = 0;
            }

            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE kuah SET nama = :nama, harga = :harga, aktif = :aktif WHERE id = :id');
                $stmt->execute([':nama' => $nama, ':harga' => $harga, ':aktif' => $aktif, ':id' => $id]);
                kilat('ok', 'Kuah "'.$nama.'" diperbarui.');
            } else {
                $stmt = $pdo->prepare('INSERT INTO kuah (nama, harga, aktif) VALUES (:nama, :harga, :aktif)');
                $stmt->execute([':nama' => $nama, ':harga' => $harga, ':aktif' => $aktif]);
                kilat('ok', 'Kuah "'.$nama.'" ditambahkan.');
            }
            break;

        case 'kuah_hapus':
            $id = (int) ($_POST['id'] ?? 0);
            $total = (int) $pdo->query('SELECT COUNT(*) FROM kuah')->fetchColumn();
            if ($total <= 1) {
                kilat('err', 'Minimal harus tersedia satu jenis kuah.');
                balik();
            }
            if ($id > 0) {
                $stmt = $pdo->prepare('DELETE FROM kuah WHERE id = :id');
                $stmt->execute([':id' => $id]);
                kilat('ok', 'Kuah dihapus.');
            }
            break;

        case 'meja_simpan':
            $id = (int) ($_POST['id'] ?? 0);
            $nomor = (int) ($_POST['nomor_meja'] ?? 0);
            $aktif = ((int) ($_POST['aktif'] ?? 0) === 1) ? 1 : 0;

            if ($nomor <= 0) {
                kilat('err', 'Nomor meja harus angka positif.');
                balik();
            }

            $cek = $pdo->prepare('SELECT COUNT(*) FROM meja WHERE nomor_meja = :n AND id <> :id');
            $cek->execute([':n' => $nomor, ':id' => $id]);
            if ((int) $cek->fetchColumn() > 0) {
                kilat('err', 'Nomor meja '.$nomor.' sudah dipakai.');
                balik();
            }

            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE meja SET nomor_meja = :n, aktif = :aktif WHERE id = :id');
                $stmt->execute([':n' => $nomor, ':aktif' => $aktif, ':id' => $id]);
                kilat('ok', 'Meja '.$nomor.' diperbarui.');
            } else {
                $stmt = $pdo->prepare('INSERT INTO meja (nomor_meja, aktif) VALUES (:n, :aktif)');
                $stmt->execute([':n' => $nomor, ':aktif' => $aktif]);
                kilat('ok', 'Meja '.$nomor.' ditambahkan.');
            }
            break;

        case 'meja_hapus':
            $id = (int) ($_POST['id'] ?? 0);
            if ($id > 0) {
                $stmt = $pdo->prepare('DELETE FROM meja WHERE id = :id');
                $stmt->execute([':id' => $id]);
                kilat('ok', 'Meja dihapus.');
            }
            break;

        case 'akun_kasir_simpan':
        case 'akun_dapur_simpan':
            $tabel = $aksi === 'akun_kasir_simpan' ? 'kasir' : 'dapur';
            $label = $aksi === 'akun_kasir_simpan' ? 'kasir' : 'dapur';
            $kolom = akun_kolom_nama($tabel);
            $id = (int) ($_POST['id'] ?? 0);
            $nama = trim((string) ($_POST['nama'] ?? ''));
            $username = strtolower(trim((string) ($_POST['username'] ?? '')));
            $password = (string) ($_POST['password'] ?? '');

            if ($nama === '' || mb_strlen($nama) > 80) {
                kilat('err', 'Nama wajib diisi (maksimal 80 karakter).');
                balik();
            }
            if ($username === '' || mb_strlen($username) > 50 || ! preg_match('/^[a-z0-9._-]+$/', $username)) {
                kilat('err', 'Username wajib diisi: huruf kecil, angka, titik, strip atau underscore (maksimal 50 karakter).');
                balik();
            }
            if (mb_strlen($password) < ($id > 0 && $password === '' ? 0 : 6)) {
                kilat('err', 'Password minimal 6 karakter.');
                balik();
            }

            $cek = $pdo->prepare("SELECT COUNT(*) FROM {$tabel} WHERE username = :u AND id <> :id");
            $cek->execute([':u' => $username, ':id' => $id]);
            if ((int) $cek->fetchColumn() > 0) {
                kilat('err', 'Username "'.$username.'" sudah dipakai.');
                balik();
            }

            if ($id > 0) {
                if ($password === '') {
                    $stmt = $pdo->prepare("UPDATE {$tabel} SET {$kolom} = :n, username = :u WHERE id = :id");
                    $stmt->execute([':n' => $nama, ':u' => $username, ':id' => $id]);
                } else {
                    $stmt = $pdo->prepare("UPDATE {$tabel} SET {$kolom} = :n, username = :u, password = :p WHERE id = :id");
                    $stmt->execute([':n' => $nama, ':u' => $username, ':p' => password_hash($password, PASSWORD_BCRYPT), ':id' => $id]);
                }
                kilat('ok', 'Akun '.$label.' "'.$nama.'" diperbarui.');
            } else {
                $stmt = $pdo->prepare("INSERT INTO {$tabel} ({$kolom}, username, password) VALUES (:n, :u, :p)");
                $stmt->execute([':n' => $nama, ':u' => $username, ':p' => password_hash($password, PASSWORD_BCRYPT)]);
                kilat('ok', 'Akun '.$label.' "'.$nama.'" ditambahkan.');
            }
            break;

        case 'akun_kasir_hapus':
        case 'akun_dapur_hapus':
            $tabel = $aksi === 'akun_kasir_hapus' ? 'kasir' : 'dapur';
            $label = $aksi === 'akun_kasir_hapus' ? 'kasir' : 'dapur';
            $id = (int) ($_POST['id'] ?? 0);
            if ($id <= 0) {
                break;
            }
            if ($staf['role'] === $tabel && (int) $staf['id'] === $id) {
                kilat('err', 'Akun yang sedang Anda pakai untuk login tidak bisa dihapus.');
                balik();
            }
            $total = (int) $pdo->query("SELECT COUNT(*) FROM {$tabel}")->fetchColumn();
            if ($total <= 1) {
                kilat('err', 'Minimal harus tersedia satu akun '.$label.'.');
                balik();
            }
            $stmt = $pdo->prepare("DELETE FROM {$tabel} WHERE id = :id");
            $stmt->execute([':id' => $id]);
            kilat('ok', 'Akun '.$label.' dihapus. Riwayat pesanan lama tetap tersimpan.');
            break;

        default:
            break;
    }
} catch (Throwable $e) {
    kilat('err', 'Operasi gagal. Silakan coba lagi.');
}

balik();
