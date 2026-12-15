import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';
import {
  labelStatusPembayaran,
  labelStatusPesanan,
  labelTipePesanan,
  jenisSeblakLabel as jenisLabel,
  levelLabel,
  rasaLabel,
} from '../../labels';

const AUTO_REFRESH_MS = 8000;
const REFRESH_KEYS = ['pending', 'lunas', 'batal', 'kpi', 'terlaris', 'rekap_harian', 'rekap_bulanan'];

const PAY_BADGE = { pending: 'warning', lunas: 'success', batal: 'secondary' };
const ORDER_BADGE = { baru: 'info', disetujui_kasir: 'primary', disajikan: 'success', batal: 'secondary' };

const STATUS_FILTERS = [
  { id: 'semua', label: 'Semua', icon: 'bi-grid-1x2' },
  { id: 'menunggu', label: 'Menunggu', icon: 'bi-hourglass-split' },
  { id: 'diproses', label: 'Diproses', icon: 'bi-fire' },
  { id: 'selesai', label: 'Selesai', icon: 'bi-check2-circle' },
  { id: 'batal', label: 'Batal', icon: 'bi-x-circle' },
];

const TIPE_FILTERS = [
  { id: 'semua', label: 'Semua Tipe', icon: 'bi-collection' },
  { id: 'dine-in', label: 'Makan di Tempat', icon: 'bi-shop' },
  { id: 'takeaway', label: 'Bawa Pulang', icon: 'bi-bag-check' },
];

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

const fmtDateTime = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '-'
    : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const fmtTime = (value) => value.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const fmtHari = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtBulan = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

const statusRank = (o) => {
  if (o.status_pembayaran === 'batal' || o.status_pesanan === 'batal') return 3;
  if (o.status_pembayaran === 'pending' && o.status_pesanan === 'baru') return 0;
  if (o.status_pesanan === 'disetujui_kasir') return 1;
  return 2;
};

/** Daftar racikan per orang; pesanan lama (tanpa tabel racikan) tetap tampil. */
const racikanDari = (o) => {
  if (Array.isArray(o.racikan) && o.racikan.length) return o.racikan;
  return [{
    id: `lama-${o.id}`,
    nama_orang: o.nama_pelanggan,
    jenis_seblak: o.jenis_seblak,
    kuah: o.kuah,
    level: o.level,
    rasa: o.rasa,
    harga_subtotal: o.harga_subtotal,
    harga_kuah: o.harga_kuah,
    surcharge_level: o.surcharge_level,
    tot_harga: o.tot_harga,
    catatan: null,
    details: o.details || [],
  }];
};

function printStruk(o) {
  const daftar = racikanDari(o);
  const racikanHtml = daftar.map((r, i) => `
    <div class="person">
      <div class="person-head"><strong>${i + 1}. ${r.nama_orang || '-'}</strong><span>${rp(r.tot_harga)}</span></div>
      <div class="person-meta">${jenisLabel(r.jenis_seblak)} / ${r.kuah?.nama || '-'} / ${rasaLabel(r.rasa)} / L${r.level} ${levelLabel(r.level)}</div>
      <table>
        ${(r.details || []).map((d) => `
          <tr>
            <td>${d.nama_barang} x${d.qty}${d.catatan ? `<div style="color:#b23c17;font-size:11px">${d.catatan}</div>` : ''}</td>
            <td style="text-align:right">${rp(d.subtotal)}</td>
          </tr>`).join('')}
        <tr><td>Kuah</td><td style="text-align:right">${Number(r.harga_kuah) > 0 ? rp(r.harga_kuah) : 'Gratis'}</td></tr>
        ${Number(r.surcharge_level) > 0 ? `<tr><td>Biaya Level ${r.level}</td><td style="text-align:right">${rp(r.surcharge_level)}</td></tr>` : ''}
        <tr class="tot"><td>Total racikan</td><td style="text-align:right">${rp(r.tot_harga)}</td></tr>
      </table>
      ${r.catatan ? `<div style="font-size:12px">Catatan racikan: ${r.catatan}</div>` : ''}
    </div>`).join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Struk ${o.kode}</title>
  <style>body{font-family:Arial,sans-serif;padding:16px;color:#111} .wrap{max-width:340px;margin:0 auto} h2{margin:0;text-align:center} .muted{color:#666;font-size:12px;text-align:center} table{width:100%;border-collapse:collapse;margin:8px 0;font-size:13px} td{padding:4px 0;border-bottom:1px dashed #ddd} .tot td{font-weight:bold;border-bottom:none} .center{text-align:center;font-size:12px;color:#666;margin-top:12px} .person{margin-top:10px;border-top:1px solid #ddd;padding-top:8px} .person-head{display:flex;justify-content:space-between;gap:8px;font-size:13px} .person-meta{color:#666;font-size:11px;margin:2px 0 4px}</style>
  </head><body><div class="wrap">
    <h2>Seblak Prasmanan</h2><div class="muted">Struk Pembayaran</div><hr/>
    <div style="font-size:13px">
      <div><strong>Kode:</strong> ${o.kode}</div>
      <div><strong>Nama:</strong> ${o.nama_pelanggan}</div>
      <div><strong>Jumlah Orang:</strong> ${Number(o.jumlah_orang) || daftar.length}</div>
      <div><strong>Tipe:</strong> ${labelTipePesanan(o)}</div>
      <div><strong>Waktu:</strong> ${fmtDateTime(o.dibuat_pada)}</div>
      <div><strong>Status:</strong> ${labelStatusPembayaran(o.status_pembayaran)} / ${labelStatusPesanan(o.status_pesanan)}</div>
    </div>
    ${racikanHtml}
    <table>
      <tr><td>Subtotal semua item</td><td style="text-align:right">${rp(o.harga_subtotal)}</td></tr>
      <tr><td>Total kuah</td><td style="text-align:right">${Number(o.harga_kuah) > 0 ? rp(o.harga_kuah) : 'Gratis'}</td></tr>
      ${Number(o.surcharge_level) > 0 ? `<tr><td>Biaya Tambahan Level</td><td style="text-align:right">${rp(o.surcharge_level)}</td></tr>` : ''}
      <tr class="tot"><td>Total Keseluruhan</td><td style="text-align:right">${rp(o.tot_harga)}</td></tr>
    </table>
    ${o.catatan ? `<div style="font-size:12px">Catatan: ${o.catatan}</div>` : ''}
    <div class="center">Terima kasih!</div>
  </div><script>window.onload=()=>{window.print();}</script></body></html>`;
  const w = window.open('', '_blank', 'width=420,height=680');
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

function OrderCard({ o, readOnly, busy, onAction, onReceipt }) {
  const isPending = o.status_pembayaran === 'pending' && o.status_pesanan === 'baru';
  const daftar = racikanDari(o);
  const jumlahOrang = Number(o.jumlah_orang) || daftar.length;
  const kuahHarga = Number(o.harga_kuah) || 0;
  const surcharge = Number(o.surcharge_level) || 0;

  return (
    <article className={`card kasir-order${isPending ? ' is-pending' : ''}`}>
      <div className="card-body">
        <div className="kasir-order-head">
          <div className="kasir-order-main">
            <div className="kasir-order-title">
              <strong>{o.kode}</strong>
              <span className={`badge text-bg-${PAY_BADGE[o.status_pembayaran] || 'secondary'}`}>{labelStatusPembayaran(o.status_pembayaran)}</span>
              <span className={`badge text-bg-${ORDER_BADGE[o.status_pesanan] || 'secondary'}`}>{labelStatusPesanan(o.status_pesanan)}</span>
            </div>
            <div className="kasir-order-meta">
              <span><i className="bi bi-person" aria-hidden="true"></i>{o.nama_pelanggan}</span>
              {jumlahOrang > 1 && <span><i className="bi bi-people" aria-hidden="true"></i>{jumlahOrang} orang</span>}
              <span><i className={`bi ${o.tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'}`} aria-hidden="true"></i>{labelTipePesanan(o)}</span>
              <span><i className="bi bi-clock" aria-hidden="true"></i>{fmtDateTime(o.dibuat_pada)}</span>
            </div>
          </div>
          <div className="kasir-order-total">
            <span>Total</span>
            <strong>{rp(o.tot_harga)}</strong>
          </div>
        </div>

        <div className="kasir-person-list">
          {daftar.map((r, index) => (
            <div className="kasir-person" key={r.id ?? index}>
              <div className="kasir-person-head">
                <span className="kasir-person-name">
                  <i className="bi bi-person-circle" aria-hidden="true"></i>
                  {r.nama_orang || `Orang ${index + 1}`}
                </span>
                <span className="kasir-person-total">{rp(r.tot_harga)}</span>
              </div>

              <div className="kasir-recipe-grid">
                <div className={`kasir-recipe${r.jenis_seblak ? '' : ' is-unknown'}`}>
                  <span>Jenis Seblak</span>
                  <strong>{jenisLabel(r.jenis_seblak)}</strong>
                </div>
                <div className="kasir-recipe">
                  <span>Jenis Kuah</span>
                  <strong>{r.kuah?.nama || '-'}</strong>
                </div>
                <div className={`kasir-recipe${r.rasa ? '' : ' is-unknown'}`}>
                  <span>Rasa</span>
                  <strong>{rasaLabel(r.rasa)}</strong>
                </div>
                <div className="kasir-recipe is-level">
                  <span>Level Pedas</span>
                  <strong><i className="bi bi-fire me-1" aria-hidden="true"></i>L{r.level} · {levelLabel(r.level)}</strong>
                </div>
              </div>

              <div className="kasir-toppings">
                <div className="kasir-block-label">
                  <i className="bi bi-basket" aria-hidden="true"></i>Topping ({(r.details || []).length})
                </div>
                <div className="kasir-topping-list">
                  {(r.details || []).length === 0 ? (
                    <span className="text-secondary small">Belum ada topping.</span>
                  ) : r.details.map((d) => (
                    <span className="kasir-topping" key={d.id}>
                      <span>{d.nama_barang}</span>
                      <b>×{d.qty}</b>
                      {d.catatan && <em>{d.catatan}</em>}
                    </span>
                  ))}
                </div>
              </div>

              {r.catatan && (
                <div className="kasir-order-note">
                  <i className="bi bi-chat-left-text" aria-hidden="true"></i>
                  <span><strong>Catatan {r.nama_orang}:</strong> {r.catatan}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        {o.catatan && (
          <div className="kasir-order-note">
            <i className="bi bi-chat-left-text" aria-hidden="true"></i>
            <span><strong>Catatan:</strong> {o.catatan}</span>
          </div>
        )}

        <div className="kasir-order-foot">
          <div className="kasir-breakdown">
            <span>Subtotal <strong>{rp(o.harga_subtotal)}</strong></span>
            <span>Kuah <strong>{kuahHarga > 0 ? rp(kuahHarga) : 'Gratis'}</strong></span>
            {surcharge > 0 && <span>Level <strong>{rp(surcharge)}</strong></span>}
          </div>
          <div className="kasir-actions">
            {!readOnly && isPending && (
              <>
                <button type="button" className="btn btn-brand btn-sm" disabled={busy} onClick={() => onAction(o, 'lunas')}>
                  <i className="bi bi-check2-circle me-1" aria-hidden="true"></i>
                  {busy ? 'Memproses…' : 'Konfirmasi Lunas & Proses'}
                </button>
                <button type="button" className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => onAction(o, 'batal')}>
                  <i className="bi bi-x-circle me-1" aria-hidden="true"></i>Batalkan
                </button>
              </>
            )}
            {o.status_pesanan === 'disetujui_kasir' && (
              <span className="kasir-hint"><i className="bi bi-hourglass-split" aria-hidden="true"></i>Menunggu dapur</span>
            )}
            {o.status_pesanan === 'disajikan' && (
              <span className="kasir-hint is-done"><i className="bi bi-check2-all" aria-hidden="true"></i>Selesai disajikan</span>
            )}
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => onReceipt(o)}>
              <i className="bi bi-receipt me-1" aria-hidden="true"></i>Lihat Struk
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function ReceiptModal({ order, onClose }) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const o = order;
  const daftar = racikanDari(o);
  const jumlahOrang = Number(o.jumlah_orang) || daftar.length;
  const kuahHarga = Number(o.harga_kuah) || 0;
  const surcharge = Number(o.surcharge_level) || 0;

  return (
    <div
      className="kasir-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="kasir-modal" role="dialog" aria-modal="true" aria-labelledby="kasir-receipt-title">
        <div className="kasir-modal-head">
          <div>
            <span className="kasir-modal-eyebrow"><i className="bi bi-receipt" aria-hidden="true"></i> Ringkasan Struk</span>
            <h3 id="kasir-receipt-title" className="mb-0">{o.kode}</h3>
          </div>
          <button type="button" className="kasir-modal-close" aria-label="Tutup struk" onClick={onClose}>
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <div className="kasir-modal-body">
          <div className="kasir-receipt-brand">
            <span className="brand-mark"><i className="bi bi-fire" aria-hidden="true"></i></span>
            <div>
              <strong>Seblak Prasmanan</strong>
              <small>Struk pesanan · {fmtDateTime(o.dibuat_pada)}</small>
            </div>
          </div>

          <div className="kasir-receipt-meta">
            <div><span>Pelanggan</span><strong>{o.nama_pelanggan}</strong></div>
            <div><span>Jumlah Orang</span><strong>{jumlahOrang}</strong></div>
            <div><span>Penyajian</span><strong>{labelTipePesanan(o)}</strong></div>
            <div><span>Pembayaran</span><strong>{labelStatusPembayaran(o.status_pembayaran)}</strong></div>
            <div><span>Pesanan</span><strong>{labelStatusPesanan(o.status_pesanan)}</strong></div>
          </div>

          {daftar.map((r, index) => (
            <div className="kasir-receipt-person" key={r.id ?? index}>
              <div className="kasir-receipt-person-head">
                <strong>{index + 1}. {r.nama_orang || `Orang ${index + 1}`}</strong>
                <span>{rp(r.tot_harga)}</span>
              </div>
              <div className="kasir-receipt-recipe">
                <span><i className="bi bi-bowl-hot" aria-hidden="true"></i>{jenisLabel(r.jenis_seblak)}</span>
                <span><i className="bi bi-cup-hot" aria-hidden="true"></i>{r.kuah?.nama || '-'}</span>
                <span><i className="bi bi-stars" aria-hidden="true"></i>{rasaLabel(r.rasa)}</span>
                <span className="is-spicy"><i className="bi bi-fire" aria-hidden="true"></i>L{r.level} · {levelLabel(r.level)}</span>
              </div>

              <table className="kasir-receipt-table">
                <thead>
                  <tr><th>Item</th><th>Qty</th><th>Subtotal</th></tr>
                </thead>
                <tbody>
                  {(r.details || []).map((d) => (
                    <tr key={d.id}>
                      <td>
                        {d.nama_barang}
                        {d.catatan && <div className="kasir-receipt-item-note">{d.catatan}</div>}
                      </td>
                      <td>{d.qty}</td>
                      <td>{rp(d.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="kasir-receipt-person-sum">
                <span>Subtotal {rp(r.harga_subtotal)}</span>
                <span>Kuah {Number(r.harga_kuah) > 0 ? rp(r.harga_kuah) : 'Gratis'}</span>
                {Number(r.surcharge_level) > 0 && <span>Level {rp(r.surcharge_level)}</span>}
              </div>
              {r.catatan && <div className="kasir-receipt-item-note">Catatan: {r.catatan}</div>}
            </div>
          ))}

          <table className="kasir-receipt-table is-total-table">
            <tfoot>
              <tr><td colSpan="2">Subtotal semua item</td><td>{rp(o.harga_subtotal)}</td></tr>
              <tr><td colSpan="2">Total kuah</td><td>{kuahHarga > 0 ? rp(kuahHarga) : 'Gratis'}</td></tr>
              {surcharge > 0 && <tr><td colSpan="2">Biaya tambahan level</td><td>{rp(surcharge)}</td></tr>}
              <tr className="is-total"><td colSpan="2">Total keseluruhan</td><td>{rp(o.tot_harga)}</td></tr>
            </tfoot>
          </table>

          {o.catatan && (
            <div className="kasir-receipt-note">
              <strong>Catatan pesanan:</strong> {o.catatan}
            </div>
          )}
        </div>

        <div className="kasir-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Tutup</button>
          <button type="button" className="btn btn-brand" onClick={() => printStruk(o)}>
            <i className="bi bi-printer me-1" aria-hidden="true"></i>Cetak Struk
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Kasir({ staf, pending, lunas, batal, kpi, terlaris, rekap_harian, rekap_bulanan }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [tipeFilter, setTipeFilter] = useState('semua');
  const [paused, setPaused] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(() => new Date());
  const [busyId, setBusyId] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [rekapMode, setRekapMode] = useState('harian');

  const readOnly = staf?.role === 'pemilik';

  const reloadDashboard = () => {
    router.reload({
      only: REFRESH_KEYS,
      preserveScroll: true,
      preserveState: true,
      onStart: () => setRefreshing(true),
      onFinish: () => {
        setRefreshing(false);
        setLastSync(new Date());
      },
    });
  };

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(reloadDashboard, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps

  const allOrders = useMemo(() => {
    const map = new Map();
    [...pending, ...lunas, ...batal].forEach((o) => map.set(o.id, o));
    return [...map.values()].sort((a, b) => {
      const rank = statusRank(a) - statusRank(b);
      if (rank !== 0) return rank;
      return new Date(b.dibuat_pada) - new Date(a.dibuat_pada) || b.id - a.id;
    });
  }, [pending, lunas, batal]);

  const counts = useMemo(() => ({
    semua: allOrders.length,
    menunggu: allOrders.filter((o) => o.status_pembayaran === 'pending' && o.status_pesanan === 'baru').length,
    diproses: allOrders.filter((o) => o.status_pesanan === 'disetujui_kasir').length,
    selesai: allOrders.filter((o) => o.status_pesanan === 'disajikan').length,
    batal: allOrders.filter((o) => o.status_pembayaran === 'batal' || o.status_pesanan === 'batal').length,
  }), [allOrders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allOrders.filter((o) => {
      if (statusFilter === 'menunggu' && !(o.status_pembayaran === 'pending' && o.status_pesanan === 'baru')) return false;
      if (statusFilter === 'diproses' && o.status_pesanan !== 'disetujui_kasir') return false;
      if (statusFilter === 'selesai' && o.status_pesanan !== 'disajikan') return false;
      if (statusFilter === 'batal' && !(o.status_pembayaran === 'batal' || o.status_pesanan === 'batal')) return false;
      if (tipeFilter !== 'semua' && o.tipe !== tipeFilter) return false;
      if (!q) return true;
      const teks = [
        o.nama_pelanggan,
        o.kode,
        o.no_meja != null ? `${o.no_meja} meja ${o.no_meja}` : '',
        o.tipe === 'takeaway' ? 'bawa pulang takeaway' : 'makan di tempat dine in',
      ].join(' ').toLowerCase();
      return teks.includes(q);
    });
  }, [allOrders, statusFilter, tipeFilter, query]);

  const handleAction = (o, action) => {
    if (action === 'batal' && !confirm(`Batalkan pesanan ${o.kode}? Tindakan ini tidak dapat dibatalkan.`)) return;
    setBusyId(o.id);
    router.post(`/kasir/pesanan/${o.id}/${action}`, {}, {
      preserveScroll: true,
      preserveState: true,
      onFinish: () => setBusyId(null),
    });
  };

  const rekap = rekapMode === 'harian' ? (rekap_harian || []) : (rekap_bulanan || []);
  const rekapMax = Math.max(1, ...rekap.map((r) => Number(r.omzet) || 0));
  const bulanAktif = rekap_bulanan?.[rekap_bulanan.length - 1]?.bulan;

  const filterAktif = statusFilter !== 'semua' || tipeFilter !== 'semua' || query.trim() !== '';

  return (
    <StaffLayout title="Dasbor Kasir">
      <Head title="Kasir" />

      <div className="kasir-page">
        <div className="kasir-subline">
          <span><i className="bi bi-person-badge" aria-hidden="true"></i>{staf?.nama} · {staf?.role}</span>
          {readOnly && <span className="kasir-readonly"><i className="bi bi-eye" aria-hidden="true"></i>Mode baca saja</span>}
        </div>

        <section className="card kasir-toolbar" aria-label="Pencarian, filter, dan pembaruan data">
          <div className="kasir-toolbar-top">
            <div className="kasir-sync">
              <span className="kasir-sync-status">
                <span className={`kasir-sync-dot${paused ? ' is-paused' : ' is-live'}`} aria-hidden="true"></span>
                {paused ? 'Auto-refresh dijeda' : `Auto-refresh ${AUTO_REFRESH_MS / 1000} dtk`}
                <span className="kasir-sync-sep">·</span>
                Diperbarui {fmtTime(lastSync)}
              </span>
              <button type="button" className="kasir-sync-btn" onClick={reloadDashboard} disabled={refreshing}>
                <i className={`bi ${refreshing ? 'bi-arrow-repeat is-spinning' : 'bi-arrow-clockwise'}`} aria-hidden="true"></i>
                {refreshing ? 'Memuat…' : 'Refresh'}
              </button>
              <button type="button" className={`kasir-sync-btn${paused ? ' is-paused' : ''}`} onClick={() => setPaused((v) => !v)}>
                <i className={`bi ${paused ? 'bi-play-fill' : 'bi-pause-fill'}`} aria-hidden="true"></i>
                {paused ? 'Lanjutkan' : 'Jeda'}
              </button>
            </div>

            <div className="kasir-search">
              <i className="bi bi-search" aria-hidden="true"></i>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama pelanggan, kode, atau nomor meja…"
                aria-label="Cari pesanan"
              />
              {query && (
                <button type="button" className="kasir-search-clear" aria-label="Hapus pencarian" onClick={() => setQuery('')}>
                  <i className="bi bi-x-lg" aria-hidden="true"></i>
                </button>
              )}
            </div>
          </div>

          <div className="kasir-filter-row">
            <div className="kasir-filter-scroll" role="group" aria-label="Filter status pesanan">
              {STATUS_FILTERS.map((f) => (
                <button
                  type="button"
                  key={f.id}
                  className={`kasir-chip${statusFilter === f.id ? ' is-active' : ''}`}
                  onClick={() => setStatusFilter(f.id)}
                  aria-pressed={statusFilter === f.id}
                >
                  <i className={`bi ${f.icon}`} aria-hidden="true"></i>{f.label}
                  <span className="kasir-chip-count">{counts[f.id] ?? 0}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="kasir-filter-row kasir-filter-row-tipe">
            <div className="kasir-filter-scroll" role="group" aria-label="Filter tipe penyajian">
              {TIPE_FILTERS.map((f) => (
                <button
                  type="button"
                  key={f.id}
                  className={`kasir-chip is-tipe${tipeFilter === f.id ? ' is-active' : ''}`}
                  onClick={() => setTipeFilter(f.id)}
                  aria-pressed={tipeFilter === f.id}
                >
                  <i className={`bi ${f.icon}`} aria-hidden="true"></i>{f.label}
                </button>
              ))}
            </div>
            {filterAktif && (
              <button
                type="button"
                className="kasir-reset"
                onClick={() => { setStatusFilter('semua'); setTipeFilter('semua'); setQuery(''); }}
              >
                <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>Reset
              </button>
            )}
          </div>
        </section>

        <div className="kasir-kpi-grid">
          <div className="kasir-kpi is-pending">
            <span className="kasir-kpi-icon"><i className="bi bi-hourglass-split" aria-hidden="true"></i></span>
            <span className="kasir-kpi-label">Menunggu Konfirmasi</span>
            <span className="kasir-kpi-value">{kpi.menunggu}</span>
            <span className="kasir-kpi-foot">pesanan hari ini</span>
          </div>
          <div className="kasir-kpi is-progress">
            <span className="kasir-kpi-icon"><i className="bi bi-fire" aria-hidden="true"></i></span>
            <span className="kasir-kpi-label">Sedang Diproses</span>
            <span className="kasir-kpi-value">{kpi.diproses}</span>
            <span className="kasir-kpi-foot">disiapkan dapur hari ini</span>
          </div>
          <div className="kasir-kpi is-done">
            <span className="kasir-kpi-icon"><i className="bi bi-check2-circle" aria-hidden="true"></i></span>
            <span className="kasir-kpi-label">Selesai</span>
            <span className="kasir-kpi-value">{kpi.selesai}</span>
            <span className="kasir-kpi-foot">disajikan hari ini</span>
          </div>
          <div className="kasir-kpi is-revenue">
            <span className="kasir-kpi-icon"><i className="bi bi-wallet2" aria-hidden="true"></i></span>
            <span className="kasir-kpi-label">Omzet Hari Ini</span>
            <span className="kasir-kpi-value">{rp(kpi.omzet_harian)}</span>
            <span className="kasir-kpi-foot">{kpi.transaksi_harian} transaksi lunas</span>
          </div>
          <div className="kasir-kpi is-revenue is-monthly">
            <span className="kasir-kpi-icon"><i className="bi bi-graph-up-arrow" aria-hidden="true"></i></span>
            <span className="kasir-kpi-label">Omzet Bulan Ini</span>
            <span className="kasir-kpi-value">{rp(kpi.omzet_bulanan)}</span>
            <span className="kasir-kpi-foot">{kpi.transaksi_bulanan} transaksi lunas · {bulanAktif ? fmtBulan(bulanAktif) : 'bulan berjalan'}</span>
          </div>
        </div>

        <div className="kasir-insight-grid">
          <section className="card kasir-panel" aria-labelledby="kasir-rekap-title">
            <div className="kasir-panel-head">
              <div>
                <h5 id="kasir-rekap-title" className="mb-1">Rekap Omzet</h5>
                <div className="small text-secondary">Hanya pesanan lunas & tidak dibatalkan.</div>
              </div>
              <div className="kasir-toggle" role="group" aria-label="Rentang rekap omzet">
                <button type="button" className={rekapMode === 'harian' ? 'is-active' : ''} onClick={() => setRekapMode('harian')} aria-pressed={rekapMode === 'harian'}>7 Hari</button>
                <button type="button" className={rekapMode === 'bulanan' ? 'is-active' : ''} onClick={() => setRekapMode('bulanan')} aria-pressed={rekapMode === 'bulanan'}>6 Bulan</button>
              </div>
            </div>
            <div className="kasir-recap-list">
              {rekap.length === 0 ? (
                <div className="kasir-empty">Belum ada data omzet.</div>
              ) : rekap.map((r) => {
                const omzet = Number(r.omzet) || 0;
                return (
                  <div className="kasir-recap-row" key={r.tanggal || r.bulan}>
                    <span className="kasir-recap-label">{rekapMode === 'harian' ? fmtHari(r.tanggal) : fmtBulan(r.bulan)}</span>
                    <span className="kasir-recap-track">
                      <span className="kasir-recap-bar" style={{ width: `${omzet > 0 ? Math.max(4, Math.round((omzet / rekapMax) * 100)) : 0}%` }} />
                    </span>
                    <span className="kasir-recap-amount">
                      {rp(omzet)}
                      <small>{r.transaksi} transaksi</small>
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card kasir-panel kasir-cta" aria-labelledby="kasir-terlaris-title">
            <span className="kasir-cta-icon"><i className="bi bi-trophy" aria-hidden="true"></i></span>
            <h5 id="kasir-terlaris-title" className="mb-1">Menu Terlaris</h5>
            <p>Peringkat item, kuah, rasa, dan level pedas dari transaksi lunas kini punya halaman khusus.</p>
            <Link className="btn btn-brand btn-sm" href="/menu-terlaris">
              <i className="bi bi-bar-chart-line me-1" aria-hidden="true"></i>Buka Menu Terlaris
            </Link>
          </section>
        </div>

        <div className="kasir-list-head">
          <div>
            <h4 className="mb-0">Daftar Pesanan</h4>
            <span className="small text-secondary">
              Menampilkan {filtered.length} dari {allOrders.length} pesanan terbaru{filterAktif ? ' (terfilter)' : ''}
            </span>
          </div>
          <span className="kasir-total-chip"><i className="bi bi-receipt-cutoff" aria-hidden="true"></i>{kpi.total_hari_ini} pesanan hari ini</span>
        </div>

        {filtered.length === 0 ? (
          <div className="card kasir-empty-card">
            <i className="bi bi-inbox" aria-hidden="true"></i>
            <strong>Tidak ada pesanan yang cocok.</strong>
            <span>Ubah kata pencarian atau reset filter untuk melihat semua pesanan.</span>
            {filterAktif && (
              <button
                type="button"
                className="btn btn-outline-brand btn-sm"
                onClick={() => { setStatusFilter('semua'); setTipeFilter('semua'); setQuery(''); }}
              >
                Reset filter
              </button>
            )}
          </div>
        ) : filtered.map((o) => (
          <OrderCard
            key={o.id}
            o={o}
            readOnly={readOnly}
            busy={busyId === o.id}
            onAction={handleAction}
            onReceipt={setReceipt}
          />
        ))}
      </div>

      {receipt && <ReceiptModal order={receipt} onClose={() => setReceipt(null)} />}
    </StaffLayout>
  );
}
