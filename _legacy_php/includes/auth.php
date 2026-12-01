<?php

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

require_once __DIR__.'/akun.php';

function staf_sesi(): ?array
{
    $role = $_SESSION['sbl_staf_role'] ?? '';
    if (! in_array($role, akun_semua_role(), true)) {
        return null;
    }

    return [
        'id' => (int) ($_SESSION['sbl_staf_id'] ?? 0),
        'role' => $role,
        'nama' => (string) ($_SESSION['sbl_staf_nama'] ?? ''),
    ];
}

function wajib_login(): array
{
    $staf = staf_sesi();
    if ($staf === null) {
        header('Location: login.php');
        exit;
    }

    return $staf;
}

function wajib_role(array $roles): array
{
    $staf = wajib_login();
    if (! in_array($staf['role'], $roles, true)) {
        header('Location: '.halaman_default($staf['role']));
        exit;
    }

    return $staf;
}

// Pemilik hanya boleh melihat: tanpa CRUD, tanpa aksi status.
function baca_saja(): bool
{
    $staf = staf_sesi();

    return $staf !== null && $staf['role'] === 'pemilik';
}

// Navigasi halaman staf, menyesuaikan role yang boleh membuka tiap halaman.
function nav_staf(string $halaman): string
{
    $staf = staf_sesi();
    if ($staf === null) {
        return '';
    }
    $role = $staf['role'];
    $boleh_kasir = ['kasir', 'admin', 'pemilik'];
    $boleh_dapur = ['dapur', 'admin', 'pemilik'];

    $link = [];
    if ($halaman !== 'kasir' && in_array($role, $boleh_kasir, true)) {
        $link[] = '<a href="kasir.php">Kasir</a>';
    }
    if ($halaman !== 'dapur' && in_array($role, $boleh_dapur, true)) {
        $link[] = '<a href="dapur.php">Dapur</a>';
    }
    if ($halaman !== 'stok' && in_array($role, $boleh_kasir, true)) {
        $link[] = '<a href="stok.php">Stok</a>';
    }
    if ($halaman === 'kasir') {
        $link[] = '<a href="qr.php?meja=1">QR</a>';
    }
    $link[] = '<button type="button" class="tautan" id="tombol-ganti-password">Ganti Password</button>';
    $link[] = '<a href="logout.php">Keluar</a>';

    return implode("\n            ", $link);
}

// Markup modal ganti password — dipasang di setiap halaman staf.
function modal_ganti_password(string $redirect): string
{
    $r = htmlspecialchars($redirect, ENT_QUOTES);

    return '
    <div class="lapisan" id="lapisan-password" hidden></div>
    <div class="panel-modal" id="panel-password" hidden>
        <div class="kepala-panel">
            <strong>Ganti Password</strong>
            <button type="button" id="tutup-panel-password">&times;</button>
        </div>
        <form method="post" action="api/ganti_password.php" class="form-crud">
            <input type="hidden" name="redirect" value="'.$r.'">
            <div class="grup">
                <label>Password Saat Ini</label>
                <input type="password" name="password_lama" required autocomplete="current-password">
            </div>
            <div class="grup">
                <label>Password Baru (minimal 6 karakter)</label>
                <input type="password" name="password_baru" required minlength="6" autocomplete="new-password">
            </div>
            <div class="grup">
                <label>Ulangi Password Baru</label>
                <input type="password" name="konfirmasi" required minlength="6" autocomplete="new-password">
            </div>
            <button type="submit" class="tombol">Simpan Password</button>
        </form>
    </div>';
}
