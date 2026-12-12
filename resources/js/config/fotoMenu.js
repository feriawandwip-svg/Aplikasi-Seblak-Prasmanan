/**
 * Slot foto manual untuk kartu menu pelanggan.
 *
 * Saat ini semua kartu menu sengaja memakai placeholder netral "Foto menu".
 * Untuk memasang foto sendiri:
 * 1. Letakkan file gambar di `public/images/menu/`.
 * 2. Tambahkan pasangan slug -> path pada peta di bawah, mis.
 *      'kerupuk-mawar': '/images/menu/kerupuk-mawar.jpg',
 * 3. Simpan lalu jalankan `npm run build`.
 *
 * Kunci berupa slug nama menu: huruf kecil, karakter non-alfanumerik diganti
 * tanda hubung (contoh: "Sayap / Tulang Ayam" -> "sayap-tulang-ayam").
 *
 * Foto yang diunggah lewat halaman Stok / Menu tersimpan di kolom `foto`
 * database dan selalu diutamakan di atas peta ini.
 */
export const FOTO_MENU = {
  // Tambahkan pemetaan foto manual di sini.
};

const slugify = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

export function fotoMenuSrc(item) {
  if (!item) return '';
  if (item.foto) return item.foto;

  return FOTO_MENU[slugify(item.nama)] || '';
}
