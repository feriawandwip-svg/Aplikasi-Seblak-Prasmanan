<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ReorderKategoriRequest extends FormRequest
{
    public function authorize(): bool
    {
        $staf = $this->attributes->get('staf');

        return is_array($staf) && in_array($staf['role'] ?? null, ['kasir', 'admin'], true);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['integer', 'distinct', 'exists:kategori,id'],
        ];
    }
}
