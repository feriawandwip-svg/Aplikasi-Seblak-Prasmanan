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

export const labelTipePesanan = (pesanan) =>
  pesanan.tipe === 'takeaway' ? 'Bawa Pulang' : `Meja ${pesanan.no_meja ?? '-'}`;
