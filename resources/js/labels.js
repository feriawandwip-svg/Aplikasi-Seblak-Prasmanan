// Label bahasa Indonesia untuk nilai status yang tersimpan di database.
export const STATUS_PEMBAYARAN = {
  pending: 'Menunggu',
  lunas: 'Lunas',
  batal: 'Batal',
};

export const STATUS_PESANAN = {
  baru: 'Baru',
  disetujui_kasir: 'Disetujui Kasir',
  disajikan: 'Disajikan',
  batal: 'Batal',
};

export const labelStatusPembayaran = (status) => STATUS_PEMBAYARAN[status] ?? status;

export const labelStatusPesanan = (status) => STATUS_PESANAN[status] ?? status;

export const METODE_BAYAR = {
  tunai: 'Bayar di Kasir',
  qris: 'QRIS',
};

export const labelMetodeBayar = (metode) => METODE_BAYAR[metode] ?? 'Bayar di Kasir';

/** Label tipe/meja yang bersih, tidak pernah menampilkan "Meja null" / "Meja -". */
export const modeLabel = (tipe, meja, qrLocked = false) => {
  if (tipe === 'takeaway') return 'Bawa Pulang';
  if (meja !== null && meja !== undefined && meja !== '') {
    return `Meja ${String(meja).padStart(2, '0')}`;
  }
  return qrLocked ? 'Tanpa Meja (QR)' : 'Tanpa Meja';
};

export const labelTipePesanan = (pesanan) =>
  modeLabel(pesanan.tipe, pesanan.no_meja);

// Label level pedas yang dipakai konsisten di halaman pelanggan, kasir,
// dan halaman menu terlaris.
export const LEVEL_LABELS = ['Adem Ayem', 'Hangat', 'Hangat Manja', 'Pedas Galak', 'Bencana', 'Pedas Kiamat'];

export const levelLabel = (level) => LEVEL_LABELS[Number(level)] || `Level ${level}`;

export const JENIS_SEBLAK_LABELS = {
  nyemek: 'Nyemek',
  kuah: 'Kuah Biasa',
  kuah_banyak: 'Kuah Banyak',
};

export const jenisSeblakLabel = (value) => JENIS_SEBLAK_LABELS[value] || 'Belum tercatat';
