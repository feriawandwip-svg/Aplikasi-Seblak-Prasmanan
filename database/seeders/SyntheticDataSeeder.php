<?php

namespace Database\Seeders;

use App\Models\Kategori;
use App\Models\LevelPedas;
use App\Models\MenuItem;
use App\Models\Pelanggan;
use App\Models\Pesanan;
use App\Models\PesananDetail;
use App\Models\PesananLog;
use App\Models\PesananRacikan;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Seeder data transaksi SINTETIS untuk pengujian/benchmark jurnal.
 *
 * - Tidak dipanggil oleh DatabaseSeeder (terpisah dari data produksi).
 * - Ditandai prefix `SBL-UJI-` pada kode pesanan & `Pelanggan Uji` pada nama.
 * - Menghapus HANYA baris sintetis berprefix tersebut sebelum membuat ulang,
 *   sehingga data non-sintetis tidak pernah tersentuh.
 * - Menolak berjalan di APP_ENV=production kecuali `--force` atau
 *   ALLOW_SYNTHETIC_SEED=true.
 */
class SyntheticDataSeeder extends Seeder
{
    private const PREFIX_KODE = 'SBL-UJI-';

    private const PREFIX_PELANGGAN = 'Pelanggan Uji ';

    private const JUMLAH_HARI = 30;

    public function run(): void
    {
        $force = (bool) ($this->command?->option('force') ?? false)
            || (bool) env('ALLOW_SYNTHETIC_SEED', false);

        if (app()->environment('production') && ! $force) {
            $this->command?->warn('SyntheticDataSeeder ditolak di production. Gunakan --force atau ALLOW_SYNTHETIC_SEED=true bila memang disengaja.');

            return;
        }

        if (MenuItem::count() === 0 || Kategori::count() === 0 || LevelPedas::count() === 0) {
            $this->call(SeblakSeeder::class);
        }

        $menu = MenuItem::query()->orderBy('id')->get(['id', 'nama', 'harga_satuan'])->all();
        $levels = LevelPedas::query()->orderBy('level')->get(['level', 'surcharge'])->all();
        if ($menu === [] || $levels === []) {
            $this->command?->warn('Data master menu/level kosong; seeding sintetis dilewati.');

            return;
        }

        DB::transaction(function () use ($menu, $levels) {
            $this->bersihkanSintetis();

            // Pelanggan sintetis (deterministik jumlahnya; nama dari factory berprefix Uji).
            $pelanggan = Pelanggan::factory()->count(10)->create(['waktu_masuk' => now()])->values();

            $urutan = 0;
            $mulai = Carbon::today()->subDays(self::JUMLAH_HARI - 1);

            for ($hari = 0; $hari < self::JUMLAH_HARI; $hari++) {
                $tanggal = $mulai->copy()->addDays($hari);
                $jumlahOrder = 2; // 2 pesanan per hari -> 60 pesanan sintetis

                for ($o = 0; $o < $jumlahOrder; $o++) {
                    $urutan++;
                    $pel = $pelanggan[$urutan % $pelanggan->count()];

                    // Hari terakhir sengaja menyisakan pesanan pending & batal untuk /kasir.
                    if ($hari === self::JUMLAH_HARI - 1) {
                        $status = $o === 0 ? 'pending' : 'batal';
                    } elseif ($hari === self::JUMLAH_HARI - 2) {
                        $status = $o === 0 ? 'lunas' : 'pending';
                    } else {
                        $status = ($urutan % 10 === 0) ? 'batal' : 'lunas';
                    }

                    $jam = 10 + ($o * 2) + ($hari % 3);
                    $dibuat = $tanggal->copy()->setTime($jam, ($urutan * 7) % 60, 0);

                    $pesanan = Pesanan::factory()->create([
                        'kode' => self::PREFIX_KODE.$tanggal->format('Ymd').'-'.str_pad((string) $urutan, 3, '0', STR_PAD_LEFT),
                        'id_pelanggan' => $pel->id,
                        'nama_pelanggan' => $pel->nama_pelanggan,
                        'jumlah_orang' => 1,
                        'no_meja' => ($urutan % 6) + 1,
                        'id_kasir' => null,
                        'tipe' => ($urutan % 3 === 0) ? 'takeaway' : 'dine-in',
                        'metode_bayar' => 'tunai',
                        'status_pembayaran' => $status,
                        'status_pesanan' => $status === 'lunas' ? 'disajikan' : ($status === 'batal' ? 'batal' : 'baru'),
                        'approved_by_type' => $status === 'lunas' ? 'sistem' : null,
                        'approved_by_id' => null,
                        'approved_by_name' => $status === 'lunas' ? 'Seeder Sintetis' : null,
                        'approved_at' => $status === 'lunas' ? $dibuat->copy()->addMinutes(5) : null,
                        'dibuat_pada' => $dibuat,
                        'diperbarui_pada' => $dibuat->copy()->addMinutes(5),
                    ]);

                    $jumlahItem = ($urutan % 3) + 1; // 1..3 item per racikan
                    $levelRow = $levels[($urutan + $o) % count($levels)];
                    $detailList = [];
                    $subtotal = 0.0;

                    for ($k = 0; $k < $jumlahItem; $k++) {
                        $item = $menu[($urutan * 5 + $k * 7 + $hari) % count($menu)];
                        $qty = (($urutan + $k) % 2) + 1; // 1..2 porsi
                        $harga = (float) $item->harga_satuan;
                        $sub = round($harga * $qty, 2);
                        $subtotal += $sub;

                        $detailList[] = [
                            'id_menu_item' => $item->id,
                            'nama_barang' => $item->nama,
                            'harga_satuan' => $harga,
                            'qty' => $qty,
                            'catatan' => null,
                            'subtotal' => $sub,
                        ];
                    }

                    $subtotal = round($subtotal, 2);
                    $surcharge = (float) $levelRow->surcharge;
                    $total = round($subtotal + $surcharge, 2);

                    $racikan = PesananRacikan::create([
                        'id_pesanan' => $pesanan->id,
                        'nama_orang' => $pel->nama_pelanggan,
                        'urutan' => 1,
                        'id_kuah' => null,
                        'level' => (int) $levelRow->level,
                        'jenis_seblak' => ['kuah', 'nyemek', 'kuah_banyak'][$urutan % 3],
                        'rasa' => null,
                        'harga_subtotal' => $subtotal,
                        'harga_kuah' => 0,
                        'surcharge_level' => $surcharge,
                        'tot_harga' => $total,
                        'catatan' => null,
                    ]);

                    foreach ($detailList as $d) {
                        PesananDetail::create(['id_pesanan' => $pesanan->id, 'id_racikan' => $racikan->id] + $d);
                    }

                    $pesanan->update([
                        'id_kuah' => null,
                        'level' => (int) $levelRow->level,
                        'jenis_seblak' => ['kuah', 'nyemek', 'kuah_banyak'][$urutan % 3],
                        'harga_subtotal' => $subtotal,
                        'harga_kuah' => 0,
                        'surcharge_level' => $surcharge,
                        'tot_harga' => $total,
                    ]);

                    PesananLog::create([
                        'id_pesanan' => $pesanan->id,
                        'status_pembayaran' => 'pending',
                        'status_pesanan' => 'baru',
                        'keterangan' => 'Pesanan sintetis dibuat',
                        'dibuat_pada' => $dibuat,
                    ]);

                    if ($status !== 'pending') {
                        PesananLog::create([
                            'id_pesanan' => $pesanan->id,
                            'status_pembayaran' => $status,
                            'status_pesanan' => $pesanan->status_pesanan,
                            'keterangan' => $status === 'lunas' ? 'Konfirmasi sintetis' : 'Dibatalkan sintetis',
                            'dibuat_pada' => $dibuat->copy()->addMinutes(5),
                        ]);
                    }
                }
            }
        });

        $this->command?->info('Data transaksi sintetis (prefix '.self::PREFIX_KODE.') berhasil dibuat ulang.');
    }

    private function bersihkanSintetis(): void
    {
        $ids = DB::table('pesanan')
            ->where('kode', 'like', self::PREFIX_KODE.'%')
            ->pluck('id')
            ->all();

        if ($ids !== []) {
            DB::table('pesanan_detail')->whereIn('id_pesanan', $ids)->delete();
            DB::table('pesanan_racikan')->whereIn('id_pesanan', $ids)->delete();
            DB::table('pesanan_log')->whereIn('id_pesanan', $ids)->delete();
            DB::table('pesanan')->whereIn('id', $ids)->delete();
        }

        DB::table('pelanggan')->where('nama_pelanggan', 'like', self::PREFIX_PELANGGAN.'%')->delete();
    }
}
