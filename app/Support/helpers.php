<?php

if (! function_exists('rupiah')) {
    function rupiah($angka): string
    {
        $angka = (float) $angka;
        if ($angka != floor($angka)) {
            return 'Rp'.number_format($angka, 2, ',', '.');
        }

        return 'Rp'.number_format($angka, 0, ',', '.');
    }
}
