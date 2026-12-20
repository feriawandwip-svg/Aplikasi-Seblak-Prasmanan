import { Head, router } from '@inertiajs/react';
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
  { id: 'menunggu', label: 'Menunggu Konfirmasi', icon: 'bi-hourglass-split' },
  { id: 'diproses', label: 'Sedang Diproses', icon: 'bi-fire' },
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

const jumlahItem = (o) => racikanDari(o).reduce((s, r) => s + (r.details || []).reduce((n, d) => n + (Number(d.qty) || 0), 0), 0);
const ringkasItem = (o) => {
  const names = [];
  racikanDari(o).forEach((r) => (r.details || []).forEach((d) => { if (d.nama_barang && !names.includes(d.nama_barang)) names.push(d.nama_barang); }));
  const head = names.slice(0, 2).join(', ');
  const more = names.length - 2;
  return head ? `${head}${more > 0 ? ` +${more} lainnya` : ''}` : 'Tanpa topping';
};

function OrderRow({ o, readOnly, busy, onAction, onDetail }) {
  const isPending = o.status_pembayaran === 'pending' && o.status_pesanan === 'baru';
  const isDiproses = o.status_pesanan === 'disetujui_kasir';
  const daftar = racikanDari(o);
  const jumlahOrang = Number(o.jumlah_orang) || daftar.length;
  const qty = jumlahItem(o);
  return (
    <tr className={`kasir-row${isPending ? ' is-pending' : ''}`} onClick={() => onDetail(o)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onDetail(o); } }} tabIndex={0} role="button" aria-label={`Lihat detail ${o.kode}`}>
      <td className="kasir-row-code">
        <strong>{o.kode}</strong>
        <div className="kasir-row-sub d-md-none">{fmtDateTime(o.dibuat_pada)}</div>
      </td>
      <td className="d-none d-md-table-cell">{fmtDateTime(o.dibuat_pada)}</td>
      <td>
        <span className="kasir-row-main">{o.nama_pelanggan}</span>
        <div className="kasir-row-sub">
          <i className={`bi ${o.tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'} me-1`} aria-hidden="true"></i>
          {labelTipePesanan(o)} · {jumlahOrang} orang
        </div>
      </td>
      <td className="d-none d-lg-table-cell">
        <span className="kasir-row-main">{qty} item</span>
        <div className="kasir-row-sub">{ringkasItem(o)}</div>
      </td>
      <td className="text-end"><strong className="text-brand">{rp(o.tot_harga)}</strong></td>
      <td>
        <div className="kasir-row-badges">
          <span className={`badge text-bg-${PAY_BADGE[o.status_pembayaran] || 'secondary'}`}>{labelStatusPembayaran(o.status_pembayaran)}</span>
          <span className={`badge text-bg-${ORDER_BADGE[o.status_pesanan] || 'secondary'}`}>{labelStatusPesanan(o.status_pesanan)}</span>
        </div>
      </td>
      <td className="text-end kasir-row-actions" onClick={(e) => e.stopPropagation()}>
        {!readOnly && isPending ? (
          <div className="d-inline-flex gap-1 flex-wrap justify-content-end">
            <button type="button" className="btn btn-brand btn-sm" disabled={busy} onClick={() => onAction(o, 'lunas')} title="Konfirmasi lunas & proses">
              <i className="bi bi-check2-circle" aria-hidden="true"></i><span className="d-none d-xl-inline ms-1">{busy ? '...' : 'Konfirmasi'}</span>
            </button>
            <button type="button" className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => onAction(o, 'batal')} title="Batalkan">
              <i className="bi bi-x-circle" aria-hidden="true"></i>
            </button>
          </div>
        ) : !readOnly && isDiproses ? (
          <button type="button" className="btn btn-success btn-sm" disabled={busy} onClick={() => onAction(o, 'selesai')} title="Tandai selesai">
            <i className="bi bi-check2-all" aria-hidden="true"></i><span className="d-none d-xl-inline ms-1">{busy ? '...' : 'Selesai'}</span>
          </button>
        ) : (
          <span className="btn btn-outline-secondary btn-sm kasir-row-detail-hint"><i className="bi bi-chevron-right" aria-hidden="true"></i></span>
        )}
      </td>
    </tr>
  );
}

function OrderDetailModal({ order, onClose, readOnly, busy, onAction, onReceipt }) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const o = order;
  const isPending = o.status_pembayaran === 'pending' && o.status_pesanan === 'baru';
  const isDiproses = o.status_pesanan === 'disetujui_kasir';
  const daftar = racikanDari(o);
  const jumlahOrang = Number(o.jumlah_orang) || daftar.length;
  const kuahHarga = Number(o.harga_kuah) || 0;
  const surcharge = Number(o.surcharge_level) || 0;

  return (
    <div className="kasir-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="kasir-modal kasir-modal-wide" role="dialog" aria-modal="true" aria-labelledby="kasir-detail-title">
        <div className="kasir-modal-head">
          <div>
            <span className="kasir-modal-eyebrow"><i className="bi bi-receipt" aria-hidden="true"></i> Detail Pesanan</span>
            <h3 id="kasir-detail-title" className="mb-0">{o.kode}</h3>
            <div className="kasir-modal-sub">
              <span><i className="bi bi-person" aria-hidden="true"></i>Nama panggilan: {o.nama_pelanggan}</span>
              <span><i className={`bi ${o.tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'}`} aria-hidden="true"></i>{labelTipePesanan(o)}</span>
              <span><i className="bi bi-people" aria-hidden="true"></i>{jumlahOrang} orang</span>
              <span><i className="bi bi-clock" aria-hidden="true"></i>{fmtDateTime(o.dibuat_pada)}</span>
            </div>
          </div>
          <button type="button" className="kasir-modal-close" aria-label="Tutup detail" onClick={onClose}>
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <div className="kasir-modal-body">
          <div className="d-flex gap-2 flex-wrap mb-3">
            <span className={`badge text-bg-${PAY_BADGE[o.status_pembayaran] || 'secondary'}`}>{labelStatusPembayaran(o.status_pembayaran)}</span>
            <span className={`badge text-bg-${ORDER_BADGE[o.status_pesanan] || 'secondary'}`}>{labelStatusPesanan(o.status_pesanan)}</span>
            <span className="badge text-bg-light border text-dark">Total {rp(o.tot_harga)}</span>
          </div>

          {daftar.map((r, index) => (
            <div className="kasir-person" key={r.id ?? index}>
              <div className="kasir-person-head">
                <span className="kasir-person-name"><i className="bi bi-person-circle" aria-hidden="true"></i>{r.nama_orang || `Orang ${index + 1}`}</span>
                <span className="kasir-person-total">{rp(r.tot_harga)}</span>
              </div>
              <div className="kasir-recipe-grid">
                <div className={`kasir-recipe${r.jenis_seblak ? '' : ' is-unknown'}`}><span>Jenis Seblak</span><strong>{jenisLabel(r.jenis_seblak)}</strong></div>
                <div className="kasir-recipe"><span>Jenis Kuah</span><strong>{r.kuah?.nama || '-'}</strong></div>
                <div className={`kasir-recipe${r.rasa ? '' : ' is-unknown'}`}><span>Rasa</span><strong>{rasaLabel(r.rasa)}</strong></div>
                <div className="kasir-recipe is-level"><span>Level Pedas</span><strong><i className="bi bi-fire me-1" aria-hidden="true"></i>L{r.level} - {levelLabel(r.level)}</strong></div>
              </div>
              <div className="kasir-toppings">
                <div className="kasir-block-label"><i className="bi bi-basket" aria-hidden="true"></i>Topping ({(r.details || []).length})</div>
                <div className="kasir-topping-list">
                  {(r.details || []).length === 0 ? <span className="text-secondary small">Belum ada topping.</span> : (r.details || []).map((d) => (
                    <span className="kasir-topping" key={d.id}><span>{d.nama_barang}</span><b>x{d.qty}</b>{d.catatan && <em>{d.catatan}</em>}</span>
                  ))}
                </div>
              </div>
              <div className="kasir-receipt-person-sum mt-2">
                <span>Subtotal {rp(r.harga_subtotal)}</span>
                <span>Kuah {Number(r.harga_kuah) > 0 ? rp(r.harga_kuah) : 'Gratis'}</span>
                {Number(r.surcharge_level) > 0 && <span>Level {rp(r.surcharge_level)}</span>}
              </div>
              {r.catatan && <div className="kasir-order-note mt-2"><i className="bi bi-chat-left-text" aria-hidden="true"></i><span><strong>Catatan {r.nama_orang}:</strong> {r.catatan}</span></div>}
            </div>
          ))}

          {o.catatan && <div className="kasir-order-note"><i className="bi bi-chat-left-text" aria-hidden="true"></i><span><strong>Catatan pesanan:</strong> {o.catatan}</span></div>}

          <div className="kasir-breakdown mt-3">
            <span>Subtotal <strong>{rp(o.harga_subtotal)}</strong></span>
            <span>Kuah <strong>{kuahHarga > 0 ? rp(kuahHarga) : 'Gratis'}</strong></span>
            {surcharge > 0 && <span>Level <strong>{rp(surcharge)}</strong></span>}
            <span className="ms-auto">Total <strong className="text-brand">{rp(o.tot_harga)}</strong></span>
          </div>
        </div>

        <div className="kasir-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Tutup</button>
          <button type="button" className="btn btn-outline-secondary" onClick={() => onReceipt(o)}><i className="bi bi-printer me-1" aria-hidden="true"></i>Cetak Struk</button>
          {!readOnly && isPending && (
            <>
              <button type="button" className="btn btn-outline-danger" disabled={busy} onClick={() => onAction(o, 'batal')}><i className="bi bi-x-circle me-1" aria-hidden="true"></i>Batalkan</button>
              <button type="button" className="btn btn-brand" disabled={busy} onClick={() => onAction(o, 'lunas')}><i className="bi bi-check2-circle me-1" aria-hidden="true"></i>{busy ? 'Memproses...' : 'Konfirmasi Lunas & Proses'}</button>
            </>
          )}
          {!readOnly && isDiproses && (
            <button type="button" className="btn btn-success" disabled={busy} onClick={() => onAction(o, 'selesai')}><i className="bi bi-check2-all me-1" aria-hidden="true"></i>{busy ? 'Memproses...' : 'Tandai Selesai'}</button>
          )}
        </div>
      </div>
    </div>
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
            <div><span>Nama Panggilan</span><strong>{o.nama_pelanggan}</strong></div>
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

export default function Kasir({ staf, pending, lunas, batal, kpi }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [tipeFilter, setTipeFilter] = useState('semua');
  const [paused, setPaused] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(() => new Date());
  const [busyId, setBusyId] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [detail, setDetail] = useState(null);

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

  const filterAktif = statusFilter !== 'semua' || tipeFilter !== 'semua' || query.trim() !== '';

  return (
    <StaffLayout
      title="Dasbor Kasir"
      breadcrumb={[
        { label: 'Dasbor', href: '/kasir' },
        { label: 'Kasir' },
      ]}
      topbar={(
        <div className="sb-topbar-search-wrap">
          <div className="sb-topbar-search">
            <i className="bi bi-search" aria-hidden="true"></i>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, kode, atau nomor meja..."
              aria-label="Cari pesanan"
            />
            {query && (
              <button type="button" className="sb-topbar-search-clear" aria-label="Hapus pencarian" onClick={() => setQuery('')}>
                <i className="bi bi-x-lg" aria-hidden="true"></i>
              </button>
            )}
          </div>
        </div>
      )}
    >
      <Head title="Kasir" />

      <div className="kasir-page sb-kasir">
        <div className="sb-page-sub">
          <span className="sb-page-sub-item"><i className="bi bi-person-badge" aria-hidden="true"></i>{staf?.nama} · {staf?.role}</span>
          {readOnly && <span className="sb-readonly-pill"><i className="bi bi-eye" aria-hidden="true"></i>Mode baca saja</span>}
          <span className="sb-page-sub-item sb-page-sub-muted"><i className="bi bi-clock-history" aria-hidden="true"></i>Ringkasan hari ini</span>
        </div>

        <div className="row g-3 sb-kpi-row">
          <div className="col-xl-4 col-md-6">
            <div className="card sb-kpi-card sb-kpi-warning h-100">
              <div className="card-body sb-kpi-body">
                <div className="sb-kpi-main">
                  <div className="sb-kpi-label">Menunggu Konfirmasi</div>
                  <div className="sb-kpi-value">{kpi.menunggu}</div>
                  <div className="sb-kpi-note">pesanan baru hari ini</div>
                </div>
                <div className="sb-kpi-icon" aria-hidden="true"><i className="bi bi-hourglass-split"></i></div>
              </div>
              <button type="button" className="card-footer sb-kpi-footer" onClick={() => setStatusFilter('menunggu')}>
                <span>Lihat Pesanan</span>
                <i className="bi bi-chevron-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
          <div className="col-xl-4 col-md-6">
            <div className="card sb-kpi-card sb-kpi-primary h-100">
              <div className="card-body sb-kpi-body">
                <div className="sb-kpi-main">
                  <div className="sb-kpi-label">Sedang Diproses</div>
                  <div className="sb-kpi-value">{kpi.diproses}</div>
                  <div className="sb-kpi-note">sedang disiapkan hari ini</div>
                </div>
                <div className="sb-kpi-icon" aria-hidden="true"><i className="bi bi-fire"></i></div>
              </div>
              <button type="button" className="card-footer sb-kpi-footer" onClick={() => setStatusFilter('diproses')}>
                <span>Lihat Pesanan</span>
                <i className="bi bi-chevron-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
          <div className="col-xl-4 col-md-12">
            <div className="card sb-kpi-card sb-kpi-success h-100">
              <div className="card-body sb-kpi-body">
                <div className="sb-kpi-main">
                  <div className="sb-kpi-label">Selesai</div>
                  <div className="sb-kpi-value">{kpi.selesai}</div>
                  <div className="sb-kpi-note">selesai disajikan hari ini</div>
                </div>
                <div className="sb-kpi-icon" aria-hidden="true"><i className="bi bi-check2-circle"></i></div>
              </div>
              <button type="button" className="card-footer sb-kpi-footer" onClick={() => setStatusFilter('selesai')}>
                <span>Lihat Pesanan</span>
                <i className="bi bi-chevron-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>

        <div className="card sb-panel">
          <div className="card-header sb-panel-header">
            <div className="sb-panel-title">
              <i className="bi bi-table" aria-hidden="true"></i>
              <span>Daftar Pesanan</span>
            </div>
            <div className="sb-panel-meta">
              <span className="sb-panel-count">Menampilkan {filtered.length} dari {allOrders.length} pesanan terbaru</span>
              <span className="sb-total-chip"><i className="bi bi-receipt-cutoff" aria-hidden="true"></i>{kpi.total_hari_ini} pesanan hari ini</span>
            </div>
          </div>

          <div className="card-body sb-panel-body">
            <div className="sb-toolbar">
              <div className="sb-toolbar-top">
                <div className="sb-sync">
                  <span className="sb-sync-status">
                    <span className={`sb-sync-dot${paused ? ' is-paused' : ' is-live'}`} aria-hidden="true"></span>
                    {paused ? 'Auto-refresh dijeda' : `Auto-refresh ${AUTO_REFRESH_MS / 1000} dtk`}
                    <span className="sb-sync-sep">·</span>
                    Diperbarui {fmtTime(lastSync)}
                  </span>
                  <button type="button" className="sb-sync-btn" onClick={reloadDashboard} disabled={refreshing}>
                    <i className={`bi ${refreshing ? 'bi-arrow-repeat sb-spin' : 'bi-arrow-clockwise'}`} aria-hidden="true"></i>
                    {refreshing ? 'Memuat...' : 'Muat ulang'}
                  </button>
                  <button type="button" className={`sb-sync-btn${paused ? ' is-paused' : ''}`} onClick={() => setPaused((v) => !v)}>
                    <i className={`bi ${paused ? 'bi-play-fill' : 'bi-pause-fill'}`} aria-hidden="true"></i>
                    {paused ? 'Lanjutkan' : 'Jeda'}
                  </button>
                </div>
                {filterAktif && (
                  <button
                    type="button"
                    className="sb-reset-btn"
                    onClick={() => { setStatusFilter('semua'); setTipeFilter('semua'); setQuery(''); }}
                  >
                    <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>Reset filter
                  </button>
                )}
              </div>

              <div className="sb-filter-row">
                <div className="sb-filter-label"><i className="bi bi-funnel" aria-hidden="true"></i>Status</div>
                <div className="sb-filter-scroll" role="group" aria-label="Filter status pesanan">
                  {STATUS_FILTERS.map((f) => (
                    <button
                      type="button"
                      key={f.id}
                      className={`sb-filter-btn${statusFilter === f.id ? ' is-active' : ''}`}
                      onClick={() => setStatusFilter(f.id)}
                      aria-pressed={statusFilter === f.id}
                    >
                      <i className={`bi ${f.icon}`} aria-hidden="true"></i>
                      <span>{f.label}</span>
                      <span className="sb-filter-count">{counts[f.id] ?? 0}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="sb-filter-row">
                <div className="sb-filter-label"><i className="bi bi-layout-three-columns" aria-hidden="true"></i>Tipe</div>
                <div className="sb-filter-scroll" role="group" aria-label="Filter tipe penyajian">
                  {TIPE_FILTERS.map((f) => (
                    <button
                      type="button"
                      key={f.id}
                      className={`sb-filter-btn is-soft${tipeFilter === f.id ? ' is-active' : ''}`}
                      onClick={() => setTipeFilter(f.id)}
                      aria-pressed={tipeFilter === f.id}
                    >
                      <i className={`bi ${f.icon}`} aria-hidden="true"></i>
                      <span>{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="sb-empty">
                <div className="sb-empty-icon" aria-hidden="true"><i className="bi bi-inbox"></i></div>
                <strong>Tidak ada pesanan yang cocok.</strong>
                <span>Ubah kata pencarian atau reset filter untuk melihat semua pesanan.</span>
                {filterAktif && (
                  <button type="button" className="btn btn-outline-brand btn-sm" onClick={() => { setStatusFilter('semua'); setTipeFilter('semua'); setQuery(''); }}>
                    Reset filter
                  </button>
                )}
              </div>
            ) : (
              <div className="table-responsive sb-table-wrap">
                <table className="table table-bordered table-hover align-middle sb-table mb-0">
                  <thead>
                    <tr>
                      <th>Kode / Invoice</th>
                      <th className="d-none d-md-table-cell">Waktu</th>
                      <th>Pelanggan / Tipe</th>
                      <th className="d-none d-lg-table-cell">Item</th>
                      <th className="text-end">Total</th>
                      <th>Status</th>
                      <th className="text-end">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((o) => (
                      <OrderRow key={o.id} o={o} readOnly={readOnly} busy={busyId === o.id} onAction={handleAction} onDetail={setDetail} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {detail && (
        <OrderDetailModal
          order={detail}
          readOnly={readOnly}
          busy={busyId === detail.id}
          onAction={(o, action) => { handleAction(o, action); }}
          onReceipt={(o) => { setReceipt(o); }}
          onClose={() => setDetail(null)}
        />
      )}
      {receipt && <ReceiptModal order={receipt} onClose={() => setReceipt(null)} />}
    </StaffLayout>
  );
}
