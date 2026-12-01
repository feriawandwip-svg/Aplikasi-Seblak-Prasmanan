<?php

// Helper akun staf: kasir, dapur, admin, pemilik.
// Kasir & dapur punya tabel sendiri (dipakai juga oleh FK pesanan).
// Admin & pemilik tersimpan di tabel `pengguna`.

function akun_tabel(string $role): string
{
    return [
        'kasir' => 'kasir',
        'dapur' => 'dapur',
        'admin' => 'pengguna',
        'pemilik' => 'pengguna',
    ][$role] ?? '';
}

function akun_kolom_nama(string $role): string
{
    return [
        'kasir' => 'nama_kasir',
        'dapur' => 'nama_koki',
        'admin' => 'nama',
        'pemilik' => 'nama',
    ][$role] ?? '';
}

function akun_semua_role(): array
{
    return ['kasir', 'dapur', 'admin', 'pemilik'];
}

// Cari akun berdasarkan username. Mengembalikan ['id','nama','role','password'] atau null.
function akun_cari_username(PDO $pdo, string $username): ?array
{
    $stmt = $pdo->prepare('SELECT id, nama_kasir AS nama, password FROM kasir WHERE username = :u LIMIT 1');
    $stmt->execute([':u' => $username]);
    $row = $stmt->fetch();
    if ($row !== false) {
        $row['role'] = 'kasir';

        return $row;
    }

    $stmt = $pdo->prepare('SELECT id, nama_koki AS nama, password FROM dapur WHERE username = :u LIMIT 1');
    $stmt->execute([':u' => $username]);
    $row = $stmt->fetch();
    if ($row !== false) {
        $row['role'] = 'dapur';

        return $row;
    }

    $stmt = $pdo->prepare('SELECT id, nama, password, role FROM pengguna WHERE username = :u LIMIT 1');
    $stmt->execute([':u' => $username]);
    $row = $stmt->fetch();
    if ($row !== false) {
        $row['role'] = in_array($row['role'], ['admin', 'pemilik'], true) ? $row['role'] : 'admin';

        return $row;
    }

    return null;
}

function akun_cari(PDO $pdo, string $role, int $id): ?array
{
    $tabel = akun_tabel($role);
    $kolom = akun_kolom_nama($role);
    if ($tabel === '' || $kolom === '') {
        return null;
    }
    $stmt = $pdo->prepare("SELECT id, {$kolom} AS nama, username FROM {$tabel} WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $id]);
    $row = $stmt->fetch();

    return $row === false ? null : $row;
}

function akun_simpan_password(PDO $pdo, string $role, int $id, string $hash): void
{
    $tabel = akun_tabel($role);
    if ($tabel === '') {
        return;
    }
    $stmt = $pdo->prepare("UPDATE {$tabel} SET password = :p WHERE id = :id");
    $stmt->execute([':p' => $hash, ':id' => $id]);
}

// Halaman tujuan setelah login (dan ketika salah role mencoba membuka halaman).
function halaman_default(string $role): string
{
    if ($role === 'kasir') {
        return 'kasir.php';
    }
    if ($role === 'dapur') {
        return 'dapur.php';
    }

    return 'stok.php'; // admin & pemilik
}
