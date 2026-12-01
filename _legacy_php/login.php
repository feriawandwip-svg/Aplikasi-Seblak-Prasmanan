<?php
session_start();

require __DIR__.'/includes/db.php';
require __DIR__.'/includes/auth.php';
require __DIR__.'/includes/notif.php';

$error = '';
$username = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $username = trim((string) ($_POST['username'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');

    $staf = akun_cari_username($pdo, $username);

    if ($staf === null || ! password_verify($password, (string) $staf['password'])) {
        $error = 'Username atau password salah.';
    } else {
        $_SESSION['sbl_staf_id'] = (int) $staf['id'];
        $_SESSION['sbl_staf_role'] = $staf['role'];
        $_SESSION['sbl_staf_nama'] = $staf['nama'];
        sbl_snackbar_set('Selamat datang, '.$username.'!');
        header('Location: '.halaman_default($staf['role']));
        exit;
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login Staf — Seblak Prasmanan</title>
    <link rel="stylesheet" href="assets/style.css">
</head>
<body>
    <main class="halaman">
        <div class="judul">
            <div class="logo">S</div>
            <h1>Login Staf</h1>
            <p>Kasir, Dapur, Admin &amp; Pemilik · Seblak Prasmanan</p>
        </div>

        <div class="kartu">
            <?php if ($error !== '') { ?>
                <div class="pesan-error"><?= htmlspecialchars($error) ?></div>
            <?php } ?>

            <form method="post" action="login.php" id="form-login">
                <div class="grup">
                    <label for="username">Username</label>
                    <input type="text" id="username" name="username" value="<?= htmlspecialchars($username) ?>"
                           placeholder="Masukkan username" required maxlength="50" autocomplete="username">
                </div>

                <div class="grup">
                    <label for="password">Password</label>
                    <input type="password" id="password" name="password"
                           placeholder="Masukkan password" required autocomplete="current-password">
                </div>

                <button type="submit" class="tombol">Masuk</button>
            </form>
        </div>

        <div class="kartu" style="text-align:center">
            <p class="kosong" style="padding:0 0 10px">
                Akun demo:<br>
                <strong>kasir / kasir123</strong> (kasir) &middot; <strong>dapur / dapur123</strong> (dapur)<br>
                <strong>admin / admin123</strong> (admin) &middot; <strong>pemilik / pemilik123</strong> (pemilik)
            </p>
            <a class="tautan" href="index.php" style="color:var(--warna-utama)">Halaman Pelanggan</a>
        </div>
    </main>
</body>
</html>