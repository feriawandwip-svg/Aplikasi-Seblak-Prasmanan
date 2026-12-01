(function () {
    'use strict';

    // --- Snackbar: sembunyikan otomatis setelah 5 detik ---
    var snackbar = document.getElementById('snackbar');
    if (snackbar) {
        window.setTimeout(function () {
            snackbar.classList.add('snackbar-keluar');
            window.setTimeout(function () {
                if (snackbar.parentNode) {
                    snackbar.parentNode.removeChild(snackbar);
                }
            }, 400);
        }, 5000);
    }

    // --- Modal ganti password ---
    var tombolGanti = document.getElementById('tombol-ganti-password');
    var panelPassword = document.getElementById('panel-password');
    var lapisanPassword = document.getElementById('lapisan-password');
    var tutupPassword = document.getElementById('tutup-panel-password');

    if (tombolGanti && panelPassword && lapisanPassword) {
        var tutupPanelPassword = function () {
            lapisanPassword.hidden = true;
            panelPassword.hidden = true;
        };

        tombolGanti.addEventListener('click', function () {
            lapisanPassword.hidden = false;
            panelPassword.hidden = false;
            var f = panelPassword.querySelector('input:not([type="hidden"])');
            if (f) f.focus();
        });
        lapisanPassword.addEventListener('click', tutupPanelPassword);
        if (tutupPassword) {
            tutupPassword.addEventListener('click', tutupPanelPassword);
        }
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') tutupPanelPassword();
        });
    }

    // --- Konfirmasi "yakin untuk keluar" pada tautan logout ---
    var tautanLogout = document.querySelectorAll('a[href$="logout.php"]');
    if (!tautanLogout.length) return;

    var target = null;
    var lapisan = null;
    var dialog = null;

    function tutupDialog() {
        if (lapisan) lapisan.hidden = true;
        if (dialog) dialog.hidden = true;
    }

    function buatDialog() {
        lapisan = document.createElement('div');
        lapisan.className = 'lapisan';
        lapisan.id = 'lapisan-logout';
        lapisan.hidden = true;

        dialog = document.createElement('div');
        dialog.className = 'panel-modal';
        dialog.id = 'dialog-logout';
        dialog.hidden = true;
        dialog.innerHTML =
            '<div class="kepala-panel">' +
            '<strong>Keluar dari akun</strong>' +
            '<button type="button" id="logout-tutup" aria-label="Tutup">&times;</button>' +
            '</div>' +
            '<p class="kosong" style="padding:0 0 4px">Yakin untuk keluar dari akun ini?</p>' +
            '<div class="baris-aksi">' +
            '<button type="button" class="tombol tombol-tipis" id="logout-batal">Batal</button>' +
            '<button type="button" class="tombol tombol-tipis tombol-batal" id="logout-yakin">Keluar</button>' +
            '</div>';

        document.body.appendChild(lapisan);
        document.body.appendChild(dialog);

        lapisan.addEventListener('click', tutupDialog);
        dialog.querySelector('#logout-tutup').addEventListener('click', tutupDialog);
        dialog.querySelector('#logout-batal').addEventListener('click', tutupDialog);
        dialog.querySelector('#logout-yakin').addEventListener('click', function () {
            if (target) {
                window.location.href = target;
            }
        });
    }

    tautanLogout.forEach(function (a) {
        a.addEventListener('click', function (ev) {
            ev.preventDefault();
            if (!dialog) {
                buatDialog();
            }
            target = a.getAttribute('href') || 'logout.php';
            lapisan.hidden = false;
            dialog.hidden = false;
        });
    });
})();
