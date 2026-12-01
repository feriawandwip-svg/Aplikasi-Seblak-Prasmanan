<?php

session_start();

require __DIR__.'/../includes/db.php';
require __DIR__.'/../includes/auth.php';

$staf = wajib_login();

function kilat(string $tipe, string $teks): void
{
    $_SESSION['sbl_flash'] = ['tipe' => $tipe, 'teks' => $teks];
}

$halaman_valid = ['kasir.php', 'dapur.php', 'stok.php'];
$redirect = (string) ($_POST['redirect'] ?? '');
if (! in_array($redirect, $halaman_valid, true)) {
    $redirect = halaman_default($staf['role']);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: '.$redirect);
    exit;
}

$password_lama = (string) ($_POST['password_lama'] ?? '');
$password_baru = (string) ($_POST['password_baru'] ?? '');
$konfirmasi = (string) ($_POST['konfirmasi'] ?? '');

if ($password_lama === '' || $password_baru === '') {
    kilat('err', 'Password lama dan password baru wajib diisi.');
    header('Location: '.$redirect);
    exit;
}
if (mb_strlen($password_baru) < 6) {
    kilat('err', 'Password baru minimal 6 karakter.');
    header('Location: '.$redirect);
    exit;
}
if ($password_baru !== $konfirmasi) {
    kilat('err', 'Konfirmasi password baru tidak sama.');
    header('Location: '.$redirect);
    exit;
}

$tabel = akun_tabel($staf['role']);
$stmt = $pdo->prepare("SELECT password FROM {$tabel} WHERE id = :id LIMIT 1");
$stmt->execute([':id' => $staf['id']]);
$hash = (string) $stmt->fetchColumn();

if ($hash === '' || ! password_verify($password_lama, $hash)) {
    kilat('err', 'Password saat ini salah.');
    header('Location: '.$redirect);
    exit;
}
if (password_verify($password_baru, $hash)) {
    kilat('err', 'Password baru tidak boleh sama dengan password lama.');
    header('Location: '.$redirect);
    exit;
}

akun_simpan_password($pdo, $staf['role'], $staf['id'], password_hash($password_baru, PASSWORD_BCRYPT));
kilat('ok', 'Password berhasil diperbarui.');

header('Location: '.$redirect);
exit;
