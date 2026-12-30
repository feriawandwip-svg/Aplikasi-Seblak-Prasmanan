<?php

namespace Database\Factories;

use App\Models\Pelanggan;
use App\Models\Pesanan;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Pesanan sintetis berprefix kode `SBL-UJI-` agar mudah dibedakan dan
 * dibersihkan tanpa menyentuh data produksi.
 *
 * @extends Factory<Pesanan>
 */
class PesananFactory extends Factory
{
    protected $model = Pesanan::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $harga = 15000;

        return [
            'kode' => 'SBL-UJI-'.strtoupper(fake()->unique()->bothify('???####')),
            'id_pelanggan' => Pelanggan::factory(),
            'nama_pelanggan' => 'Pelanggan Uji',
            'jumlah_orang' => 1,
            'no_meja' => 1,
            'tipe' => 'dine-in',
            'metode_bayar' => 'tunai',
            'id_kuah' => null,
            'level' => 0,
            'jenis_seblak' => 'kuah',
            'harga_subtotal' => $harga,
            'harga_kuah' => 0,
            'surcharge_level' => 0,
            'tot_harga' => $harga,
            'status_pembayaran' => 'pending',
            'status_pesanan' => 'baru',
            'dibuat_pada' => now(),
            'diperbarui_pada' => now(),
        ];
    }

    public function lunas(): static
    {
        return $this->state(fn () => [
            'status_pembayaran' => 'lunas',
            'status_pesanan' => 'disetujui_kasir',
            'approved_by_type' => 'kasir',
            'approved_by_id' => null,
            'approved_by_name' => 'Kasir Sintetis',
            'approved_at' => now(),
        ]);
    }

    public function batal(): static
    {
        return $this->state(fn () => [
            'status_pembayaran' => 'batal',
            'status_pesanan' => 'batal',
        ]);
    }
}
