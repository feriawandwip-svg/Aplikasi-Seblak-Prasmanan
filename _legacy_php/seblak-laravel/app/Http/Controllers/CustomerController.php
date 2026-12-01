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
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $mejaList = Meja::where('aktif', 1)->orderBy('nomor_meja')->pluck('nomor_meja');
        $qr = (int) $request->query('meja', 0);
        $tipe = session('sbl_tipe', 'dine-in');
        $meja = session('sbl_meja');
        $nama = session('sbl_nama');
        if ($qr && $mejaList->contains($qr)) {
            $tipe = 'dine-in';
            $meja = $qr;
        }

        return view('customer.index', compact('mejaList', 'tipe', 'meja', 'nama'));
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

        return redirect()->route('customer.menu');
    }

    public function menu(Request $request)
    {
        $this->ensureCustomer();
        $kategori = Kategori::orderBy('urutan')->orderBy('id')->get();
        $kuah = Kuah::where('aktif', 1)->orderBy('id')->get();
        $levels = LevelPedas::orderBy('level')->get();
        $menuByKategori = [];
        $menuFlat = [];
        foreach ($kategori as $k) {
            $items = MenuItem::where('id_kategori', $k->id)->orderByDesc('aktif')->orderBy('id')->get();
            $menuByKategori[$k->id] = $items;
            foreach ($items as $m) {
                $menuFlat[$m->id] = [
                    'id' => $m->id,
                    'nama' => $m->nama,
                    'harga' => (float) $m->harga_satuan,
                    'habis' => ! $m->aktif,
                ];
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
                ->first();
            if (! $pesanan) {
                $editInvalid = true;
            } else {
                $items = [];
                foreach ($pesanan->details as $d) {
                    if ($d->id_menu_item) {
                        $items[(string) $d->id_menu_item] = (int) $d->qty;
                    }
                }
                $editData = [
                    'kode' => $pesanan->kode,
                    'kuahId' => (int) $pesanan->id_kuah,
                    'level' => (int) $pesanan->level,
                    'catatan' => (string) ($pesanan->catatan ?? ''),
                    'items' => $items,
                ];
            }
        }

        return view('customer.menu', [
            'nama' => session('sbl_nama'),
            'tipe' => session('sbl_tipe'),
            'meja' => session('sbl_meja'),
            'kategori' => $kategori,
            'kuahList' => $kuah,
            'menuByKategori' => $menuByKategori,
            'menuFlat' => $menuFlat,
            'levelMap' => $levels->pluck('surcharge', 'level'),
            'levelNamaMap' => $levels->pluck('nama_level', 'level'),
            'editData' => $editData,
            'editInvalid' => $editInvalid,
        ]);
    }

    public function checkout(Request $request)
    {
        $this->ensureCustomer();
        $levelMap = LevelPedas::pluck('surcharge', 'level');

        return view('customer.checkout', [
            'nama' => session('sbl_nama'),
            'tipe' => session('sbl_tipe'),
            'meja' => session('sbl_meja'),
            'levelMap' => $levelMap,
        ]);
    }

    public function storeOrder(Request $request)
    {
        $this->ensureCustomer();
        $payload = $request->validate([
            'items' => 'required|array|min:1',
            'kuah_id' => 'required|integer',
            'level' => 'required|integer|min:0|max:5',
            'catatan' => 'nullable|string|max:255',
            'edit_kode' => 'nullable|string',
        ]);

        $idPelanggan = (int) session('sbl_pelanggan_id');
        $kuah = Kuah::where('id', $payload['kuah_id'])->where('aktif', 1)->firstOrFail();
        $surcharge = (float) (LevelPedas::where('level', $payload['level'])->value('surcharge') ?? 0);

        $detail = [];
        foreach ($payload['items'] as $row) {
            $id = (int) ($row['id'] ?? 0);
            $qty = (int) ($row['qty'] ?? 0);
            if ($id <= 0 || $qty <= 0) {
                continue;
            }
            $menu = MenuItem::find($id);
            if (! $menu) {
                continue;
            }
            if (! $menu->aktif) {
                return response()->json(['ok' => false, 'message' => 'Stok "'.$menu->nama.'" sedang habis.'], 409);
            }
            $detail[] = [
                'id_menu_item' => $menu->id,
                'nama_barang' => $menu->nama,
                'harga_satuan' => (float) $menu->harga_satuan,
                'qty' => $qty,
                'subtotal' => round($menu->harga_satuan * $qty, 2),
            ];
        }
        if (empty($detail)) {
            return response()->json(['ok' => false, 'message' => 'Item pesanan tidak valid.'], 400);
        }
        $subtotal = round(collect($detail)->sum('subtotal'), 2);
        $total = round($subtotal + (float) $kuah->harga + $surcharge, 2);

        $result = DB::transaction(function () use ($payload, $idPelanggan, $kuah, $surcharge, $detail, $subtotal, $total) {
            $editKode = trim((string) ($payload['edit_kode'] ?? ''));
            if ($editKode !== '') {
                $pesanan = Pesanan::where('kode', $editKode)->where('id_pelanggan', $idPelanggan)->lockForUpdate()->first();
                if (! $pesanan) {
                    abort(response()->json(['ok' => false, 'message' => 'Pesanan tidak ditemukan atau bukan milik Anda.'], 403));
                }
                if ($pesanan->status_pembayaran !== 'pending' || $pesanan->status_pesanan !== 'baru') {
                    abort(response()->json(['ok' => false, 'message' => 'Pesanan sudah diproses kasir dan tidak dapat diubah lagi.'], 409));
                }
                $pesanan->update([
                    'id_kuah' => $kuah->id,
                    'level' => $payload['level'],
                    'harga_subtotal' => $subtotal,
                    'harga_kuah' => $kuah->harga,
                    'surcharge_level' => $surcharge,
                    'tot_harga' => $total,
                    'catatan' => $payload['catatan'] ?? null,
                ]);
                $pesanan->details()->delete();
                foreach ($detail as $d) {
                    $pesanan->details()->create($d);
                }
                PesananLog::create(['id_pesanan' => $pesanan->id, 'status_pembayaran' => 'pending', 'status_pesanan' => 'baru', 'keterangan' => 'Pelanggan memperbarui pesanan']);

                return ['kode' => $pesanan->kode, 'total' => $total, 'edit' => true, 'status' => 200];
            }

            $kode = $this->generateKode();
            $pesanan = Pesanan::create([
                'kode' => $kode,
                'id_pelanggan' => $idPelanggan,
                'nama_pelanggan' => session('sbl_nama'),
                'no_meja' => session('sbl_tipe') === 'dine-in' ? session('sbl_meja') : null,
                'tipe' => session('sbl_tipe'),
                'metode_bayar' => 'tunai',
                'id_kuah' => $kuah->id,
                'level' => $payload['level'],
                'harga_subtotal' => $subtotal,
                'harga_kuah' => $kuah->harga,
                'surcharge_level' => $surcharge,
                'tot_harga' => $total,
                'status_pembayaran' => 'pending',
                'status_pesanan' => 'baru',
                'catatan' => $payload['catatan'] ?? null,
            ]);
            foreach ($detail as $d) {
                $pesanan->details()->create($d);
            }
            PesananLog::create(['id_pesanan' => $pesanan->id, 'status_pembayaran' => 'pending', 'status_pesanan' => 'baru', 'keterangan' => 'Pesanan dibuat']);

            return ['kode' => $kode, 'total' => $total, 'status' => 201];
        });

        $status = $result['status'];
        unset($result['status']);

        return response()->json(['ok' => true] + $result, $status);
    }

    public function success(string $kode)
    {
        $this->ensureCustomer();
        $pesanan = Pesanan::with('details')->where('kode', $kode)->where('id_pelanggan', session('sbl_pelanggan_id'))->firstOrFail();

        return view('customer.success', compact('pesanan'));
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
        $count = Pesanan::where('kode', 'like', $prefix.'%')->count() + 1;

        return $prefix.str_pad((string) $count, 4, '0', STR_PAD_LEFT);
    }
}
