<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Validasi ketat untuk pembuatan/pembaruan pesanan pelanggan.
 *
 * Hanya field yang didefinisikan di sini yang dipakai controller (`validated()`),
 * sehingga manipulasi harga, status, meja, atau tipe QR lewat payload ditolak
 * atau diabaikan sepenuhnya.
 */
class StoreOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $aturan = [
            'edit_kode' => ['nullable', 'string', 'max:30', 'regex:/^[A-Za-z0-9_-]+$/'],
            'catatan' => ['nullable', 'string', 'max:255'],
            'metode_bayar' => ['nullable', 'string', 'in:tunai,qris'],
        ];

        if ($this->has('orang')) {
            $aturan += [
                'orang' => ['required', 'array', 'min:1', 'max:10'],
                'orang.*.nama' => ['required', 'string', 'max:80'],
                'orang.*.kuah_id' => ['nullable', 'integer', 'exists:kuah,id'],
                'orang.*.level' => ['required', 'integer', 'exists:level_pedas,level'],
                'orang.*.jenis_seblak' => ['nullable', 'string', 'max:30', 'regex:/^[a-z0-9_]+$/'],
                'orang.*.catatan' => ['nullable', 'string', 'max:255'],
                'orang.*.items' => ['required', 'array', 'min:1', 'max:50'],
                'orang.*.items.*.id' => ['required', 'integer', 'exists:menu_item,id'],
                'orang.*.items.*.qty' => ['required', 'integer', 'min:1', 'max:99'],
                'orang.*.items.*.catatan' => ['nullable', 'string', 'max:100'],
            ];
        } else {
            // Kompatibilitas payload lama (satu racikan per pesanan).
            $aturan += [
                'items' => ['required', 'array', 'min:1', 'max:50'],
                'items.*.id' => ['required', 'integer', 'exists:menu_item,id'],
                'items.*.qty' => ['required', 'integer', 'min:1', 'max:99'],
                'items.*.catatan' => ['nullable', 'string', 'max:100'],
                'kuah_id' => ['nullable', 'integer', 'exists:kuah,id'],
                'level' => ['required', 'integer', 'exists:level_pedas,level'],
                'jenis_seblak' => ['nullable', 'string', 'max:30', 'regex:/^[a-z0-9_]+$/'],
            ];
        }

        return $aturan;
    }

    protected function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $terlarang = array_intersect_key(
                $this->all(),
                array_flip([
                    'tipe', 'meja', 'no_meja', 'id_pelanggan', 'tot_harga', 'harga_subtotal',
                    'harga_kuah', 'status_pembayaran', 'status_pesanan', 'id_kasir',
                    'approved_by_name', 'approved_at', 'kode',
                ]),
            );

            if ($terlarang !== []) {
                $validator->errors()->add('payload', 'Data kontrol pesanan tidak boleh dikirim oleh pelanggan.');
            }
        });
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'orang.*.items.*.id.exists' => 'Ada item pesanan yang tidak tersedia.',
            'items.*.id.exists' => 'Ada item pesanan yang tidak tersedia.',
            'orang.*.level.exists' => 'Level pedas tidak valid.',
            'level.exists' => 'Level pedas tidak valid.',
            'metode_bayar.in' => 'Metode pembayaran harus Bayar di Kasir atau QRIS.',
        ];
    }
}
