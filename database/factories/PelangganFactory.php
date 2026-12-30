<?php

namespace Database\Factories;

use App\Models\Pelanggan;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Data pelanggan sintetis untuk pengujian/benchmark.
 * Nama selalu berawalan "Pelanggan Uji" tanpa data pribadi nyata.
 *
 * @extends Factory<Pelanggan>
 */
class PelangganFactory extends Factory
{
    protected $model = Pelanggan::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'nama_pelanggan' => 'Pelanggan Uji '.fake()->unique()->numerify('####'),
            'id_meja' => null,
            'waktu_masuk' => now(),
        ];
    }
}
