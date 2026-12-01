<?php
session_start();

require __DIR__.'/includes/db.php';
require __DIR__.'/includes/functions.php';
require __DIR__.'/includes/auth.php';
require __DIR__.'/includes/notif.php';

$staf = wajib_role(['kasir', 'admin', 'pemilik']);
$baca_saja = baca_saja();
$boleh_kelola = ! $baca_saja;
$lihat_akun = in_array($staf['role'], ['admin', 'pemilik'], true);
$boleh_akun = $staf['role'] === 'admin';

$kategori = $pdo->query('SELECT id, nama, urutan FROM kategori ORDER BY urutan, id')->fetchAll();

$menu_per_kategori = [];
foreach ($kategori as $k) {
    $stmt = $pdo->prepare('SELECT id, nama, harga_satuan, aktif FROM menu_item WHERE id_kategori = :kid ORDER BY id');
    $stmt->execute([':kid' => (int) $k['id']]);
    $menu_per_kategori[(int) $k['id']] = $stmt->fetchAll();
}

$kuah = $pdo->query('SELECT id, nama, harga, aktif FROM kuah ORDER BY id')->fetchAll();
$meja = $pdo->query('SELECT id, nomor_meja, aktif FROM meja ORDER BY nomor_meja')->fetchAll();

$akun_kasir = [];
$akun_dapur = [];
if ($lihat_akun) {
    $akun_kasir = $pdo->query('SELECT id, nama_kasir AS nama, username FROM kasir ORDER BY id')->fetchAll();
    $akun_dapur = $pdo->query('SELECT id, nama_koki AS nama, username FROM dapur ORDER BY id')->fetchAll();
}

function tombol_kelola(string $entitas, array $data): string
{
    if (baca_saja()) {
        return '';
    }
    $json = htmlspecialchars(json_encode($data, JSON_UNESCAPED_UNICODE), ENT_QUOTES);

    return '<button type="button" class="tombol-mini" data-entity="'.$entitas.'" data-json="'.$json.'">Ubah</button>';
}

function form_toggle(string $entitas, int $id, int $aktif): string
{
    $tersedia = $aktif === 1;
    if (baca_saja()) {
        return '<span class="stok-tombol '.($tersedia ? 'ada' : 'habis').'">'.($tersedia ? 'Tersedia' : 'Habis').'</span>';
    }

    return '<form method="post" action="api/stok.php" class="form-stok">'
        .'<input type="hidden" name="aksi" value="toggle">'
        .'<input type="hidden" name="entitas" value="'.$entitas.'">'
        .'<input type="hidden" name="id" value="'.$id.'">'
        .'<input type="hidden" name="nilai" value="'.($tersedia ? 0 : 1).'">'
        .'<button type="submit" class="stok-tombol '.($tersedia ? 'ada' : 'habis').'">'
        .($tersedia ? 'Tersedia' : 'Habis').'</button></form>';
}

function form_hapus(string $entitas, int $id, string $pesan): string
{
    if (baca_saja()) {
        return '';
    }

    return '<form method="post" action="api/stok.php" class="form-stok" '
        .'onsubmit="return confirm('.htmlspecialchars(json_encode($pesan), ENT_QUOTES).');">'
        .'<input type="hidden" name="aksi" value="'.$entitas.'_hapus">'
        .'<input type="hidden" name="id" value="'.$id.'">'
        .'<button type="submit" class="tombol-mini tombol-merah">Hapus</button></form>';
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Manajemen Menu &amp; Stok — Seblak Prasmanan</title>
    <link rel="stylesheet" href="assets/style.css">
</head>
<body>
    <?php sbl_snackbar_render(); ?>
    <header class="kepala">
        <div>
            <h1><?php
                if ($staf['role'] === 'admin') {
                    echo 'Panel Admin';
                } elseif ($staf['role'] === 'pemilik') {
                    echo 'Panel Pemilik';
                } else {
                    echo 'Manajemen Menu &amp; Stok';
                }
?></h1>
            <p>
                <?= htmlspecialchars($staf['nama']) ?> &middot; <?= htmlspecialchars(ucfirst($staf['role'])) ?>
                <?php if ($baca_saja) { ?>
                    &middot; <strong>Baca saja</strong>
                <?php } else { ?>
                    &middot; tambah / ubah / hapus &amp; atur ketersediaan
                <?php } ?>
            </p>
        </div>
        <nav class="tautan-isi">
            <?= nav_staf('stok') ?>
        </nav>
    </header>

    <main class="halaman halaman-lebar">
        <?php sbl_flash_render(); ?>

        <div class="kartu">
            <p class="kosong" style="padding:0">
                Menu/kuah yang <strong>Habis</strong> tetap tampil di katalog pelanggan, tetapi diberi label
                <strong>Stok habis</strong> dan <strong>tidak bisa dipesan</strong>.
                Riwayat penjualan lama tetap aman walau menu dihapus.
            </p>
        </div>

        <!-- ===== KATEGORI ===== -->
        <section class="seksi">
            <div class="kepala-seksi">
                <h2 class="sub-judul">Kategori</h2>
                <?php if ($boleh_kelola) { ?>
                    <button type="button" class="tombol-mini tombol-utama"
                            data-entity="kategori" data-json='{"id":0}'>+ Tambah Kategori</button>
                <?php } ?>
            </div>
            <?php foreach ($kategori as $k) { ?>
                <?php $jml = count($menu_per_kategori[(int) $k['id']] ?? []); ?>
                <div class="kartu kartu-stok">
                    <div class="info-stok">
                        <span class="nama"><?= htmlspecialchars($k['nama']) ?></span>
                        <span class="harga"><?= $jml ?> menu &middot; urutan <?= (int) $k['urutan'] ?></span>
                    </div>
                    <div class="aksi-stok">
                        <?= tombol_kelola('kategori', [
                'id' => (int) $k['id'],
                'nama' => $k['nama'],
                'urutan' => (int) $k['urutan'],
            ]) ?>
                        <?php if ($jml === 0) { ?>
                            <?= form_hapus('kategori', (int) $k['id'], 'Hapus kategori "'.$k['nama'].'"?') ?>
                        <?php } elseif (! baca_saja()) { ?>
                            <button type="button" class="tombol-mini" disabled title="Tidak bisa dihapus, masih ada menu">Hapus</button>
                        <?php } ?>
                    </div>
                </div>
            <?php } ?>
        </section>

        <!-- ===== MENU ===== -->
        <section class="seksi">
            <div class="kepala-seksi">
                <h2 class="sub-judul">Menu</h2>
                <?php if ($boleh_kelola) { ?>
                    <button type="button" class="tombol-mini tombol-utama"
                            data-entity="menu" data-json='{"id":0,"aktif":1}'>+ Tambah Menu</button>
                <?php } ?>
            </div>
            <?php foreach ($kategori as $k) { ?>
                <?php $items = $menu_per_kategori[(int) $k['id']] ?? []; ?>
                <h3 class="judul-grup"><?= htmlspecialchars($k['nama']) ?></h3>
                <?php if (count($items) === 0) { ?>
                    <div class="kartu"><p class="kosong">Belum ada menu di kategori ini.</p></div>
                <?php } else { ?>
                    <?php foreach ($items as $m) { ?>
                        <div class="kartu kartu-stok">
                            <div class="info-stok">
                                <span class="nama"><?= htmlspecialchars($m['nama']) ?></span>
                                <span class="harga"><?= rupiah($m['harga_satuan']) ?></span>
                            </div>
                            <div class="aksi-stok">
                                <?= form_toggle('menu', (int) $m['id'], (int) $m['aktif']) ?>
                                <?= tombol_kelola('menu', [
                        'id' => (int) $m['id'],
                        'nama' => $m['nama'],
                        'id_kategori' => (int) $k['id'],
                        'harga_satuan' => (float) $m['harga_satuan'],
                        'aktif' => (int) $m['aktif'],
                    ]) ?>
                                <?= form_hapus('menu', (int) $m['id'], 'Hapus menu "'.$m['nama'].'"?') ?>
                            </div>
                        </div>
                    <?php } ?>
                <?php } ?>
            <?php } ?>
        </section>

        <!-- ===== KUAH ===== -->
        <section class="seksi">
            <div class="kepala-seksi">
                <h2 class="sub-judul">Kuah</h2>
                <?php if ($boleh_kelola) { ?>
                    <button type="button" class="tombol-mini tombol-utama"
                            data-entity="kuah" data-json='{"id":0,"aktif":1}'>+ Tambah Kuah</button>
                <?php } ?>
            </div>
            <?php foreach ($kuah as $k) { ?>
                <div class="kartu kartu-stok">
                    <div class="info-stok">
                        <span class="nama"><?= htmlspecialchars($k['nama']) ?></span>
                        <span class="harga"><?= (float) $k['harga'] > 0 ? rupiah($k['harga']) : 'Gratis' ?></span>
                    </div>
                    <div class="aksi-stok">
                        <?= form_toggle('kuah', (int) $k['id'], (int) $k['aktif']) ?>
                        <?= tombol_kelola('kuah', [
                'id' => (int) $k['id'],
                'nama' => $k['nama'],
                'harga' => (float) $k['harga'],
                'aktif' => (int) $k['aktif'],
            ]) ?>
                        <?= form_hapus('kuah', (int) $k['id'], 'Hapus kuah "'.$k['nama'].'"?') ?>
                    </div>
                </div>
            <?php } ?>
        </section>

        <!-- ===== MEJA ===== -->
        <section class="seksi">
            <div class="kepala-seksi">
                <h2 class="sub-judul">Meja</h2>
                <?php if ($boleh_kelola) { ?>
                    <button type="button" class="tombol-mini tombol-utama"
                            data-entity="meja" data-json='{"id":0,"aktif":1}'>+ Tambah Meja</button>
                <?php } ?>
            </div>
            <?php foreach ($meja as $m) { ?>
                <div class="kartu kartu-stok">
                    <div class="info-stok">
                        <span class="nama">Meja <?= (int) $m['nomor_meja'] ?></span>
                        <span class="harga">Nomor <?= (int) $m['nomor_meja'] ?></span>
                    </div>
                    <div class="aksi-stok">
                        <?= form_toggle('meja', (int) $m['id'], (int) $m['aktif']) ?>
                        <?= tombol_kelola('meja', [
                'id' => (int) $m['id'],
                'nomor_meja' => (int) $m['nomor_meja'],
                'aktif' => (int) $m['aktif'],
            ]) ?>
                        <?= form_hapus('meja', (int) $m['id'], 'Hapus Meja '.(int) $m['nomor_meja'].'?') ?>
                    </div>
                </div>
            <?php } ?>
        </section>

        <!-- ===== AKUN KASIR ===== -->
        <?php if ($lihat_akun) { ?>
        <section class="seksi">
            <div class="kepala-seksi">
                <h2 class="sub-judul">Akun Kasir</h2>
                <?php if ($boleh_akun) { ?>
                    <button type="button" class="tombol-mini tombol-utama"
                            data-entity="akun_kasir" data-json='{"id":0}'>+ Tambah Akun</button>
                <?php } ?>
            </div>
            <?php if (count($akun_kasir) === 0) { ?>
                <div class="kartu"><p class="kosong">Belum ada akun kasir.</p></div>
            <?php } else { ?>
                <?php foreach ($akun_kasir as $a) { ?>
                    <div class="kartu kartu-stok">
                        <div class="info-stok">
                            <span class="nama"><?= htmlspecialchars($a['nama']) ?></span>
                            <span class="harga">@<?= htmlspecialchars($a['username']) ?></span>
                        </div>
                        <?php if ($boleh_akun) { ?>
                            <div class="aksi-stok">
                                <?= tombol_kelola('akun_kasir', [
                        'id' => (int) $a['id'],
                        'nama' => $a['nama'],
                        'username' => $a['username'],
                    ]) ?>
                                <?= form_hapus('akun_kasir', (int) $a['id'], 'Hapus akun kasir "'.$a['nama'].'"?') ?>
                            </div>
                        <?php } ?>
                    </div>
                <?php } ?>
            <?php } ?>
        </section>

        <!-- ===== AKUN DAPUR ===== -->
        <section class="seksi">
            <div class="kepala-seksi">
                <h2 class="sub-judul">Akun Dapur</h2>
                <?php if ($boleh_akun) { ?>
                    <button type="button" class="tombol-mini tombol-utama"
                            data-entity="akun_dapur" data-json='{"id":0}'>+ Tambah Akun</button>
                <?php } ?>
            </div>
            <?php if (count($akun_dapur) === 0) { ?>
                <div class="kartu"><p class="kosong">Belum ada akun dapur.</p></div>
            <?php } else { ?>
                <?php foreach ($akun_dapur as $a) { ?>
                    <div class="kartu kartu-stok">
                        <div class="info-stok">
                            <span class="nama"><?= htmlspecialchars($a['nama']) ?></span>
                            <span class="harga">@<?= htmlspecialchars($a['username']) ?></span>
                        </div>
                        <?php if ($boleh_akun) { ?>
                            <div class="aksi-stok">
                                <?= tombol_kelola('akun_dapur', [
                        'id' => (int) $a['id'],
                        'nama' => $a['nama'],
                        'username' => $a['username'],
                    ]) ?>
                                <?= form_hapus('akun_dapur', (int) $a['id'], 'Hapus akun dapur "'.$a['nama'].'"?') ?>
                            </div>
                        <?php } ?>
                    </div>
                <?php } ?>
            <?php } ?>
        </section>
        <?php } ?>
    </main>

    <div class="lapisan" id="lapisan" hidden></div>
    <div class="panel-modal" id="panel" hidden>
        <div class="kepala-panel">
            <strong id="judul-form">Tambah</strong>
            <button type="button" id="tutup-panel">&times;</button>
        </div>

        <form class="form-crud" id="form-kategori" method="post" action="api/stok.php" hidden>
            <input type="hidden" name="aksi" value="kategori_simpan">
            <input type="hidden" name="id" value="0">
            <div class="grup">
                <label>Nama Kategori</label>
                <input type="text" name="nama" maxlength="50" required>
            </div>
            <div class="grup">
                <label>Urutan</label>
                <input type="number" name="urutan" min="0" step="1" value="0">
            </div>
            <button type="submit" class="tombol">Simpan</button>
        </form>

        <form class="form-crud" id="form-menu" method="post" action="api/stok.php" hidden>
            <input type="hidden" name="aksi" value="menu_simpan">
            <input type="hidden" name="id" value="0">
            <div class="grup">
                <label>Nama Menu</label>
                <input type="text" name="nama" maxlength="100" required>
            </div>
            <div class="grup">
                <label>Kategori</label>
                <select name="id_kategori" required>
                    <?php foreach ($kategori as $k) { ?>
                        <option value="<?= (int) $k['id'] ?>"><?= htmlspecialchars($k['nama']) ?></option>
                    <?php } ?>
                </select>
            </div>
            <div class="grup">
                <label>Harga Satuan (Rp)</label>
                <input type="number" name="harga_satuan" min="0" step="any" value="0" required>
            </div>
            <div class="grup cek">
                <label><input type="checkbox" name="aktif" value="1" checked> Tersedia</label>
            </div>
            <button type="submit" class="tombol">Simpan</button>
        </form>

        <form class="form-crud" id="form-kuah" method="post" action="api/stok.php" hidden>
            <input type="hidden" name="aksi" value="kuah_simpan">
            <input type="hidden" name="id" value="0">
            <div class="grup">
                <label>Nama Kuah</label>
                <input type="text" name="nama" maxlength="50" required>
            </div>
            <div class="grup">
                <label>Harga (Rp) — isi 0 bila gratis</label>
                <input type="number" name="harga" min="0" step="any" value="0" required>
            </div>
            <div class="grup cek">
                <label><input type="checkbox" name="aktif" value="1" checked> Tersedia</label>
            </div>
            <button type="submit" class="tombol">Simpan</button>
        </form>

        <form class="form-crud" id="form-meja" method="post" action="api/stok.php" hidden>
            <input type="hidden" name="aksi" value="meja_simpan">
            <input type="hidden" name="id" value="0">
            <div class="grup">
                <label>Nomor Meja</label>
                <input type="number" name="nomor_meja" min="1" step="1" value="1" required>
            </div>
            <div class="grup cek">
                <label><input type="checkbox" name="aktif" value="1" checked> Aktif</label>
            </div>
            <button type="submit" class="tombol">Simpan</button>
        </form>

        <?php if ($boleh_akun) { ?>
        <form class="form-crud" id="form-akun_kasir" method="post" action="api/stok.php" hidden>
            <input type="hidden" name="aksi" value="akun_kasir_simpan">
            <input type="hidden" name="id" value="0">
            <div class="grup">
                <label>Nama Lengkap</label>
                <input type="text" name="nama" maxlength="80" required>
            </div>
            <div class="grup">
                <label>Username</label>
                <input type="text" name="username" maxlength="50" required pattern="[a-z0-9._\-]+"
                       placeholder="huruf kecil, angka, titik, strip">
            </div>
            <div class="grup">
                <label>Password (minimal 6 karakter)</label>
                <input type="password" name="password" minlength="6" autocomplete="new-password">
            </div>
            <p class="bantuan-bayar">Kosongkan password bila tidak ingin menggantinya saat mengubah akun.</p>
            <button type="submit" class="tombol">Simpan</button>
        </form>

        <form class="form-crud" id="form-akun_dapur" method="post" action="api/stok.php" hidden>
            <input type="hidden" name="aksi" value="akun_dapur_simpan">
            <input type="hidden" name="id" value="0">
            <div class="grup">
                <label>Nama Lengkap</label>
                <input type="text" name="nama" maxlength="80" required>
            </div>
            <div class="grup">
                <label>Username</label>
                <input type="text" name="username" maxlength="50" required pattern="[a-z0-9._\-]+"
                       placeholder="huruf kecil, angka, titik, strip">
            </div>
            <div class="grup">
                <label>Password (minimal 6 karakter)</label>
                <input type="password" name="password" minlength="6" autocomplete="new-password">
            </div>
            <p class="bantuan-bayar">Kosongkan password bila tidak ingin menggantinya saat mengubah akun.</p>
            <button type="submit" class="tombol">Simpan</button>
        </form>
        <?php } ?>
    </div>

    <script>
        const NAMA_ENTITAS = {
            kategori: 'Kategori',
            menu: 'Menu',
            kuah: 'Kuah',
            meja: 'Meja',
            akun_kasir: 'Akun Kasir',
            akun_dapur: 'Akun Dapur',
        };
        const lapisan = document.getElementById('lapisan');
        const panel = document.getElementById('panel');
        const judul = document.getElementById('judul-form');

        function bukaModal(entity, data) {
            document.querySelectorAll('.form-crud').forEach(function (f) { f.hidden = true; });
            const form = document.getElementById('form-' + entity);
            form.hidden = false;
            form.reset();

            const setV = function (name, val) {
                const el = form.elements[name];
                if (!el) return;
                if (el.type === 'checkbox') { el.checked = !!val; } else { el.value = val; }
            };

            if (entity === 'menu') {
                setV('id', data.id || 0);
                setV('nama', data.nama || '');
                if (data.id_kategori) setV('id_kategori', data.id_kategori);
                setV('harga_satuan', data.harga_satuan != null ? data.harga_satuan : 0);
                setV('aktif', data.aktif == null ? 1 : data.aktif);
            } else if (entity === 'kategori') {
                setV('id', data.id || 0);
                setV('nama', data.nama || '');
                setV('urutan', data.urutan != null ? data.urutan : 0);
            } else if (entity === 'kuah') {
                setV('id', data.id || 0);
                setV('nama', data.nama || '');
                setV('harga', data.harga != null ? data.harga : 0);
                setV('aktif', data.aktif == null ? 1 : data.aktif);
            } else if (entity === 'meja') {
                setV('id', data.id || 0);
                setV('nomor_meja', data.nomor_meja != null ? data.nomor_meja : 1);
                setV('aktif', data.aktif == null ? 1 : data.aktif);
            } else if (entity === 'akun_kasir' || entity === 'akun_dapur') {
                setV('id', data.id || 0);
                setV('nama', data.nama || '');
                setV('username', data.username || '');
                setV('password', '');
            }

            judul.textContent = (data.id ? 'Ubah ' : 'Tambah ') + NAMA_ENTITAS[entity];
            lapisan.hidden = false;
            panel.hidden = false;
            const first = form.querySelector('input:not([type="hidden"]), select');
            if (first) first.focus();
        }

        function tutupModal() {
            lapisan.hidden = true;
            panel.hidden = true;
        }

        document.querySelectorAll('[data-entity]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                let data = {};
                try { data = JSON.parse(btn.getAttribute('data-json') || '{}'); } catch (e) {}
                bukaModal(btn.getAttribute('data-entity'), data);
            });
        });

        document.getElementById('tutup-panel').addEventListener('click', tutupModal);
        lapisan.addEventListener('click', tutupModal);
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') tutupModal();
        });
    </script>
    <?= modal_ganti_password('stok.php') ?>
    <script src="assets/staf.js"></script>
</body>
</html>
