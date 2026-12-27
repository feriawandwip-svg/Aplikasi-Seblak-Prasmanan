/**
 * Sinkronisasi instan antar-tab pada browser yang sama saat staf mengubah
 * kategori/menu di /stok. Perangkat lain tetap terbantu oleh polling /api/menu
 * di halaman /menu.
 */
export const KATALOG_KEY = 'seblak_katalog_version';

export function beriTahuKatalogBerubah() {
  try {
    localStorage.setItem(KATALOG_KEY, String(Date.now()));
  } catch {
    // Abaikan bila localStorage tidak tersedia.
  }
  window.dispatchEvent(new Event('seblak:katalog'));
}
