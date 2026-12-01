<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

function sbl_snackbar_set(string $pesan): void
{
    $_SESSION['sbl_snackbar'] = $pesan;
}

function sbl_snackbar_render(): void
{
    if (empty($_SESSION['sbl_snackbar'])) {
        return;
    }
    $pesan = (string) $_SESSION['sbl_snackbar'];
    unset($_SESSION['sbl_snackbar']);
    ?>
    <div class="snackbar" id="snackbar" role="status" aria-live="polite">
        <span class="snackbar-ikon">&#10003;</span>
        <span class="snackbar-pesan"><?= htmlspecialchars($pesan) ?></span>
    </div>
    <?php
}

// Pesan sukses/error satu kali (dipakai aksi CRUD & ganti password).
function sbl_flash_render(): void
{
    if (empty($_SESSION['sbl_flash'])) {
        return;
    }
    $flash = $_SESSION['sbl_flash'];
    unset($_SESSION['sbl_flash']);

    $teks = (string) ($flash['teks'] ?? '');
    if ($teks === '') {
        return;
    }
    $tipe = ($flash['tipe'] ?? 'ok') === 'err' ? 'error' : 'sukses';
    ?>
    <div class="pesan-<?= $tipe ?>"><?= htmlspecialchars($teks) ?></div>
    <?php
}
