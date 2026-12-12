/**
 * Slot foto cadangan untuk kartu menu pelanggan.
 *
 * Foto utama tetap berasal dari kolom `foto` di database (dapat diganti lewat
 * halaman Manajemen Menu & Stok). Peta di bawah hanya dipakai jika suatu item
 * belum memiliki foto di database.
 *
 * Kunci berupa slug nama menu, mis. "kerupuk-mawar" untuk "Kerupuk Mawar".
 */
export const FOTO_MENU = {
  // Kerupuk & Makaroni Kering
  'kerupuk-bawang': '/images/menu/kerupuk-mawar.jpg',
  'kerupuk-mawar': '/images/menu/kerupuk-mawar.jpg',
  'kerupuk-mie': '/images/menu/kerupuk-mie.jpg',
  'kerupuk-jengkol-kemplang': '/images/menu/kerupuk-mie.jpg',
  'kerupuk-udang-warna-warni': '/images/menu/kerupuk-mawar.jpg',
  'makaroni-pipa-spiral': '/images/menu/makaroni.jpg',
  'mie-kering-mie-telur': '/images/menu/mi-instan.jpg',

  // Olahan Aci & Tepung
  'cuanki-lidah': '/images/menu/siomay.jpg',
  'cuanki-tahu': '/images/menu/tahu.jpg',
  'siomay-mini': '/images/menu/siomay.jpg',
  'batagor-mini': '/images/menu/siomay.jpg',
  'cilok-kecil-cireng-mini': '/images/menu/siomay.jpg',

  // Frozen Food & Olahan Ikan/Ayam/Sapi
  chikuwa: '/images/menu/chikuwa.jpg',
  'fish-roll-fish-cake': '/images/menu/fish-roll.jpg',
  'crab-stick': '/images/menu/crab-stick.jpg',
  'bakso-ikan': '/images/menu/bakso.jpg',
  'bakso-sapi-ayam': '/images/menu/bakso.jpg',
  'sosis-ayam-sapi': '/images/menu/sosis.jpg',
  'dumpling-keju-ayam': '/images/menu/dumpling-keju.jpg',

  // Protein Segar & Potongan Hewani
  'telur-ayam': '/images/menu/telur-ayam.jpg',
  'telur-puyuh-rebus': '/images/menu/telur-puyuh.jpg',
  'ceker-ayam': '/images/menu/ceker.jpg',
  'sayap-tulang-ayam': '/images/menu/tulang-ayam.jpg',

  // Sayuran & Jamur
  'sawi-hijau-pakcoy': '/images/menu/sawi.jpg',
  'kol-kubis': '/images/menu/kol.jpg',
  tauge: '/images/menu/tauge.jpg',
  'jamur-enoki': '/images/menu/jamur-enoki.jpg',
  'jamur-tiram': '/images/menu/jamur-tiram.jpg',

  // Minuman & Pelengkap Kemasan
  'es-teh-manis': '/images/menu/es-teh-manis.jpg',
  'es-teh-tawar': '/images/menu/es-teh-tawar.jpg',
  'es-jeruk': '/images/menu/es-jeruk-manis.jpg',
  'lemon-tea': '/images/menu/es-teh-manis.jpg',
  'air-mineral': '/images/menu/air-mineral-biasa.jpg',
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
