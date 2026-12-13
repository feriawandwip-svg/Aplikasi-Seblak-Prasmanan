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
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $mejaList = Meja::where('aktif', 1)->orderBy('nomor_meja')->pluck('nomor_meja')->values();
        $qr = (int) $request->query('meja', 0);
        $tipe = session('sbl_tipe', 'dine-in');
        $meja = session('sbl_meja');
        $nama = session('sbl_nama');
        if ($qr && $mejaList->contains($qr)) {
            $tipe = 'dine-in';
            $meja = $qr;
        }

        return Inertia::render('Customer/Index', [
            'mejaList' => $mejaList,
            'prefill' => ['nama' => $nama, 'tipe' => $tipe, 'meja' => $meja],
        ]);
    }

    public function start(Request $request)
    {
        $mejaList = Meja::where('aktif', 1)->pluck('nomor_meja')->all();
        $data = $request->validate([
            'nama' => 'required|string|max:80',
            'tipe' => 'required|in:dine-in,takeaway',
            'meja' => 'nullable',
        ]);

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

        $pelanggan = Pelanggan::create([
            'nama_pelanggan' => $data['nama'],
            'id_meja' => $idMeja,
        ]);

        session([
            'sbl_pelanggan_id' => $pelanggan->id,
            'sbl_nama' => $data['nama'],
            'sbl_tipe' => $tipe,
            'sbl_meja' => $noMeja,
        ]);
        $request->session()->regenerate();

        return redirect()->route('customer.menu');
    }

    public function menu(Request $request)
    {
        $this->ensureCustomer();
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

        $editData = null;
        $editInvalid = false;
        $editKode = trim((string) $request->query('edit', ''));
        if ($editKode !== '') {
            $pesanan = Pesanan::where('kode', $editKode)
                ->where('id_pelanggan', session('sbl_pelanggan_id'))
                ->where('status_pembayaran', 'pending')
                ->where('status_pesanan', 'baru')
                ->with('details')
                ->first();
            if (! $pesanan) {
                $editInvalid = true;
            } else {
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
                $editData = [
                    'kode' => $pesanan->kode,
                    'kuahId' => (int) $pesanan->id_kuah,
                    'level' => (int) $pesanan->level,
                    'jenisSeblak' => $pesanan->jenis_seblak,
                    'rasa' => $pesanan->rasa,
                    'catatan' => (string) ($pesanan->catatan ?? ''),
                    'items' => $items,
                    'itemCatatan' => $itemCatatan,
                ];
            }
        }

        return Inertia::render('Customer/Menu', [
            'nama' => session('sbl_nama'),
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
            'tipe' => session('sbl_tipe'),
            'meja' => session('sbl_meja'),
            'levelMap' => LevelPedas::pluck('surcharge', 'level'),
        ]);
    }

    public function storeOrder(Request $request)
    {
        $this->ensureCustomer();
        $payload = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.id' => 'required|integer|exists:menu_item,id',
            'items.*.qty' => 'required|integer|min:1|max:99',
            'items.*.catatan' => 'nullable|string|max:100',
            'kuah_id' => 'required|integer|exists:kuah,id',
            'level' => 'required|integer|exists:level_pedas,level',
            'jenis_seblak' => 'nullable|in:nyemek,kuah',
            'rasa' => 'nullable|string|max:30',
            'catatan' => 'nullable|string|max:255',
            'edit_kode' => 'nullable|string|max:30',
        ]);

        $idPelanggan = (int) session('sbl_pelanggan_id');
        $kuah = Kuah::where('id', $payload['kuah_id'])->where('aktif', 1)->first();
        if (! $kuah) {
            return response()->json(['ok' => false, 'message' => 'Kuah tidak tersedia.'], 422);
        }

        $surcharge = (float) (LevelPedas::where('level', $payload['level'])->value('surcharge') ?? 0);
        $detail = [];
        foreach ($payload['items'] as $row) {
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
        $total = round($subtotal + (float) $kuah->harga + $surcharge, 2);
        $catatan = ($payload['catatan'] ?? '') ?: null;
        $editKode = trim((string) ($payload['edit_kode'] ?? ''));

        $result = $editKode !== ''
            ? $this->updateExistingOrder($editKode, $idPelanggan, $kuah, $payload['level'], $payload['jenis_seblak'] ?? null, $payload['rasa'] ?? null, $surcharge, $detail, $subtotal, $total, $catatan)
            : $this->createNewOrder($idPelanggan, $kuah, $payload['level'], $payload['jenis_seblak'] ?? null, $payload['rasa'] ?? null, $surcharge, $detail, $subtotal, $total, $catatan);

        $status = $result['status'];
        unset($result['status']);

        return response()->json(['ok' => true] + $result, $status);
    }

    /**
     * @param  array<int, array<string, mixed>>  $detail
     * @return array{kode: string, total: float, edit: bool, status: int}
     */
    private function updateExistingOrder(
        string $editKode,
        int $idPelanggan,
        Kuah $kuah,
        int $level,
        ?string $jenisSeblak,
        ?string $rasa,
        float $surcharge,
        array $detail,
        float $subtotal,
        float $total,
        ?string $catatan,
    ): array {
        return DB::transaction(function () use ($editKode, $idPelanggan, $kuah, $level, $jenisSeblak, $rasa, $surcharge, $detail, $subtotal, $total, $catatan) {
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

            $pesanan->update([
                'id_kuah' => $kuah->id, 'level' => $level, 'jenis_seblak' => $jenisSeblak, 'rasa' => $rasa,
                'harga_subtotal' => $subtotal,
                'harga_kuah' => $kuah->harga, 'surcharge_level' => $surcharge, 'tot_harga' => $total,
                'catatan' => $catatan,
            ]);
            $pesanan->details()->delete();
            foreach ($detail as $row) {
                $pesanan->details()->create($row);
            }
            PesananLog::create([
                'id_pesanan' => $pesanan->id,
                'status_pembayaran' => 'pending',
                'status_pesanan' => 'baru',
                'keterangan' => 'Pelanggan memperbarui pesanan',
                'dibuat_pada' => now(),
            ]);

            return ['kode' => $pesanan->kode, 'total' => $total, 'edit' => true, 'status' => 200];
        });
    }

    /**
     * @param  array<int, array<string, mixed>>  $detail
     * @return array{kode: string, total: float, status: int}
     */
    private function createNewOrder(
        int $idPelanggan,
        Kuah $kuah,
        int $level,
        ?string $jenisSeblak,
        ?string $rasa,
        float $surcharge,
        array $detail,
        float $subtotal,
        float $total,
        ?string $catatan,
    ): array {
        $attempts = 0;

        while (true) {
            try {
                return DB::transaction(function () use ($idPelanggan, $kuah, $level, $jenisSeblak, $rasa, $surcharge, $detail, $subtotal, $total, $catatan) {
                    $kode = $this->generateKode();

                    $pesanan = Pesanan::create([
                        'kode' => $kode, 'id_pelanggan' => $idPelanggan, 'nama_pelanggan' => session('sbl_nama'),
                        'no_meja' => session('sbl_tipe') === 'dine-in' ? session('sbl_meja') : null,
                        'tipe' => session('sbl_tipe'), 'metode_bayar' => 'tunai', 'id_kuah' => $kuah->id,
                        'level' => $level, 'jenis_seblak' => $jenisSeblak, 'rasa' => $rasa,
                        'harga_subtotal' => $subtotal, 'harga_kuah' => $kuah->harga,
                        'surcharge_level' => $surcharge, 'tot_harga' => $total,
                        'status_pembayaran' => 'pending', 'status_pesanan' => 'baru',
                        'catatan' => $catatan, 'dibuat_pada' => now(), 'diperbarui_pada' => now(),
                    ]);
                    foreach ($detail as $row) {
                        $pesanan->details()->create($row);
                    }
                    PesananLog::create([
                        'id_pesanan' => $pesanan->id,
                        'status_pembayaran' => 'pending',
                        'status_pesanan' => 'baru',
                        'keterangan' => 'Pesanan dibuat',
                        'dibuat_pada' => now(),
                    ]);

                    return ['kode' => $kode, 'total' => $total, 'status' => 201];
                });
            } catch (QueryException $e) {
                // Permintaan bersamaan bisa menghasilkan kode yang sama; ambil kode berikutnya.
                if (++$attempts >= 3 || ! $this->isDuplicateKode($e)) {
                    throw $e;
                }
            }
        }
    }

    private function isDuplicateKode(QueryException $e): bool
    {
        return in_array((string) $e->getCode(), ['23000', '23505'], true)
            && str_contains($e->getMessage(), 'kode');
    }

    public function success(string $kode)
    {
        $this->ensureCustomer();
        $pesanan = Pesanan::with('details', 'kuah')->where('kode', $kode)->where('id_pelanggan', session('sbl_pelanggan_id'))->firstOrFail();

        return Inertia::render('Customer/Success', ['pesanan' => $pesanan]);
    }

    private function ensureCustomer(): void
    {
        if (! session()->has('sbl_nama') || ! session()->has('sbl_tipe')) {
            abort(redirect()->route('customer.index'));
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
