<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreOrderRequest;
use App\Models\JenisKuah;
use App\Models\Kuah;
use App\Models\LevelPedas;
use App\Models\Meja;
use App\Models\MenuItem;
use App\Models\Pelanggan;
use App\Models\Pesanan;
use App\Models\PesananLog;
use App\Models\PesananRacikan;
use App\Models\QrisKasir;
use App\Services\MenuKatalog;
use App\Support\Telemetry;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class CustomerController extends Controller
{
    /** Batas jumlah orang dalam satu pesanan. */
    private const MAKS_ORANG = 10;

    public function index(Request $request)
    {
        // QR meja (`?meja=2`) maupun QR kasir (`?tipe=takeaway`) membawa
        // tipe/meja lewat sesi. Nomor meja tidak dipilih manual: form halaman
        // awal menampilkannya sebagai info read-only dari hasil scan.
        $this->terapkanScan($request);
        $this->terapkanKunciKeSesi();

        $mejaList = Meja::where('aktif', 1)->orderBy('nomor_meja')->pluck('nomor_meja')->values();
        $tipe = $this->tipeEfektif();
        $meja = $this->mejaEfektif();

        return Inertia::render('Customer/Index', [
            'mejaList' => $mejaList,
            'scan' => [
                'qr' => (bool) session('sbl_qr'),
                'locked' => $this->tipeTerkunci(),
                'sumber' => $this->sumberScan(),
                'tipe' => $tipe,
                'meja' => $meja,
            ],
            'prefill' => [
                'panggilan' => session('sbl_panggilan') ?: session('sbl_nama'),
                'nama' => session('sbl_nama'),
                'orang' => $this->namaOrang(),
                'tipe' => $tipe,
                'meja' => $meja,
            ],
        ]);
    }

    public function start(Request $request)
    {
        $data = $request->validate([
            'nama_panggilan' => 'nullable|string|max:80',
            'nama' => 'nullable|string|max:80',
            'tipe' => 'nullable|in:dine-in,takeaway',
            'meja' => 'nullable',
            'orang' => 'nullable|array|min:1|max:'.self::MAKS_ORANG,
            'orang.*' => 'nullable|string|max:80',
        ]);

        // Semua nama wajib terisi; form mengirim daftar `orang`, sedangkan
        // pemanggil lama cukup mengirim satu `nama`.
        if (array_key_exists('orang', $data)) {
            $orang = collect($data['orang'])
                ->map(fn ($nama) => trim((string) $nama))
                ->values();

            if ($orang->contains(fn ($nama) => $nama === '')) {
                return back()->withErrors(['orang' => 'Semua nama orang wajib diisi.'])->withInput();
            }
        } else {
            $nama = trim((string) ($data['nama'] ?? $data['nama_panggilan'] ?? ''));
            if ($nama === '') {
                return back()->withErrors(['orang.0' => 'Nama pemesan wajib diisi.'])->withInput();
            }
            $orang = collect([$nama]);
        }

        // Anti-bypass: tipe hasil QR tidak bisa diganti lewat payload form.
        if ($this->tipeTerkunci()
            && array_key_exists('tipe', $data)
            && $data['tipe'] !== null
            && $data['tipe'] !== $this->tipeEfektif()) {
            return back()->withErrors(['tipe' => 'Tipe pesanan terkunci dari QR dan tidak dapat diubah.'])->withInput();
        }

        // Nama panggilan dipakai untuk struk/panggilan kasir. Field `nama`
        // tetap diterima untuk kompatibilitas pemanggil lama.
        $panggilan = trim((string) ($data['nama_panggilan'] ?? $data['nama'] ?? ''));
        if ($panggilan === '') {
            $panggilan = (string) $orang->first();
        }

        // Tanpa QR, input manual tetap dipakai; dengan QR, kunci session yang menang.
        $tipe = $this->tipeTerkunci() ? $this->tipeEfektif() : ($data['tipe'] ?? 'dine-in');
        $noMeja = null;
        $idMeja = null;
        if ($tipe === 'dine-in') {
            $noMeja = $this->mejaEfektif();
            // Fallback klien lama hanya dipakai bila tidak ada kunci QR.
            if (! $noMeja && ! $this->tipeTerkunci()) {
                $noMeja = (int) ($data['meja'] ?? 0);
            }
            if (! $noMeja || ! Meja::where('nomor_meja', $noMeja)->where('aktif', 1)->exists()) {
                $noMeja = null;
            } else {
                $idMeja = Meja::where('nomor_meja', $noMeja)->where('aktif', 1)->value('id');
            }
        }

        $idPelanggan = (int) session('sbl_pelanggan_id');
        $pelanggan = $idPelanggan ? Pelanggan::find($idPelanggan) : null;
        $transisiBaru = ! $pelanggan;

        if ($pelanggan) {
            // Simpan ulang data saat pelanggan menambah/mengurangi orang atau
            // mengganti tipe/meja di tengah pemesanan.
            $pelanggan->update(['nama_pelanggan' => $panggilan, 'id_meja' => $idMeja]);
        } else {
            $pelanggan = Pelanggan::create([
                'nama_pelanggan' => $panggilan,
                'id_meja' => $idMeja,
            ]);
        }

        session([
            'sbl_pelanggan_id' => $pelanggan->id,
            'sbl_panggilan' => $panggilan,
            'sbl_nama' => $panggilan,
            'sbl_orang' => $orang->all(),
            'sbl_jumlah_orang' => $orang->count(),
            'sbl_tipe' => $tipe,
            'sbl_meja' => $noMeja,
        ]);

        // Pertahankan kunci setelah data pelanggan disimpan/diubah.
        if ($this->tipeTerkunci()) {
            session([
                'sbl_tipe_locked' => $this->tipeEfektif(),
                'sbl_meja_locked' => $tipe === 'dine-in' ? $noMeja : null,
            ]);
        }

        if ($transisiBaru) {
            $request->session()->regenerate();
        }

        return redirect()->route('customer.menu');
    }

    public function menu(Request $request)
    {
        // Dukung tautan QR yang langsung menuju /menu?meja=… atau
        // /menu?tipe=takeaway tanpa melewati halaman awal.
        $this->terapkanScan($request);
        $this->terapkanKunciKeSesi();

        if (! session()->has('sbl_tipe')) {
            return redirect()->route('customer.index');
        }

        // Sumber katalog yang sama dengan /stok dan /api/menu.
        $katalog = new MenuKatalog;
        $menuByKategori = $katalog->formatUntukPelanggan();
        $menuFlat = $katalog->formatMenuFlat($menuByKategori);
        $kuah = Kuah::where('aktif', 1)->orderBy('id')->get(['id', 'nama', 'harga']);
        $levels = $this->levelPedasAktif();
        $jenisKuah = $this->jenisKuahAktif();

        [$editData, $editInvalid] = $this->muatEditData($request);
        $orang = $this->namaOrang();

        return Inertia::render('Customer/Menu', [
            'nama' => session('sbl_nama') ?: ($orang[0] ?? null),
            'panggilan' => session('sbl_panggilan') ?: session('sbl_nama'),
            'orang' => $orang,
            'jumlahOrang' => count($orang),
            'needsProfile' => count($orang) === 0 || ! session()->has('sbl_pelanggan_id'),
            'qr' => (bool) session('sbl_qr'),
            'scanLocked' => $this->tipeTerkunci(),
            'scanSumber' => $this->sumberScan(),
            'mejaList' => Meja::where('aktif', 1)->orderBy('nomor_meja')->pluck('nomor_meja')->values(),
            'tipe' => $this->tipeEfektif(),
            'meja' => $this->mejaEfektif(),
            'kategori' => $menuByKategori,
            'katalogVersi' => $katalog->versi(),
            'kuahList' => $kuah->map(fn ($k) => ['id' => $k->id, 'nama' => $k->nama, 'harga' => (float) $k->harga])->values(),
            'menuFlat' => $menuFlat,
            'jenisKuahList' => $jenisKuah,
            'levelList' => $levels,
            'levelMap' => collect($levels)->mapWithKeys(fn ($l) => [$l['level'] => $l['surcharge']]),
            'levelNamaMap' => collect($levels)->mapWithKeys(fn ($l) => [$l['level'] => $l['nama_level']]),
            'editData' => $editData,
            'editInvalid' => $editInvalid,
        ]);
    }

    public function checkout()
    {
        $this->ensureCustomer();

        $katalog = new MenuKatalog;
        $menuByKategori = $katalog->formatUntukPelanggan();

        $levels = $this->levelPedasAktif();

        return Inertia::render('Customer/Checkout', [
            'nama' => session('sbl_nama'),
            'panggilan' => session('sbl_panggilan') ?: session('sbl_nama'),
            'orang' => $this->namaOrang(),
            'qr' => (bool) session('sbl_qr'),
            'lockedTipe' => $this->tipeTerkunci() ? $this->tipeEfektif() : null,
            'tipe' => $this->tipeEfektif(),
            'meja' => $this->mejaEfektif(),
            'menuFlat' => $katalog->formatMenuFlat($menuByKategori),
            'katalogVersi' => $katalog->versi(),
            'jenisKuahList' => $this->jenisKuahAktif(),
            'levelList' => $levels,
            'levelMap' => collect($levels)->mapWithKeys(fn ($l) => [(string) $l['level'] => $l['surcharge']]),
            'kuahList' => Kuah::where('aktif', 1)->orderBy('id')->get(['id', 'nama', 'harga'])
                ->map(fn ($k) => ['id' => $k->id, 'nama' => $k->nama, 'harga' => (float) $k->harga])
                ->values(),
            'qrisAktif' => $this->qrisAktif(),
        ]);
    }

    public function storeOrder(StoreOrderRequest $request)
    {
        $this->ensureCustomer();

        // Payload baru mengirim daftar `orang`; payload lama (satu racikan)
        // tetap diterima agar API dan test lama berjalan seperti biasa.
        $payload = $request->validated();
        $pakaiOrang = array_key_exists('orang', $payload);
        $orangPayload = $pakaiOrang
            ? $payload['orang']
            : [[
                'nama' => session('sbl_nama'),
                'kuah_id' => $payload['kuah_id'] ?? null,
                'level' => $payload['level'],
                'jenis_seblak' => $payload['jenis_seblak'] ?? null,
                'catatan' => null,
                'items' => $payload['items'],
            ]];

        $idPelanggan = (int) session('sbl_pelanggan_id');
        $catatan = ($payload['catatan'] ?? '') ?: null;
        $editKode = trim((string) ($payload['edit_kode'] ?? ''));
        $metodeBayar = $payload['metode_bayar'] ?? 'tunai';
        if ($metodeBayar === 'qris' && ! $this->qrisAktif()) {
            throw ValidationException::withMessages([
                'metode_bayar' => 'Pembayaran QRIS belum tersedia. Silakan pilih Bayar di Kasir atau hubungi kasir.',
            ]);
        }
        $attempts = 0;

        // Seluruh validasi, penguncian baris stok, pemotongan stok, serta
        // penulisan pesanan terjadi di satu transaksi atomik. Bila konflik
        // bersamaan muncul, transaksi di-rollback penuh lalu dicoba ulang.
        while (true) {
            try {
                $result = DB::transaction(function () use ($orangPayload, $idPelanggan, $editKode, $catatan, $metodeBayar) {
                    $this->validasiKunciQrCheckout();

                    $editPesanan = null;
                    if ($editKode !== '') {
                        $editPesanan = Pesanan::where('kode', $editKode)
                            ->where('id_pelanggan', $idPelanggan)
                            ->lockForUpdate()
                            ->first();

                        if (! $editPesanan) {
                            Telemetry::record('checkout.edit_conflict', ['reason' => 'not_found']);

                            abort(response()->json(['ok' => false, 'message' => 'Pesanan tidak ditemukan atau bukan milik Anda.'], 403));
                        }
                        if ($editPesanan->status_pembayaran !== 'pending' || $editPesanan->status_pesanan !== 'baru') {
                            Telemetry::record('checkout.edit_conflict', ['reason' => 'already_processed']);

                            abort(response()->json(['ok' => false, 'message' => 'Pesanan sudah diproses kasir dan tidak dapat diubah lagi.'], 409));
                        }
                    }

                    $stok = $this->kunciDanValidasiStok($orangPayload, $editPesanan);
                    $racikan = $this->susunRacikan($orangPayload, $stok['menu']);
                    $agregat = [
                        'subtotal' => round(collect($racikan)->sum('harga_subtotal'), 2),
                        'kuah' => round(collect($racikan)->sum('harga_kuah'), 2),
                        'jenis_kuah' => round(collect($racikan)->sum('harga_jenis_kuah'), 2),
                        'surcharge' => round(collect($racikan)->sum('surcharge_level'), 2),
                    ];
                    $agregat['total'] = round($agregat['subtotal'] + $agregat['kuah'] + $agregat['jenis_kuah'] + $agregat['surcharge'], 2);

                    $this->terapkanPotonganStok($stok);

                    $hasil = $editPesanan
                        ? $this->simpanPembaruanPesanan($editPesanan, $racikan, $agregat, $catatan, $metodeBayar)
                        : $this->simpanPesananBaru($idPelanggan, $racikan, $agregat, $catatan, $metodeBayar);

                    Telemetry::record('checkout.success', [
                        'mode' => $editPesanan ? 'edit' : 'new',
                        'orang' => count($racikan),
                        'total_qty' => array_sum($stok['permintaan']),
                        'total' => $agregat['total'],
                        'tipe' => $this->tipeEfektif(),
                    ]);

                    return $hasil;
                }, 3);

                break;
            } catch (QueryException $e) {
                if (++$attempts < 3 && $this->isTransientConcurrency($e)) {
                    Telemetry::record('checkout.concurrency_retry', ['attempt' => $attempts]);

                    continue;
                }

                Telemetry::record('checkout.failed', ['reason' => 'database', 'attempt' => $attempts]);

                return response()->json([
                    'ok' => false,
                    'message' => 'Terjadi konflik transaksi bersamaan. Muat ulang halaman lalu coba lagi.',
                    'kode' => 'konflik_transaksi',
                ], 409);
            }
        }

        $status = $result['status'];
        unset($result['status']);

        $payloadResp = ['ok' => true, 'metode_bayar' => $metodeBayar] + $result;
        if (($payloadResp['metode_bayar'] ?? $metodeBayar) === 'qris') {
            $payloadResp['redirect_url'] = route('customer.qris', ['kode' => $payloadResp['kode']]);
            $payloadResp['status_url'] = route('customer.qris.status', ['kode' => $payloadResp['kode']]);
        } else {
            $payloadResp['redirect_url'] = route('customer.success', ['kode' => $payloadResp['kode']]);
        }

        return response()->json($payloadResp, $status);
    }

    /**
     * Kunci tipe/meja dari QR tidak boleh berubah di tengah sesi checkout.
     */
    private function validasiKunciQrCheckout(): void
    {
        if (! $this->tipeTerkunci()) {
            return;
        }

        $tipe = $this->tipeEfektif();
        $meja = $tipe === 'dine-in' ? $this->mejaEfektif() : null;

        $mejaAktif = $meja === null || Meja::where('nomor_meja', $meja)->where('aktif', 1)->exists();
        if ($mejaAktif) {
            return;
        }

        Telemetry::record('checkout.qr_lock_conflict', ['tipe' => $tipe]);

        abort(response()->json([
            'ok' => false,
            'message' => 'Meja dari QR tidak lagi aktif. Silakan pindah ke meja lain atau hubungi kasir.',
            'kode' => 'qr_lock_conflict',
        ], 409));
    }

    /**
     * Kunci baris menu_item yang terlibat lalu validasi ketersediaan stok
     * dengan memperhitungkan reservasi lama dari pesanan yang sedang diedit.
     *
     * @param  array<int, array<string, mixed>>  $orangPayload
     * @return array{menu: Collection<int, MenuItem>, permintaan: array<int, int>, dilepas: array<int, int>}
     */
    private function kunciDanValidasiStok(array $orangPayload, ?Pesanan $editPesanan): array
    {
        $permintaan = [];
        foreach ($orangPayload as $p) {
            foreach ($p['items'] as $row) {
                $id = (int) $row['id'];
                $permintaan[$id] = ($permintaan[$id] ?? 0) + (int) $row['qty'];
            }
        }

        $idLama = [];
        $dilepas = [];
        if ($editPesanan) {
            foreach ($editPesanan->details()->get(['id_menu_item', 'qty']) as $d) {
                $id = (int) $d->id_menu_item;
                if ($id > 0) {
                    $idLama[] = $id;
                    $dilepas[$id] = ($dilepas[$id] ?? 0) + (int) $d->qty;
                }
            }
        }

        // Kunci semua item yang terlibat, termasuk item lama yang akan
        // dikembalikan stoknya saat edit menghapus item tersebut.
        $semuaId = array_values(array_unique(array_merge(array_keys($permintaan), $idLama)));
        $menu = $semuaId === []
            ? collect()
            : MenuItem::whereIn('id', $semuaId)->lockForUpdate()->get()->keyBy('id');

        foreach ($permintaan as $id => $qty) {
            $item = $menu->get($id);
            $dilepasItem = $dilepas[$id] ?? 0;

            if (! $item) {
                Telemetry::record('checkout.item_unavailable', [
                    'menu_item_id' => $id,
                    'mode' => $editPesanan ? 'edit' : 'new',
                ]);

                abort(response()->json([
                    'ok' => false,
                    'message' => 'Ada item yang sudah tidak tersedia. Muat ulang halaman menu lalu coba lagi.',
                    'kode' => 'item_habis',
                ], 409));
            }

            // Cek stok lebih dulu agar item yang nonaktif karena stok 0 tetap
            // menghasilkan pesan stok habis yang jelas.
            if ($item->stok !== null) {
                $tersedia = (int) $item->stok + $dilepasItem;
                if ($tersedia < $qty) {
                    Telemetry::record('checkout.stock_exhausted', [
                        'menu_item_id' => $id,
                        'diminta' => $qty,
                        'tersedia' => $tersedia,
                        'mode' => $editPesanan ? 'edit' : 'new',
                    ]);

                    abort(response()->json([
                        'ok' => false,
                        'message' => 'Stok "'.$item->nama.'" tidak mencukupi (tersisa '.$tersedia.').',
                        'kode' => 'stok_habis',
                    ], 409));
                }
            }

            // Bila staf menonaktifkan item di tengah sesi, tolak dengan 409 agar
            // klien menyegarkan katalog terlebih dahulu.
            if (! (bool) $item->aktif && $dilepasItem === 0) {
                Telemetry::record('checkout.item_unavailable', [
                    'menu_item_id' => $id,
                    'mode' => $editPesanan ? 'edit' : 'new',
                ]);

                abort(response()->json([
                    'ok' => false,
                    'message' => 'Ada item yang sudah tidak tersedia. Muat ulang halaman menu lalu coba lagi.',
                    'kode' => 'item_habis',
                ], 409));
            }
        }

        return ['menu' => $menu, 'permintaan' => $permintaan, 'dilepas' => $dilepas];
    }

    /**
     * Potong stok secara atomik; pada edit, reservasi lama dikembalikan lebih
     * dulu sehingga jumlah pemotongan bersih = permintaan baru - reservasi lama.
     *
     * @param  array{menu: Collection<int, MenuItem>, permintaan: array<int, int>, dilepas: array<int, int>}  $stok
     */
    private function terapkanPotonganStok(array $stok): void
    {
        // Gabungkan item yang diminta dan item lama yang dilepas pada edit,
        // sehingga item yang dihapus dari pesanan otomatis mendapatkan kembali
        // stoknya dalam transaksi yang sama.
        $semuaId = array_values(array_unique(array_merge(
            array_keys($stok['permintaan']),
            array_keys($stok['dilepas']),
        )));

        foreach ($semuaId as $id) {
            $item = $stok['menu']->get($id);
            if (! $item || $item->stok === null) {
                continue;
            }

            $diminta = (int) ($stok['permintaan'][$id] ?? 0);
            $dilepas = (int) ($stok['dilepas'][$id] ?? 0);
            $delta = $diminta - $dilepas;
            if ($delta === 0) {
                continue;
            }

            $stokSebelum = (int) $item->stok;
            $tersisa = $stokSebelum - $delta;
            if ($tersisa < 0) {
                abort(response()->json([
                    'ok' => false,
                    'message' => 'Stok "'.$item->nama.'" berubah saat checkout. Silakan coba lagi.',
                    'kode' => 'stok_habis',
                ], 409));
            }

            // Item yang habis karena pemotongan ini dinonaktifkan; saat
            // reservasi dilepas (edit/batal) dan stok kembali > 0, aktifkan lagi.
            $aktif = $tersisa > 0 && ((bool) $item->aktif || $stokSebelum === 0);

            MenuItem::where('id', $id)->update(['stok' => $tersisa, 'aktif' => $aktif]);
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $orangPayload
     * @param  Collection<int, MenuItem>  $menu
     * @return array<int, array<string, mixed>>
     */
    private function susunRacikan(array $orangPayload, $menu): array
    {
        $racikan = [];

        foreach (array_values($orangPayload) as $index => $p) {
            $nama = trim((string) $p['nama']);
            if ($nama === '') {
                return response()->json(['ok' => false, 'message' => 'Nama pemesan wajib diisi.'], 422)->throwResponse();
            }

            // Kuah lama tidak lagi dipilih di UI baru, tapi payload lama tetap
            // diterima agar checkout/pesanan lama tidak rusak.
            $kuah = null;
            $kuahId = $p['kuah_id'] ?? null;
            if ($kuahId !== null && $kuahId !== '') {
                $kuah = Kuah::where('id', $kuahId)->where('aktif', 1)->first();
                if (! $kuah) {
                    return response()->json(['ok' => false, 'message' => 'Kuah tidak tersedia.'], 422)->throwResponse();
                }
            }

            $levelRow = LevelPedas::where('level', $p['level'])->first();
            if (! $levelRow) {
                return response()->json(['ok' => false, 'message' => 'Level pedas tidak valid.'], 422)->throwResponse();
            }
            if (Schema::hasColumn('level_pedas', 'aktif') && ! (bool) $levelRow->aktif) {
                return response()->json(['ok' => false, 'message' => 'Level pedas tidak tersedia.'], 422)->throwResponse();
            }
            $surcharge = (float) ($levelRow->surcharge ?? 0);

            $jenisKode = isset($p['jenis_seblak']) && trim((string)$p['jenis_seblak']) !== '' ? trim((string)$p['jenis_seblak']) : 'kuah';
            $hargaJenisKuah = 0.0;
            if (Schema::hasTable('jenis_kuah')) {
                $jenisRow = JenisKuah::where('kode', $jenisKode)->first();
                if (! $jenisRow) {
                    // fallback kompatibilitas: izinkan kode lama yang dikenal
                    if (! in_array($jenisKode, ['nyemek','kuah','kuah_banyak'], true)) {
                        return response()->json(['ok' => false, 'message' => 'Jenis seblak/kuah tidak valid.'], 422)->throwResponse();
                    }
                } else {
                    if (! (bool) $jenisRow->aktif) {
                        return response()->json(['ok' => false, 'message' => 'Jenis seblak/kuah tidak tersedia.'], 422)->throwResponse();
                    }
                    $hargaJenisKuah = (float) ($jenisRow->harga_tambahan ?? 0);
                }
            } else {
                if (! in_array($jenisKode, ['nyemek','kuah','kuah_banyak'], true)) {
                    return response()->json(['ok' => false, 'message' => 'Jenis seblak/kuah tidak valid.'], 422)->throwResponse();
                }
            }
            $detail = [];
            foreach ($p['items'] as $row) {
                $item = $menu->get((int) $row['id']);
                if (! $item) {
                    continue;
                }
                $qty = (int) $row['qty'];
                // Snapshot harga & nama dari baris yang sudah dikunci: riwayat
                // tidak berubah meski staf mengubah nama/harga topping nanti.
                $detail[] = [
                    'id_menu_item' => $item->id,
                    'nama_barang' => $item->nama,
                    'harga_satuan' => (float) $item->harga_satuan,
                    'qty' => $qty,
                    'catatan' => trim((string) ($row['catatan'] ?? '')) ?: null,
                    'subtotal' => round((float) $item->harga_satuan * $qty, 2),
                ];
            }
            if (empty($detail)) {
                return response()->json(['ok' => false, 'message' => 'Item pesanan tidak valid.'], 400)->throwResponse();
            }

            $subtotal = round(collect($detail)->sum('subtotal'), 2);
            $hargaKuah = $kuah ? (float) $kuah->harga : 0.0;
            $totalOrang = round($subtotal + $hargaKuah + $hargaJenisKuah + $surcharge, 2);

            $racikan[] = [
                'nama_orang' => $nama,
                'urutan' => $index + 1,
                'id_kuah' => $kuah?->id,
                'level' => (int) $p['level'],
                'jenis_seblak' => $jenisKode,
                'catatan' => trim((string) ($p['catatan'] ?? '')) ?: null,
                'harga_subtotal' => $subtotal,
                'harga_kuah' => $hargaKuah,
                'harga_jenis_kuah' => $hargaJenisKuah,
                'surcharge_level' => $surcharge,
                'tot_harga' => $totalOrang,
                'details' => $detail,
            ];
        }

        return $racikan;
    }

    /**
     * @param  array<int, array<string, mixed>>  $racikan
     * @param  array{subtotal: float, kuah: float, surcharge: float, total: float}  $agregat
     * @return array{kode: string, total: float, edit: bool, status: int}
     */
    private function simpanPembaruanPesanan(
        Pesanan $pesanan,
        array $racikan,
        array $agregat,
        ?string $catatan,
        string $metodeBayar = 'tunai',
    ): array {
        $pertama = $racikan[0];
        $pesanan->update([
            'nama_pelanggan' => session('sbl_nama') ?: $pertama['nama_orang'],
            'jumlah_orang' => count($racikan),
            'no_meja' => $this->mejaEfektif(),
            'tipe' => $this->tipeEfektif(),
            'id_kuah' => $pertama['id_kuah'],
            'level' => $pertama['level'],
            'jenis_seblak' => $pertama['jenis_seblak'],
            'metode_bayar' => $metodeBayar,
            'rasa' => null,
            'harga_subtotal' => $agregat['subtotal'],
            'harga_kuah' => $agregat['kuah'],
            'harga_jenis_kuah' => $agregat['jenis_kuah'] ?? 0,
            'surcharge_level' => $agregat['surcharge'],
            'tot_harga' => $agregat['total'],
            'catatan' => $catatan,
            'diperbarui_pada' => now(),
        ]);

        $pesanan->details()->delete();
        $pesanan->racikan()->delete();
        $this->simpanRacikan($pesanan, $racikan);

        PesananLog::create([
            'id_pesanan' => $pesanan->id,
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
            'keterangan' => 'Pelanggan memperbarui pesanan',
            'dibuat_pada' => now(),
        ]);

        return ['kode' => $pesanan->kode, 'total' => $agregat['total'], 'edit' => true, 'status' => 200];
    }

    /**
     * @param  array<int, array<string, mixed>>  $racikan
     * @param  array{subtotal: float, kuah: float, surcharge: float, total: float}  $agregat
     * @return array{kode: string, total: float, status: int}
     */
    private function simpanPesananBaru(
        int $idPelanggan,
        array $racikan,
        array $agregat,
        ?string $catatan,
        string $metodeBayar = 'tunai',
    ): array {
        $kode = $this->generateKode();
        $pertama = $racikan[0];

        $pesanan = Pesanan::create([
            'kode' => $kode,
            'id_pelanggan' => $idPelanggan,
            'nama_pelanggan' => session('sbl_nama') ?: $pertama['nama_orang'],
            'jumlah_orang' => count($racikan),
            'no_meja' => $this->mejaEfektif(),
            'tipe' => $this->tipeEfektif(), 'metode_bayar' => $metodeBayar,
            'id_kuah' => $pertama['id_kuah'],
            'level' => $pertama['level'],
            'jenis_seblak' => $pertama['jenis_seblak'],
            'harga_subtotal' => $agregat['subtotal'],
            'harga_kuah' => $agregat['kuah'],
            'harga_jenis_kuah' => $agregat['jenis_kuah'] ?? 0,
            'surcharge_level' => $agregat['surcharge'],
            'tot_harga' => $agregat['total'],
            'status_pembayaran' => 'pending', 'status_pesanan' => 'baru',
            'catatan' => $catatan, 'dibuat_pada' => now(), 'diperbarui_pada' => now(),
        ]);

        $this->simpanRacikan($pesanan, $racikan);

        PesananLog::create([
            'id_pesanan' => $pesanan->id,
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
            'keterangan' => 'Pesanan dibuat',
            'dibuat_pada' => now(),
        ]);

        return ['kode' => $kode, 'total' => $agregat['total'], 'status' => 201];
    }

    /**
     * @param  array<int, array<string, mixed>>  $racikan
     */
    private function simpanRacikan(Pesanan $pesanan, array $racikan): void
    {
        foreach ($racikan as $orang) {
            /** @var PesananRacikan $model */
            $model = $pesanan->racikan()->create(collect($orang)->except('details')->all());

            foreach ($orang['details'] as $detail) {
                $model->details()->create($detail + ['id_pesanan' => $pesanan->id]);
            }
        }
    }

    /**
     * @return array{0: ?array<string, mixed>, 1: bool}
     */
    private function muatEditData(Request $request): array
    {
        $editKode = trim((string) $request->query('edit', ''));
        if ($editKode === '') {
            return [null, false];
        }

        $pesanan = Pesanan::where('kode', $editKode)
            ->where('id_pelanggan', session('sbl_pelanggan_id'))
            ->where('status_pembayaran', 'pending')
            ->where('status_pesanan', 'baru')
            ->with(['details', 'racikan.details'])
            ->first();

        if (! $pesanan) {
            return [null, true];
        }

        $orang = [];
        if ($pesanan->racikan->isNotEmpty()) {
            foreach ($pesanan->racikan as $r) {
                $items = [];
                $itemCatatan = [];
                foreach ($r->details as $d) {
                    if ($d->id_menu_item) {
                        $items[(string) $d->id_menu_item] = (int) $d->qty;
                        if ($d->catatan) {
                            $itemCatatan[(string) $d->id_menu_item] = $d->catatan;
                        }
                    }
                }
                $orang[] = [
                    'nama' => $r->nama_orang,
                    'kuahId' => $r->id_kuah !== null ? (int) $r->id_kuah : null,
                    'level' => (int) $r->level,
                    'jenisSeblak' => $r->jenis_seblak,
                    'catatan' => (string) ($r->catatan ?? ''),
                    'items' => $items,
                    'itemCatatan' => $itemCatatan,
                ];
            }
        } else {
            // Pesanan lama hanya punya satu racikan di kolom pesanan.
            $items = [];
            $itemCatatan = [];
            foreach ($pesanan->details as $d) {
                if ($d->id_menu_item) {
                    $items[(string) $d->id_menu_item] = (int) $d->qty;
                    if ($d->catatan) {
                        $itemCatatan[(string) $d->id_menu_item] = $d->catatan;
                    }
                }
            }
            $orang[] = [
                'nama' => $pesanan->nama_pelanggan,
                'kuahId' => $pesanan->id_kuah !== null ? (int) $pesanan->id_kuah : null,
                'level' => (int) $pesanan->level,
                'jenisSeblak' => $pesanan->jenis_seblak,
                'catatan' => '',
                'items' => $items,
                'itemCatatan' => $itemCatatan,
            ];
        }

        $pertama = $orang[0];

        return [[
            'kode' => $pesanan->kode,
            'orang' => $orang,
            'kuahId' => $pertama['kuahId'],
            'level' => $pertama['level'],
            'jenisSeblak' => $pertama['jenisSeblak'],
            'catatan' => (string) ($pesanan->catatan ?? ''),
            'items' => $pertama['items'],
            'itemCatatan' => $pertama['itemCatatan'],
        ], false];
    }

    public function qris(Request $request, string $kode)
    {
        $this->ensureCustomer();
        $pesanan = Pesanan::where('kode', $kode)
            ->where('id_pelanggan', session('sbl_pelanggan_id'))
            ->firstOrFail();

        if ($pesanan->metode_bayar !== 'qris') {
            return redirect()->route('customer.success', ['kode' => $pesanan->kode]);
        }

        if ($pesanan->status_pembayaran === 'lunas') {
            return redirect()->route('customer.success', ['kode' => $pesanan->kode]);
        }

        if ($pesanan->status_pembayaran === 'batal') {
            return redirect()->route('customer.menu')->with('error', 'Pesanan QRIS ini sudah dibatalkan.');
        }

        return Inertia::render('Customer/Qris', [
            'pesanan' => $this->payloadStatusPesanan($pesanan),
            'qrisAktif' => $this->qrisAktif(),
            'statusUrl' => route('customer.qris.status', ['kode' => $pesanan->kode]),
            'cancelUrl' => route('customer.qris.cancel', ['kode' => $pesanan->kode]),
            'cashUrl' => route('customer.qris.to_cash', ['kode' => $pesanan->kode]),
            'successUrl' => route('customer.success', ['kode' => $pesanan->kode]),
        ]);
    }

    public function qrisStatus(Request $request, string $kode)
    {
        $pelangganId = (int) session('sbl_pelanggan_id');
        if ($pelangganId <= 0 || ! session()->has('sbl_nama') || ! session()->has('sbl_tipe')) {
            return response()->json(['ok' => false, 'message' => 'Sesi pelanggan tidak valid.', 'kode_error' => 'sesi_tidak_valid'], 403);
        }

        $pesanan = Pesanan::where('kode', $kode)->where('id_pelanggan', $pelangganId)->first();
        if (! $pesanan) {
            return response()->json(['ok' => false, 'message' => 'Pesanan tidak ditemukan.', 'kode_error' => 'tidak_ditemukan'], 404);
        }

        return response()->json([
            'ok' => true,
            'kode' => $pesanan->kode,
            'status_pembayaran' => $pesanan->status_pembayaran,
            'status_pesanan' => $pesanan->status_pesanan,
            'metode_bayar' => $pesanan->metode_bayar,
            'redirect_url' => $pesanan->status_pembayaran === 'lunas'
                ? route('customer.success', ['kode' => $pesanan->kode])
                : null,
            'updated_at' => optional($pesanan->diperbarui_pada)->toIso8601String(),
        ]);
    }

    public function cancelQris(Request $request, string $kode)
    {
        $this->ensureCustomer();

        $hasil = DB::transaction(function () use ($kode) {
            $pesanan = Pesanan::where('kode', $kode)
                ->where('id_pelanggan', session('sbl_pelanggan_id'))
                ->lockForUpdate()
                ->first();

            if (! $pesanan) {
                abort(response()->json(['ok' => false, 'message' => 'Pesanan tidak ditemukan.'], 404));
            }
            if ($pesanan->metode_bayar !== 'qris') {
                abort(response()->json(['ok' => false, 'message' => 'Pesanan ini bukan pembayaran QRIS.'], 422));
            }
            if ($pesanan->status_pembayaran === 'lunas') {
                return ['ok' => false, 'status' => 409, 'message' => 'Pesanan sudah diverifikasi lunas dan tidak dapat dibatalkan.', 'redirect_url' => route('customer.success', ['kode' => $pesanan->kode])];
            }
            if ($pesanan->status_pembayaran === 'batal') {
                return ['ok' => true, 'status' => 200, 'message' => 'Pesanan sudah dibatalkan.', 'redirect_url' => route('customer.menu')];
            }
            if ($pesanan->status_pembayaran !== 'pending' || $pesanan->status_pesanan !== 'baru') {
                abort(response()->json(['ok' => false, 'message' => 'Pesanan sudah diproses kasir dan tidak dapat dibatalkan.'], 409));
            }

            $this->kembalikanStok($pesanan);
            $pesanan->update([
                'status_pembayaran' => 'batal',
                'status_pesanan' => 'batal',
                'diperbarui_pada' => now(),
            ]);
            PesananLog::create([
                'id_pesanan' => $pesanan->id,
                'status_pembayaran' => 'batal',
                'status_pesanan' => 'batal',
                'keterangan' => 'Pesanan QRIS dibatalkan oleh pelanggan sebelum verifikasi kasir',
                'dibuat_pada' => now(),
            ]);

            return ['ok' => true, 'status' => 200, 'message' => 'Pesanan QRIS dibatalkan.', 'redirect_url' => route('customer.menu')];
        });

        $status = $hasil['status'];
        unset($hasil['status']);

        return response()->json($hasil, $status);
    }

    public function changeQrisToCash(Request $request, string $kode)
    {
        $this->ensureCustomer();

        $hasil = DB::transaction(function () use ($kode) {
            $pesanan = Pesanan::where('kode', $kode)
                ->where('id_pelanggan', session('sbl_pelanggan_id'))
                ->lockForUpdate()
                ->first();

            if (! $pesanan) {
                abort(response()->json(['ok' => false, 'message' => 'Pesanan tidak ditemukan.'], 404));
            }
            if ($pesanan->metode_bayar !== 'qris') {
                abort(response()->json(['ok' => false, 'message' => 'Pesanan ini bukan pembayaran QRIS.'], 422));
            }
            if ($pesanan->status_pembayaran === 'lunas') {
                return ['ok' => false, 'status' => 409, 'message' => 'Pesanan sudah diverifikasi lunas.', 'redirect_url' => route('customer.success', ['kode' => $pesanan->kode])];
            }
            if ($pesanan->status_pembayaran === 'batal') {
                return ['ok' => false, 'status' => 409, 'message' => 'Pesanan sudah dibatalkan.', 'redirect_url' => route('customer.menu')];
            }
            if ($pesanan->status_pembayaran !== 'pending' || $pesanan->status_pesanan !== 'baru') {
                abort(response()->json(['ok' => false, 'message' => 'Pesanan sudah diproses kasir dan tidak dapat diubah.'], 409));
            }

            $pesanan->update([
                'metode_bayar' => 'tunai',
                'diperbarui_pada' => now(),
            ]);
            PesananLog::create([
                'id_pesanan' => $pesanan->id,
                'status_pembayaran' => $pesanan->status_pembayaran,
                'status_pesanan' => $pesanan->status_pesanan,
                'keterangan' => 'Metode pembayaran diubah dari QRIS menjadi Bayar di Kasir oleh pelanggan',
                'dibuat_pada' => now(),
            ]);

            return ['ok' => true, 'status' => 200, 'message' => 'Metode pembayaran diubah ke Bayar di Kasir.', 'redirect_url' => route('customer.success', ['kode' => $pesanan->kode])];
        });

        $status = $hasil['status'];
        unset($hasil['status']);

        return response()->json($hasil, $status);
    }

    public function success(string $kode)
    {
        $this->ensureCustomer();
        $pesanan = Pesanan::with(['details', 'kuah', 'racikan.kuah', 'racikan.details'])
            ->where('kode', $kode)
            ->where('id_pelanggan', session('sbl_pelanggan_id'))
            ->firstOrFail();

        if ($pesanan->metode_bayar === 'qris' && $pesanan->status_pembayaran === 'pending') {
            return redirect()->route('customer.qris', ['kode' => $pesanan->kode]);
        }

        return Inertia::render('Customer/Success', [
            'pesanan' => $pesanan,
            'qrisAktif' => $this->qrisAktif(),
        ]);
    }

    /**
     * Terapkan mode dari hasil scan QR. Mengembalikan true bila permintaan
     * membawa parameter QR yang valid.
     */
    private function terapkanScan(Request $request): bool
    {
        $tipeQr = $request->query('tipe');
        $qrMeja = (int) $request->query('meja', 0);
        $mejaList = Meja::where('aktif', 1)->pluck('nomor_meja');
        $mejaValid = $qrMeja > 0 && $mejaList->contains($qrMeja);

        if (! $mejaValid && $tipeQr !== 'takeaway') {
            return false;
        }

        $tipe = $mejaValid ? 'dine-in' : 'takeaway';
        $meja = $mejaValid ? $qrMeja : null;

        $request->session()->put('sbl_tipe', $tipe);
        $request->session()->put('sbl_meja', $meja);
        $request->session()->put('sbl_qr', true);

        // Kunci sumber scan dipertahankan sampai pesanan dibuat.
        $request->session()->put('sbl_tipe_locked', $tipe);
        $request->session()->put('sbl_meja_locked', $meja);

        return true;
    }

    private function tipeTerkunci(): bool
    {
        return in_array(session('sbl_tipe_locked'), ['dine-in', 'takeaway'], true);
    }

    private function tipeEfektif(): string
    {
        if ($this->tipeTerkunci()) {
            return (string) session('sbl_tipe_locked');
        }

        return session('sbl_tipe') === 'takeaway' ? 'takeaway' : 'dine-in';
    }

    private function mejaEfektif(): ?int
    {
        if ($this->tipeEfektif() === 'takeaway') {
            return null;
        }

        if ($this->tipeTerkunci()) {
            $meja = session('sbl_meja_locked');

            return $meja === null || $meja === '' ? null : (int) $meja;
        }

        $meja = session('sbl_meja');

        return $meja ? (int) $meja : null;
    }

    private function sumberScan(): ?string
    {
        if (! $this->tipeTerkunci()) {
            return null;
        }

        return $this->tipeEfektif() === 'takeaway' ? 'QR Kasir' : 'QR Meja';
    }

    /** Samakan session biasa dengan kunci QR sebelum dipakai view/checkout. */
    private function terapkanKunciKeSesi(): void
    {
        if (! $this->tipeTerkunci()) {
            return;
        }

        session([
            'sbl_tipe' => $this->tipeEfektif(),
            'sbl_meja' => $this->mejaEfektif(),
        ]);
    }

    /**
     * @return array<int, string>
     */
    private function namaOrang(): array
    {
        $orang = session('sbl_orang', []);
        if (! is_array($orang)) {
            $orang = [];
        }

        $orang = array_values(array_filter(
            array_map(fn ($nama) => trim((string) $nama), $orang),
            fn ($nama) => $nama !== '',
        ));

        if ($orang === [] && session('sbl_nama')) {
            $orang = [(string) session('sbl_nama')];
        }

        return $orang;
    }

    /**
     * Data QRIS aktif untuk ditampilkan di halaman pelanggan. Tidak pernah
     * memuat data internal pengelola.
     *
     * @return array{id: int, merchant_label: string, foto: ?string, catatan: ?string, diperbarui_pada: ?string}|null
     */

    /**
     * Daftar jenis seblak/kuah aktif untuk menu/checkout. Fallback aman ke 3 jenis bawaan.
     * @return array<int, array<string,mixed>>
     */
    private function jenisKuahAktif(): array
    {
        $defaults = [
            ['id'=>null,'kode'=>'nyemek','nama'=>'Nyemek','harga_tambahan'=>0.0,'urutan'=>1,'aktif'=>true,'deskripsi_singkat'=>'Kuah kental, bumbu meresap'],
            ['id'=>null,'kode'=>'kuah','nama'=>'Kuah Biasa','harga_tambahan'=>0.0,'urutan'=>2,'aktif'=>true,'deskripsi_singkat'=>'Kuah pas, hangat nikmat'],
            ['id'=>null,'kode'=>'kuah_banyak','nama'=>'Kuah Banyak','harga_tambahan'=>0.0,'urutan'=>3,'aktif'=>true,'deskripsi_singkat'=>'Kuah melimpah'],
        ];
        if (!Schema::hasTable('jenis_kuah')) return $defaults;
        $rows = JenisKuah::where('aktif', true)->orderBy('urutan')->orderBy('id')->get(['id','kode','nama','harga_tambahan','urutan','aktif','deskripsi_singkat']);
        if ($rows->isEmpty()) {
            // jika belum ada data aktif, pakai default agar menu/checkout tetap bisa dipakai
            return $defaults;
        }
        return $rows->map(fn($r)=>[
            'id'=>$r->id,'kode'=>$r->kode,'nama'=>$r->nama,'harga_tambahan'=>(float)$r->harga_tambahan,
            'urutan'=>(int)$r->urutan,'aktif'=>(bool)$r->aktif,'deskripsi_singkat'=>$r->deskripsi_singkat,
        ])->values()->all();
    }

    /**
     * Daftar level pedas aktif untuk menu/checkout. Fallback aman ke 6 level
     * bawaan bila tabel/data belum terisi, tanpa mengubah data master.
     * @return array<int, array<string,mixed>>
     */
    private function levelPedasAktif(): array
    {
        $defaults = [
            ['level' => 0, 'nama_level' => 'Lvl 0 - Adem Ayem', 'surcharge' => 0.0],
            ['level' => 1, 'nama_level' => 'Lvl 1 - Hangat', 'surcharge' => 0.0],
            ['level' => 2, 'nama_level' => 'Lvl 2 - Hangat Manja', 'surcharge' => 0.0],
            ['level' => 3, 'nama_level' => 'Lvl 3 - Pedas Galak', 'surcharge' => 0.0],
            ['level' => 4, 'nama_level' => 'Lvl 4 - Bencana', 'surcharge' => 0.0],
            ['level' => 5, 'nama_level' => 'Lvl 5 - Pedas Kiamat', 'surcharge' => 0.0],
        ];
        if (! Schema::hasTable('level_pedas')) return $defaults;

        $q = LevelPedas::query();
        if (Schema::hasColumn('level_pedas', 'aktif')) $q->where('aktif', 1);
        if (Schema::hasColumn('level_pedas', 'urutan')) $q->orderBy('urutan');
        $rows = $q->orderBy('level')->get(['level', 'nama_level', 'surcharge']);
        if ($rows->isEmpty()) {
            return $defaults;
        }

        return $rows->map(fn ($l) => [
            'level' => (int) $l->level,
            'nama_level' => $l->nama_level,
            'surcharge' => (float) $l->surcharge,
        ])->values()->all();
    }

    private function qrisAktif(): ?array
    {
        if (! Schema::hasTable('qris_kasir')) {
            return null;
        }
        $q = QrisKasir::query()->where('aktif', true)->orderByDesc('diperbarui_pada')->orderByDesc('id')->first();
        if (! $q) {
            return null;
        }

        return [
            'id' => $q->id,
            'merchant_label' => $q->merchant_label,
            'foto' => $q->foto,
            'catatan' => $q->catatan,
            'diperbarui_pada' => optional($q->diperbarui_pada)->toDateTimeString(),
        ];
    }

    private function pesananMilikPelanggan(string $kode): Pesanan
    {
        $pesanan = Pesanan::where('kode', $kode)
            ->where('id_pelanggan', session('sbl_pelanggan_id'))
            ->first();

        if (! $pesanan) {
            abort(response()->json([
                'ok' => false,
                'message' => 'Pesanan tidak ditemukan atau bukan milik Anda.',
            ], 404));
        }

        return $pesanan;
    }

    /**
     * @return array<string, mixed>
     */
    private function payloadStatusPesanan(Pesanan $pesanan): array
    {
        return [
            'id' => $pesanan->id,
            'kode' => $pesanan->kode,
            'nama_pelanggan' => $pesanan->nama_pelanggan,
            'tipe' => $pesanan->tipe,
            'no_meja' => $pesanan->no_meja,
            'jumlah_orang' => (int) ($pesanan->jumlah_orang ?? 1),
            'metode_bayar' => $pesanan->metode_bayar,
            'status_pembayaran' => $pesanan->status_pembayaran,
            'status_pesanan' => $pesanan->status_pesanan,
            'tot_harga' => (float) $pesanan->tot_harga,
            'dibuat_pada' => optional($pesanan->dibuat_pada)->toIso8601String(),
            'diperbarui_pada' => optional($pesanan->diperbarui_pada)->toIso8601String(),
        ];
    }

    private function ensureCustomer(): void
    {
        if (! session()->has('sbl_pelanggan_id') || ! session()->has('sbl_nama') || ! session()->has('sbl_tipe')) {
            abort(redirect()->route('customer.index'));
        }

        // Jaga-jaga bila session biasa berubah: kunci QR tetap yang berlaku.
        $this->terapkanKunciKeSesi();
    }

    private function isTransientConcurrency(QueryException $e): bool
    {
        if ($this->isDuplicateKode($e)) {
            return true;
        }

        $pesan = strtolower($e->getMessage());

        return str_contains($pesan, 'deadlock')
            || str_contains($pesan, 'database is locked')
            || str_contains($pesan, 'could not serialize')
            || in_array((string) $e->getCode(), ['40001', '40P01', '1213', '1205'], true);
    }

    private function isDuplicateKode(QueryException $e): bool
    {
        return in_array((string) $e->getCode(), ['23000', '23505'], true)
            && str_contains($e->getMessage(), 'kode');
    }

    /**
     * Kembalikan potongan stok topping milik pesanan pending yang dibatalkan.
     */
    private function kembalikanStok(Pesanan $pesanan): void
    {
        $qtyPerItem = $pesanan->details()
            ->get(['id_menu_item', 'qty'])
            ->filter(fn ($d) => $d->id_menu_item !== null)
            ->groupBy('id_menu_item')
            ->map(fn ($rows) => (int) $rows->sum('qty'));

        if ($qtyPerItem->isEmpty()) {
            return;
        }

        $items = MenuItem::whereIn('id', $qtyPerItem->keys())->lockForUpdate()->get()->keyBy('id');
        foreach ($qtyPerItem as $id => $qty) {
            $item = $items->get($id);
            if (! $item || $item->stok === null) {
                continue;
            }

            $stokSebelum = (int) $item->stok;
            $stokBaru = $stokSebelum + (int) $qty;
            MenuItem::where('id', $id)->update([
                'stok' => $stokBaru,
                'aktif' => $stokBaru > 0 && ((bool) $item->aktif || $stokSebelum === 0),
            ]);
        }
    }

    private function generateKode(): string
    {
        $prefix = 'SBL-'.now()->format('Ymd').'-';

        // Hitung dari nomor urut terbesar yang sudah dipakai, bukan jumlah baris,
        // agar kode tidak terpakai ulang saat ada pesanan yang dihapus.
        $lastSequence = Pesanan::where('kode', 'like', $prefix.'%')
            ->pluck('kode')
            ->map(fn (string $kode) => (int) substr($kode, strlen($prefix)))
            ->max() ?? 0;

        return $prefix.str_pad((string) ($lastSequence + 1), 4, '0', STR_PAD_LEFT);
    }
}
