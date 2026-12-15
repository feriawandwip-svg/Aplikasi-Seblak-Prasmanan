<?php

namespace App\Http\Controllers;

use App\Models\Kategori;
use App\Models\Kuah;
use App\Models\LevelPedas;
use App\Models\Meja;
use App\Models\MenuItem;
use App\Models\Pelanggan;
use App\Models\Pesanan;
use App\Models\PesananLog;
use App\Models\PesananRacikan;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CustomerController extends Controller
{
    /** Batas jumlah orang dalam satu pesanan. */
    private const MAKS_ORANG = 10;

    public function index(Request $request)
    {
        // QR meja (`?meja=2`) maupun QR kasir (`?tipe=takeaway`) langsung
        // membuka halaman menu supaya pelanggan bisa mengisi data di sana.
        if ($this->terapkanScan($request)) {
            return redirect()->route('customer.menu');
        }

        $mejaList = Meja::where('aktif', 1)->orderBy('nomor_meja')->pluck('nomor_meja')->values();

        return Inertia::render('Customer/Index', [
            'mejaList' => $mejaList,
            'prefill' => [
                'nama' => session('sbl_nama'),
                'orang' => $this->namaOrang(),
                'tipe' => session('sbl_tipe', 'dine-in'),
                'meja' => session('sbl_meja'),
            ],
        ]);
    }

    public function start(Request $request)
    {
        $mejaList = Meja::where('aktif', 1)->pluck('nomor_meja')->all();
        $data = $request->validate([
            'nama' => 'nullable|string|max:80',
            'tipe' => 'required|in:dine-in,takeaway',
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
            $nama = trim((string) ($data['nama'] ?? ''));
            if ($nama === '') {
                return back()->withErrors(['orang.0' => 'Nama pemesan wajib diisi.'])->withInput();
            }
            $orang = collect([$nama]);
        }

        $tipe = $data['tipe'];
        $noMeja = null;
        $idMeja = null;
        if ($tipe === 'dine-in') {
            $noMeja = (int) ($data['meja'] ?? 0);
            if (! $noMeja || ! in_array($noMeja, $mejaList, true)) {
                return back()->withErrors(['meja' => 'Nomor meja wajib dipilih.'])->withInput();
            }
            $idMeja = Meja::where('nomor_meja', $noMeja)->where('aktif', 1)->value('id');
        }

        $idPelanggan = (int) session('sbl_pelanggan_id');
        $pelanggan = $idPelanggan ? Pelanggan::find($idPelanggan) : null;
        $transisiBaru = ! $pelanggan;

        if ($pelanggan) {
            // Simpan ulang data saat pelanggan menambah/mengurangi orang atau
            // mengganti tipe/meja di tengah pemesanan.
            $pelanggan->update(['nama_pelanggan' => $orang->first(), 'id_meja' => $idMeja]);
        } else {
            $pelanggan = Pelanggan::create([
                'nama_pelanggan' => $orang->first(),
                'id_meja' => $idMeja,
            ]);
        }

        session([
            'sbl_pelanggan_id' => $pelanggan->id,
            'sbl_nama' => $orang->first(),
            'sbl_orang' => $orang->all(),
            'sbl_jumlah_orang' => $orang->count(),
            'sbl_tipe' => $tipe,
            'sbl_meja' => $noMeja,
        ]);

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

        if (! session()->has('sbl_tipe')) {
            return redirect()->route('customer.index');
        }

        $kategori = Kategori::with(['menuItems' => fn ($query) => $query->where('aktif', 1)->orderBy('id')])
            ->whereHas('menuItems', fn ($query) => $query->where('aktif', 1))
            ->orderBy('urutan')->orderBy('id')->get();
        $kuah = Kuah::where('aktif', 1)->orderBy('id')->get(['id', 'nama', 'harga']);
        $levels = LevelPedas::orderBy('level')->get(['level', 'nama_level', 'surcharge']);

        $menuByKategori = [];
        $menuFlat = [];
        foreach ($kategori as $k) {
            $items = $k->menuItems;
            $menuByKategori[] = [
                'id' => $k->id,
                'kode' => $k->kode,
                'nama' => $k->nama,
                'items' => $items->map(fn ($m) => [
                    'id' => $m->id, 'nama' => $m->nama, 'harga' => (float) $m->harga_satuan, 'satuan' => $m->satuan ?: 'porsi', 'foto' => $m->foto, 'habis' => ! $m->aktif,
                ])->values(),
            ];
            foreach ($items as $m) {
                $menuFlat[$m->id] = ['id' => $m->id, 'nama' => $m->nama, 'harga' => (float) $m->harga_satuan, 'satuan' => $m->satuan ?: 'porsi', 'foto' => $m->foto, 'habis' => ! $m->aktif];
            }
        }

        [$editData, $editInvalid] = $this->muatEditData($request);
        $orang = $this->namaOrang();

        return Inertia::render('Customer/Menu', [
            'nama' => session('sbl_nama') ?: ($orang[0] ?? null),
            'orang' => $orang,
            'jumlahOrang' => count($orang),
            'needsProfile' => count($orang) === 0 || ! session()->has('sbl_pelanggan_id'),
            'qr' => (bool) session('sbl_qr'),
            'mejaList' => Meja::where('aktif', 1)->orderBy('nomor_meja')->pluck('nomor_meja')->values(),
            'tipe' => session('sbl_tipe'),
            'meja' => session('sbl_meja'),
            'kategori' => $menuByKategori,
            'kuahList' => $kuah->map(fn ($k) => ['id' => $k->id, 'nama' => $k->nama, 'harga' => (float) $k->harga])->values(),
            'menuFlat' => $menuFlat,
            'levelMap' => $levels->mapWithKeys(fn ($l) => [$l->level => (float) $l->surcharge]),
            'levelNamaMap' => $levels->mapWithKeys(fn ($l) => [$l->level => $l->nama_level]),
            'editData' => $editData,
            'editInvalid' => $editInvalid,
        ]);
    }

    public function checkout()
    {
        $this->ensureCustomer();

        return Inertia::render('Customer/Checkout', [
            'nama' => session('sbl_nama'),
            'orang' => $this->namaOrang(),
            'tipe' => session('sbl_tipe'),
            'meja' => session('sbl_meja'),
            'levelMap' => LevelPedas::pluck('surcharge', 'level'),
            'kuahList' => Kuah::where('aktif', 1)->orderBy('id')->get(['id', 'nama', 'harga'])
                ->map(fn ($k) => ['id' => $k->id, 'nama' => $k->nama, 'harga' => (float) $k->harga])
                ->values(),
        ]);
    }

    public function storeOrder(Request $request)
    {
        $this->ensureCustomer();

        // Payload baru mengirim daftar `orang`; payload lama (satu racikan)
        // tetap diterima agar API dan test lama berjalan seperti biasa.
        $pakaiOrang = $request->has('orang');
        $aturan = [
            'edit_kode' => 'nullable|string|max:30',
            'catatan' => 'nullable|string|max:255',
        ];

        if ($pakaiOrang) {
            $aturan += [
                'orang' => 'required|array|min:1|max:'.self::MAKS_ORANG,
                'orang.*.nama' => 'required|string|max:80',
                'orang.*.kuah_id' => 'required|integer|exists:kuah,id',
                'orang.*.level' => 'required|integer|exists:level_pedas,level',
                'orang.*.jenis_seblak' => 'nullable|in:nyemek,kuah',
                'orang.*.rasa' => 'nullable|string|max:30',
                'orang.*.catatan' => 'nullable|string|max:255',
                'orang.*.items' => 'required|array|min:1',
                'orang.*.items.*.id' => 'required|integer|exists:menu_item,id',
                'orang.*.items.*.qty' => 'required|integer|min:1|max:99',
                'orang.*.items.*.catatan' => 'nullable|string|max:100',
            ];
        } else {
            $aturan += [
                'items' => 'required|array|min:1',
                'items.*.id' => 'required|integer|exists:menu_item,id',
                'items.*.qty' => 'required|integer|min:1|max:99',
                'items.*.catatan' => 'nullable|string|max:100',
                'kuah_id' => 'required|integer|exists:kuah,id',
                'level' => 'required|integer|exists:level_pedas,level',
                'jenis_seblak' => 'nullable|in:nyemek,kuah',
                'rasa' => 'nullable|string|max:30',
            ];
        }

        $payload = $request->validate($aturan);

        $orangPayload = $pakaiOrang
            ? $payload['orang']
            : [[
                'nama' => session('sbl_nama'),
                'kuah_id' => $payload['kuah_id'],
                'level' => $payload['level'],
                'jenis_seblak' => $payload['jenis_seblak'] ?? null,
                'rasa' => $payload['rasa'] ?? null,
                'catatan' => null,
                'items' => $payload['items'],
            ]];

        $idPelanggan = (int) session('sbl_pelanggan_id');
        $racikan = [];

        foreach (array_values($orangPayload) as $index => $p) {
            $nama = trim((string) $p['nama']);
            if ($nama === '') {
                return response()->json(['ok' => false, 'message' => 'Nama pemesan wajib diisi.'], 422);
            }

            $kuah = Kuah::where('id', $p['kuah_id'])->where('aktif', 1)->first();
            if (! $kuah) {
                return response()->json(['ok' => false, 'message' => 'Kuah tidak tersedia.'], 422);
            }

            $surcharge = (float) (LevelPedas::where('level', $p['level'])->value('surcharge') ?? 0);
            $detail = [];
            foreach ($p['items'] as $row) {
                $menu = MenuItem::find((int) $row['id']);
                if (! $menu) {
                    continue;
                }
                if (! $menu->aktif) {
                    return response()->json(['ok' => false, 'message' => 'Stok "'.$menu->nama.'" sedang habis.'], 409);
                }
                $qty = (int) $row['qty'];
                $detail[] = [
                    'id_menu_item' => $menu->id,
                    'nama_barang' => $menu->nama,
                    'harga_satuan' => (float) $menu->harga_satuan,
                    'qty' => $qty,
                    'catatan' => trim((string) ($row['catatan'] ?? '')) ?: null,
                    'subtotal' => round((float) $menu->harga_satuan * $qty, 2),
                ];
            }
            if (empty($detail)) {
                return response()->json(['ok' => false, 'message' => 'Item pesanan tidak valid.'], 400);
            }

            $subtotal = round(collect($detail)->sum('subtotal'), 2);
            $totalOrang = round($subtotal + (float) $kuah->harga + $surcharge, 2);

            $racikan[] = [
                'nama_orang' => $nama,
                'urutan' => $index + 1,
                'id_kuah' => $kuah->id,
                'level' => (int) $p['level'],
                'jenis_seblak' => $p['jenis_seblak'] ?? null,
                'rasa' => $p['rasa'] ?? null,
                'catatan' => trim((string) ($p['catatan'] ?? '')) ?: null,
                'harga_subtotal' => $subtotal,
                'harga_kuah' => (float) $kuah->harga,
                'surcharge_level' => $surcharge,
                'tot_harga' => $totalOrang,
                'details' => $detail,
            ];
        }

        $agregat = [
            'subtotal' => round(collect($racikan)->sum('harga_subtotal'), 2),
            'kuah' => round(collect($racikan)->sum('harga_kuah'), 2),
            'surcharge' => round(collect($racikan)->sum('surcharge_level'), 2),
        ];
        $agregat['total'] = round($agregat['subtotal'] + $agregat['kuah'] + $agregat['surcharge'], 2);

        $catatan = ($payload['catatan'] ?? '') ?: null;
        $editKode = trim((string) ($payload['edit_kode'] ?? ''));

        $result = $editKode !== ''
            ? $this->updateExistingOrder($editKode, $idPelanggan, $racikan, $agregat, $catatan)
            : $this->createNewOrder($idPelanggan, $racikan, $agregat, $catatan);

        $status = $result['status'];
        unset($result['status']);

        return response()->json(['ok' => true] + $result, $status);
    }

    /**
     * @param  array<int, array<string, mixed>>  $racikan
     * @param  array{subtotal: float, kuah: float, surcharge: float, total: float}  $agregat
     * @return array{kode: string, total: float, edit: bool, status: int}
     */
    private function updateExistingOrder(
        string $editKode,
        int $idPelanggan,
        array $racikan,
        array $agregat,
        ?string $catatan,
    ): array {
        return DB::transaction(function () use ($editKode, $idPelanggan, $racikan, $agregat, $catatan) {
            $pesanan = Pesanan::where('kode', $editKode)
                ->where('id_pelanggan', $idPelanggan)
                ->lockForUpdate()
                ->first();

            if (! $pesanan) {
                abort(response()->json(['ok' => false, 'message' => 'Pesanan tidak ditemukan atau bukan milik Anda.'], 403));
            }
            if ($pesanan->status_pembayaran !== 'pending' || $pesanan->status_pesanan !== 'baru') {
                abort(response()->json(['ok' => false, 'message' => 'Pesanan sudah diproses kasir dan tidak dapat diubah lagi.'], 409));
            }

            $pertama = $racikan[0];
            $pesanan->update([
                'nama_pelanggan' => $pertama['nama_orang'],
                'jumlah_orang' => count($racikan),
                'no_meja' => session('sbl_tipe') === 'dine-in' ? session('sbl_meja') : null,
                'tipe' => session('sbl_tipe'),
                'id_kuah' => $pertama['id_kuah'],
                'level' => $pertama['level'],
                'jenis_seblak' => $pertama['jenis_seblak'],
                'rasa' => $pertama['rasa'],
                'harga_subtotal' => $agregat['subtotal'],
                'harga_kuah' => $agregat['kuah'],
                'surcharge_level' => $agregat['surcharge'],
                'tot_harga' => $agregat['total'],
                'catatan' => $catatan,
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
        });
    }

    /**
     * @param  array<int, array<string, mixed>>  $racikan
     * @param  array{subtotal: float, kuah: float, surcharge: float, total: float}  $agregat
     * @return array{kode: string, total: float, status: int}
     */
    private function createNewOrder(
        int $idPelanggan,
        array $racikan,
        array $agregat,
        ?string $catatan,
    ): array {
        $attempts = 0;

        while (true) {
            try {
                return DB::transaction(function () use ($idPelanggan, $racikan, $agregat, $catatan) {
                    $kode = $this->generateKode();
                    $pertama = $racikan[0];

                    $pesanan = Pesanan::create([
                        'kode' => $kode,
                        'id_pelanggan' => $idPelanggan,
                        'nama_pelanggan' => $pertama['nama_orang'],
                        'jumlah_orang' => count($racikan),
                        'no_meja' => session('sbl_tipe') === 'dine-in' ? session('sbl_meja') : null,
                        'tipe' => session('sbl_tipe'), 'metode_bayar' => 'tunai',
                        'id_kuah' => $pertama['id_kuah'],
                        'level' => $pertama['level'],
                        'jenis_seblak' => $pertama['jenis_seblak'],
                        'rasa' => $pertama['rasa'],
                        'harga_subtotal' => $agregat['subtotal'],
                        'harga_kuah' => $agregat['kuah'],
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
                });
            } catch (QueryException $e) {
                // Permintaan bersamaan bisa menghasilkan kode yang sama; ambil kode berikutnya.
                if (++$attempts >= 3 || ! $this->isDuplicateKode($e)) {
                    throw $e;
                }
            }
        }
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
                    'kuahId' => (int) $r->id_kuah,
                    'level' => (int) $r->level,
                    'jenisSeblak' => $r->jenis_seblak,
                    'rasa' => $r->rasa,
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
                'kuahId' => (int) $pesanan->id_kuah,
                'level' => (int) $pesanan->level,
                'jenisSeblak' => $pesanan->jenis_seblak,
                'rasa' => $pesanan->rasa,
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
            'rasa' => $pertama['rasa'],
            'catatan' => (string) ($pesanan->catatan ?? ''),
            'items' => $pertama['items'],
            'itemCatatan' => $pertama['itemCatatan'],
        ], false];
    }

    public function success(string $kode)
    {
        $this->ensureCustomer();
        $pesanan = Pesanan::with(['details', 'kuah', 'racikan.kuah', 'racikan.details'])
            ->where('kode', $kode)
            ->where('id_pelanggan', session('sbl_pelanggan_id'))
            ->firstOrFail();

        return Inertia::render('Customer/Success', ['pesanan' => $pesanan]);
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

        $request->session()->put('sbl_tipe', $mejaValid ? 'dine-in' : 'takeaway');
        $request->session()->put('sbl_meja', $mejaValid ? $qrMeja : null);
        $request->session()->put('sbl_qr', true);

        return true;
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

    private function ensureCustomer(): void
    {
        if (! session()->has('sbl_pelanggan_id') || ! session()->has('sbl_nama') || ! session()->has('sbl_tipe')) {
            abort(redirect()->route('customer.index'));
        }
    }

    private function isDuplicateKode(QueryException $e): bool
    {
        return in_array((string) $e->getCode(), ['23000', '23505'], true)
            && str_contains($e->getMessage(), 'kode');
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
