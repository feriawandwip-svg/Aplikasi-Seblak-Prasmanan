import { Head, router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';
import ToppingName from '../../Components/ToppingName';
import {
  labelMetodeBayar,
  labelStatusPembayaran,
  labelStatusPesanan,
  labelTipePesanan,
  jenisSeblakLabel as jenisLabel,
  levelLabel,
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
    harga_subtotal: o.harga_subtotal,
    harga_kuah: o.harga_kuah,
    surcharge_level: o.surcharge_level,
    tot_harga: o.tot_harga,
    catatan: null,
    details: o.details || [],
  }];
};

function printStruk(o, opts = {}) {
  const daftar = racikanDari(o);
  const mode = opts.mode === 'per_orang' ? 'per_orang' : 'gabungan';
  const uang = opts.uang || {}; // { gabungan: number, perOrang: {idx:number} }
  const esc = (v) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

  const renderPerson = (r, i, showPay) => {
    const total = Number(r.tot_harga) || 0;
    const diterima = Number((uang.perOrang || {})[i]);
    const punyaBayar = Number.isFinite(diterima) && diterima >= 0;
    const kembalian = punyaBayar ? Math.max(0, diterima - total) : (r.kembalian !== null && r.kembalian !== undefined ? Number(r.kembalian) : null);
    return `
    <div class="person">
      <div class="person-head"><strong>${i + 1}. ${esc(r.nama_orang || '-')}</strong><span>${rp(total)}</span></div>
      <div class="person-meta">${jenisLabel(r.jenis_seblak)} / Lvl ${r.level} - ${levelLabel(r.level)}</div>
      <table>
        ${(r.details || []).map((d) => `
          <tr>
            <td>${esc(d.nama_barang)} x${d.qty}${d.catatan ? `<div style="color:#b45309;font-size:11px">${esc(d.catatan)}</div>` : ''}</td>
            <td style="text-align:right">${rp(d.subtotal)}</td>
          </tr>`).join('')}
        ${Number(r.surcharge_level) > 0 ? `<tr><td>Biaya Level ${r.level}</td><td style="text-align:right">${rp(r.surcharge_level)}</td></tr>` : ''}
        <tr class="tot"><td>Total racikan</td><td style="text-align:right">${rp(total)}</td></tr>
        ${punyaBayar ? `<tr><td>Uang Diterima</td><td style="text-align:right">${rp(diterima)}</td></tr><tr class="tot"><td>Kembalian</td><td style="text-align:right">${rp(kembalian)}</td></tr>` : ''}
      </table>
      ${r.catatan ? `<div style="font-size:12px">Catatan racikan: ${esc(r.catatan)}</div>` : ''}
    </div>`;
  };

  const totalGabungan = Number(o.tot_harga) || 0;
  const diterimaGabungan = Number.isFinite(Number(uang.gabungan)) ? Number(uang.gabungan) : (o.jumlah_bayar !== null && o.jumlah_bayar !== undefined ? Number(o.jumlah_bayar) : NaN);
  const punyaBayarGabungan = Number.isFinite(diterimaGabungan) && diterimaGabungan >= 0;
  const kembalianGabungan = punyaBayarGabungan ? (o.kembalian !== null && o.kembalian !== undefined && !Number.isFinite(Number(uang.gabungan)) ? Number(o.kembalian) : Math.max(0, diterimaGabungan - totalGabungan)) : null;

  const header = `
    <h2>Seblak Prasmanan</h2><div class="muted">Struk Pembayaran ${mode === 'per_orang' ? '(Terpisah Per Orang)' : '(Gabungan 1 Meja)'}</div><hr/>
    <div style="font-size:13px">
      <div><strong>Kode:</strong> ${esc(o.kode)}</div>
      <div><strong>Nama:</strong> ${esc(o.nama_pelanggan)}</div>
      <div><strong>Jumlah Orang:</strong> ${Number(o.jumlah_orang) || daftar.length}</div>
      <div><strong>Tipe:</strong> ${labelTipePesanan(o)}</div>
      <div><strong>Waktu:</strong> ${fmtDateTime(o.dibuat_pada)}</div>
      <div><strong>Metode Pembayaran:</strong> ${labelMetodeBayar(o.metode_bayar)}</div>
      <div><strong>Status:</strong> ${labelStatusPembayaran(o.status_pembayaran)} / ${labelStatusPesanan(o.status_pesanan)}</div>
    </div>`;

  const footerTotal = `
    <table>
      <tr><td>Subtotal semua item</td><td style="text-align:right">${rp(o.harga_subtotal)}</td></tr>
      ${Number(o.surcharge_level) > 0 ? `<tr><td>Biaya Tambahan Level</td><td style="text-align:right">${rp(o.surcharge_level)}</td></tr>` : ''}
      <tr class="tot"><td>Total Keseluruhan</td><td style="text-align:right">${rp(totalGabungan)}</td></tr>
      ${punyaBayarGabungan ? `<tr><td>Jumlah Bayar</td><td style="text-align:right">${rp(diterimaGabungan)}</td></tr><tr class="tot"><td>Kembalian</td><td style="text-align:right">${rp(kembalianGabungan)}</td></tr>` : ''}
    </table>
    ${o.catatan ? `<div style="font-size:12px">Catatan: ${esc(o.catatan)}</div>` : ''}
    <div class="center">Terima kasih!</div>`;

  let body = '';
  if (mode === 'per_orang') {
    body = daftar.map((r, i) => `<div class="wrap page">${header}${renderPerson(r, i, true)}<div class="center">Struk ${i + 1} dari ${daftar.length}</div></div>`).join('<div class="page-break"></div>');
  } else {
    body = `<div class="wrap">${header}${daftar.map((r, i) => renderPerson(r, i, false)).join('')}${footerTotal}</div>`;
  }

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Struk ${esc(o.kode)}</title>
  <style>body{font-family:Arial,sans-serif;padding:16px;color:#111} .wrap{max-width:340px;margin:0 auto} h2{margin:0;text-align:center} .muted{color:#666;font-size:12px;text-align:center} table{width:100%;border-collapse:collapse;margin:8px 0;font-size:13px} td{padding:4px 0;border-bottom:1px dashed #ddd} .tot td{font-weight:bold;border-bottom:none} .center{text-align:center;font-size:12px;color:#666;margin-top:12px} .person{margin-top:10px;border-top:1px solid #ddd;padding-top:8px} .person-head{display:flex;justify-content:space-between;gap:8px;font-size:13px} .person-meta{color:#666;font-size:11px;margin:2px 0 4px} .page-break{page-break-after:always;border-top:1px dashed #bbb;margin:16px 0} @media print{.page-break{border:0;margin:0}}</style>
  </head><body>${body}<script>window.onload=()=>{window.print();}</script></body></html>`;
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
          <span className="badge text-bg-light border text-dark">{labelMetodeBayar(o.metode_bayar)}</span>
        </div>
      </td>
      <td className="text-end kasir-row-actions" onClick={(e) => e.stopPropagation()}>
        {!readOnly && isPending ? (
          <div className="d-inline-flex gap-1 flex-wrap justify-content-end">
            <button type="button" className="btn btn-brand btn-sm" disabled={busy} onClick={() => onAction(o, 'lunas')} title="Konfirmasi lunas & proses">
              <i className="bi bi-check2-circle" aria-hidden="true"></i><span className="d-none d-xl-inline ms-1">{busy ? 'Memproses…' : 'Konfirmasi'}</span>
            </button>
            <button type="button" className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => onAction(o, 'batal')} title="Batalkan">
              <i className="bi bi-x-circle" aria-hidden="true"></i>
            </button>
          </div>
        ) : !readOnly && isDiproses ? (
          <button type="button" className="btn btn-success btn-sm" disabled={busy} onClick={() => onAction(o, 'selesai')} title="Tandai selesai">
            <i className="bi bi-check2-all" aria-hidden="true"></i><span className="d-none d-xl-inline ms-1">{busy ? 'Memproses…' : 'Selesai'}</span>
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
            <span className="badge text-bg-light border text-dark">Metode: {labelMetodeBayar(o.metode_bayar)}</span>
          </div>
          {o.metode_bayar === 'qris' && o.status_pembayaran === 'pending' && (
            <div className="alert alert-info py-2 small">
              <i className="bi bi-qr-code me-1" aria-hidden="true"></i>
              Pelanggan memilih <strong>QRIS</strong>. Pastikan pembayaran sudah masuk sebelum menekan Konfirmasi Lunas.
            </div>
          )}

          {daftar.map((r, index) => (
            <div className="kasir-person" key={r.id ?? index}>
              <div className="kasir-person-head">
                <span className="kasir-person-name"><i className="bi bi-person-circle" aria-hidden="true"></i>{r.nama_orang || `Orang ${index + 1}`}</span>
                <span className="kasir-person-total">{rp(r.tot_harga)}</span>
              </div>
              <div className="kasir-recipe-grid">
                <div className={`kasir-recipe${r.jenis_seblak ? '' : ' is-unknown'}`}><span>Jenis Seblak</span><strong>{jenisLabel(r.jenis_seblak)}</strong></div>
                <div className="kasir-recipe is-level"><span>Level Pedas</span><strong><i className="bi bi-fire me-1" aria-hidden="true"></i>Lvl {r.level} - {levelLabel(r.level)}</strong></div>
              </div>
              <div className="kasir-toppings">
                <div className="kasir-block-label"><i className="bi bi-basket" aria-hidden="true"></i>Topping ({(r.details || []).length})</div>
                <div className="kasir-topping-list">
                  {(r.details || []).length === 0 ? <span className="text-secondary small">Belum ada topping.</span> : (r.details || []).map((d) => (
                    <span className="kasir-topping" key={d.id}><span><ToppingName nama={d.nama_barang} /></span><b>x{d.qty}</b>{d.catatan && <em>{d.catatan}</em>}</span>
                  ))}
                </div>
              </div>
              <div className="kasir-receipt-person-sum mt-2">
                <span>Subtotal {rp(r.harga_subtotal)}</span>
                {Number(r.surcharge_level) > 0 && <span>Level {rp(r.surcharge_level)}</span>}
              </div>
              {r.catatan && <div className="kasir-order-note mt-2"><i className="bi bi-chat-left-text" aria-hidden="true"></i><span><strong>Catatan {r.nama_orang}:</strong> {r.catatan}</span></div>}
            </div>
          ))}

          {o.catatan && <div className="kasir-order-note"><i className="bi bi-chat-left-text" aria-hidden="true"></i><span><strong>Catatan pesanan:</strong> {o.catatan}</span></div>}

          <div className="kasir-breakdown mt-3">
            <span>Subtotal <strong>{rp(o.harga_subtotal)}</strong></span>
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

function ConfirmPaidModal({ order, busy, onClose, onSubmit }) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const o = order;
  const daftar = racikanDari(o);
  const total = Number(o.tot_harga) || 0;
  const isTunai = (o.metode_bayar || 'tunai') === 'tunai';
  const isQris = o.metode_bayar === 'qris';
  const canSplit = daftar.length > 1;
  const [mode, setMode] = useState('gabungan');
  const [uang, setUang] = useState(String(Math.round(total)));
  const [uangPerOrang, setUangPerOrang] = useState(() => daftar.map((r) => String(Math.round(Number(r.tot_harga) || 0))));
  const [err, setErr] = useState('');

  const bayar = uang === '' ? NaN : Number(uang);
  const kembalian = Number.isFinite(bayar) ? bayar - total : null;
  const setNominal = (n) => setUang(String(n));

  const submit = () => {
    setErr('');
    const payload = {};
    if (isTunai) {
      if (mode === 'per_orang' && canSplit) {
        const payments = [];
        for (let i = 0; i < daftar.length; i += 1) {
          const tagihan = Number(daftar[i].tot_harga) || 0;
          const diterima = uangPerOrang[i] === '' ? NaN : Number(uangPerOrang[i]);
          if (!Number.isFinite(diterima)) { setErr(`Masukkan jumlah bayar untuk ${daftar[i].nama_orang || `Orang ${i + 1}`}.`); return; }
          if (diterima < tagihan) { setErr(`Jumlah bayar ${daftar[i].nama_orang || `Orang ${i + 1}`} kurang dari tagihan.`); return; }
          payments.push({ racikan_id: daftar[i].id, jumlah_bayar: diterima });
        }
        payload.payments = payments;
        payload.jumlah_bayar = payments.reduce((s, p) => s + Number(p.jumlah_bayar || 0), 0);
      } else {
        if (!Number.isFinite(bayar)) { setErr('Masukkan jumlah bayar pembeli.'); return; }
        if (bayar < total) { setErr('Jumlah bayar kurang dari total tagihan.'); return; }
        payload.jumlah_bayar = bayar;
        payload.kembalian = Math.round((bayar - total) * 100) / 100;
      }
    } else if (isQris) {
      // QRIS: nominal bayar opsional; jika diisi tidak boleh negatif secara logika kembalian ditangani server.
      if (uang !== '' && Number.isFinite(bayar) && bayar >= 0) payload.jumlah_bayar = bayar;
    }
    onSubmit(payload);
  };

  const quick = [total, 20000, 50000, 100000].filter((v, i, a) => v >= total && a.findIndex((x) => Math.round(x) === Math.round(v)) === i).slice(0, 4);

  return (
    <div className="kasir-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="kasir-modal" role="dialog" aria-modal="true" aria-labelledby="kasir-confirm-title">
        <div className="kasir-modal-head">
          <div>
            <span className="kasir-modal-eyebrow"><i className="bi bi-check2-circle" aria-hidden="true"></i> Konfirmasi Pembayaran</span>
            <h3 id="kasir-confirm-title" className="mb-0">{o.kode}</h3>
            <div className="kasir-modal-sub"><span>Total tagihan: <strong className="text-brand">{rp(total)}</strong></span><span>Metode: <strong>{labelMetodeBayar(o.metode_bayar)}</strong></span></div>
          </div>
          <button type="button" className="kasir-modal-close" aria-label="Tutup" onClick={onClose}><i className="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <div className="kasir-modal-body">
          {isQris && <div className="alert alert-info py-2 small">Pesanan QRIS: pastikan dana sudah masuk. Nominal bayar opsional, kembalian tidak diberlakukan.</div>}
          {isTunai && canSplit && (
            <div className="mb-3">
              <label className="form-label small fw-semibold mb-1">Mode Konfirmasi Tunai</label>
              <div className="d-flex gap-2 flex-wrap">
                <label className={`btn btn-sm ${mode === 'gabungan' ? 'btn-brand' : 'btn-outline-secondary'}`}>
                  <input type="radio" className="d-none" checked={mode === 'gabungan'} onChange={() => setMode('gabungan')} /> Gabungan
                </label>
                <label className={`btn btn-sm ${mode === 'per_orang' ? 'btn-brand' : 'btn-outline-secondary'}`}>
                  <input type="radio" className="d-none" checked={mode === 'per_orang'} onChange={() => setMode('per_orang')} /> Per Orang
                </label>
              </div>
            </div>
          )}

          {isTunai && mode === 'per_orang' && canSplit ? (
            <div className="d-grid gap-2">
              {daftar.map((r, i) => {
                const tagihan = Number(r.tot_harga) || 0;
                const diterima = uangPerOrang[i] === '' ? NaN : Number(uangPerOrang[i]);
                const kembali = Number.isFinite(diterima) ? diterima - tagihan : null;
                return (
                  <div className="border rounded-3 p-2" key={r.id ?? i}>
                    <div className="fw-semibold small mb-1">{r.nama_orang || `Orang ${i + 1}`} — Tagihan {rp(tagihan)}</div>
                    <div className="row g-2 align-items-end">
                      <div className="col-sm-7">
                        <label className="form-label small mb-1">Jumlah Bayar Pembeli</label>
                        <input type="number" min="0" className="form-control form-control-sm" value={uangPerOrang[i]} onChange={(e) => { const next = [...uangPerOrang]; next[i] = e.target.value; setUangPerOrang(next); }} />
                      </div>
                      <div className="col-sm-5">
                        <div className="small text-secondary">Kembalian</div>
                        <div className={`fw-semibold ${kembali !== null && kembali < 0 ? 'text-danger' : 'text-success'}`}>{kembali === null ? '-' : (kembali < 0 ? `Kurang ${rp(Math.abs(kembali))}` : rp(kembali))}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="border rounded-3 p-3">
              <label className="form-label small mb-1">Jumlah Bayar Pembeli {isQris ? '(opsional)' : ''}</label>
              <input type="number" min="0" className="form-control" value={uang} onChange={(e) => setUang(e.target.value)} placeholder={String(total)} />
              {isTunai && (
                <div className="d-flex gap-2 flex-wrap mt-2">
                  {quick.map((n) => <button key={n} type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setNominal(Math.round(n))}>{n === total ? 'Uang Pas' : rp(n)}</button>)}
                </div>
              )}
              <div className="mt-2 small text-secondary">Kembalian</div>
              <div className={`fs-5 fw-bold ${kembalian !== null && kembalian < 0 ? 'text-danger' : 'text-success'}`}>{kembalian === null ? '-' : (kembalian < 0 ? `Kurang ${rp(Math.abs(kembalian))}` : rp(kembalian))}</div>
              {isTunai && <div className="form-text">Konfirmasi lunas diblokir jika jumlah bayar kurang dari total tagihan.</div>}
            </div>
          )}

          {err && <div className="alert alert-danger py-2 mt-3 mb-0">{err}</div>}
        </div>
        <div className="kasir-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={busy}>Batal</button>
          <button type="button" className="btn btn-brand" onClick={submit} disabled={busy}><i className="bi bi-check2-circle me-1" aria-hidden="true"></i>{busy ? 'Memproses...' : 'Simpan & Konfirmasi Lunas'}</button>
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
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const o = order;
  const daftar = racikanDari(o);
  const jumlahOrang = Number(o.jumlah_orang) || daftar.length;
  const surcharge = Number(o.surcharge_level) || 0;
  const isTunai = (o.metode_bayar || 'tunai') === 'tunai';
  const canSplit = daftar.length > 1;
  const [mode, setMode] = useState('gabungan');
  const [uangGabungan, setUangGabungan] = useState('');
  const [uangPerOrang, setUangPerOrang] = useState(() => daftar.map((r) => (r.jumlah_bayar !== null && r.jumlah_bayar !== undefined ? String(r.jumlah_bayar) : '')));
  const [err, setErr] = useState('');

  const total = Number(o.tot_harga) || 0;
  const bayarGabunganExisting = o.jumlah_bayar !== null && o.jumlah_bayar !== undefined ? Number(o.jumlah_bayar) : NaN;
  const bayarGabunganInput = uangGabungan === '' ? NaN : Number(uangGabungan);
  const bayarGabungan = Number.isFinite(bayarGabunganInput) ? bayarGabunganInput : bayarGabunganExisting;
  const kembalianGabungan = Number.isFinite(bayarGabungan) ? bayarGabungan - total : (o.kembalian !== null && o.kembalian !== undefined ? Number(o.kembalian) : null);

  const validasiDanCetak = () => {
    setErr('');
    if (isTunai) {
      if (mode === 'gabungan') {
        if (!Number.isFinite(bayarGabungan)) { setErr('Masukkan nominal uang diterima (tunai).'); return; }
        if (bayarGabungan < total) { setErr('Uang diterima kurang dari total tagihan.'); return; }
      } else {
        for (let i = 0; i < daftar.length; i += 1) {
          const tagihan = Number(daftar[i].tot_harga) || 0;
          const diterima = uangPerOrang[i] === '' ? NaN : Number(uangPerOrang[i]);
          if (!Number.isFinite(diterima)) { setErr(`Masukkan uang diterima untuk ${daftar[i].nama_orang || `Orang ${i + 1}`}.`); return; }
          if (diterima < tagihan) { setErr(`Uang diterima ${daftar[i].nama_orang || `Orang ${i + 1}`} kurang dari tagihan.`); return; }
        }
      }
    }
    const perOrang = {};
    daftar.forEach((r, i) => {
      const v = uangPerOrang[i];
      if (v !== '' && Number.isFinite(Number(v))) perOrang[i] = Number(v);
      else if (r.jumlah_bayar !== null && r.jumlah_bayar !== undefined) perOrang[i] = Number(r.jumlah_bayar);
    });
    printStruk(o, { mode, uang: { gabungan: Number.isFinite(bayarGabungan) ? bayarGabungan : undefined, perOrang } });
  };

  return (
    <div className="kasir-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="kasir-modal" role="dialog" aria-modal="true" aria-labelledby="kasir-receipt-title">
        <div className="kasir-modal-head">
          <div>
            <span className="kasir-modal-eyebrow"><i className="bi bi-receipt" aria-hidden="true"></i> Ringkasan Struk</span>
            <h3 id="kasir-receipt-title" className="mb-0">{o.kode}</h3>
          </div>
          <button type="button" className="kasir-modal-close" aria-label="Tutup struk" onClick={onClose}><i className="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>

        <div className="kasir-modal-body">
          <div className="kasir-receipt-brand">
            <span className="brand-mark"><i className="bi bi-fire" aria-hidden="true"></i></span>
            <div><strong>Seblak Prasmanan</strong><small>Struk pesanan • {fmtDateTime(o.dibuat_pada)}</small></div>
          </div>

          <div className="kasir-receipt-meta">
            <div><span>Nama Panggilan</span><strong>{o.nama_pelanggan}</strong></div>
            <div><span>Jumlah Orang</span><strong>{jumlahOrang}</strong></div>
            <div><span>Penyajian</span><strong>{labelTipePesanan(o)}</strong></div>
            <div><span>Metode Pembayaran</span><strong>{labelMetodeBayar(o.metode_bayar)}</strong></div>
            <div><span>Status Pembayaran</span><strong>{labelStatusPembayaran(o.status_pembayaran)}</strong></div>
            <div><span>Pesanan</span><strong>{labelStatusPesanan(o.status_pesanan)}</strong></div>
          </div>

          {canSplit && (
            <div className="mb-3">
              <label className="form-label small fw-semibold mb-1">Mode Cetak Struk</label>
              <div className="d-flex gap-2 flex-wrap">
                <label className={`btn btn-sm ${mode === 'gabungan' ? 'btn-brand' : 'btn-outline-secondary'}`}>
                  <input type="radio" className="d-none" name={`mode-${o.id}`} checked={mode === 'gabungan'} onChange={() => setMode('gabungan')} /> Gabungan (1 Meja)
                </label>
                <label className={`btn btn-sm ${mode === 'per_orang' ? 'btn-brand' : 'btn-outline-secondary'}`}>
                  <input type="radio" className="d-none" name={`mode-${o.id}`} checked={mode === 'per_orang'} onChange={() => setMode('per_orang')} /> Terpisah Per Orang
                </label>
              </div>
            </div>
          )}

          {daftar.map((r, index) => {
            const tagihanOrang = Number(r.tot_harga) || 0;
            const diterima = uangPerOrang[index] === '' ? NaN : Number(uangPerOrang[index]);
            const kembali = Number.isFinite(diterima) ? diterima - tagihanOrang : null;
            return (
              <div className="kasir-receipt-person" key={r.id ?? index}>
                <div className="kasir-receipt-person-head">
                  <strong>{index + 1}. {r.nama_orang || `Orang ${index + 1}`}</strong>
                  <span>{rp(tagihanOrang)}</span>
                </div>
                <div className="kasir-receipt-recipe">
                  <span><i className="bi bi-bowl-hot" aria-hidden="true"></i>{jenisLabel(r.jenis_seblak)}</span>
                  <span className="is-spicy"><i className="bi bi-fire" aria-hidden="true"></i>Lvl {r.level} - {levelLabel(r.level)}</span>
                </div>
                <table className="kasir-receipt-table">
                  <thead><tr><th>Item</th><th>Qty</th><th>Subtotal</th></tr></thead>
                  <tbody>
                    {(r.details || []).map((d) => (
                      <tr key={d.id}>
                        <td><ToppingName nama={d.nama_barang} />{d.catatan && <div className="kasir-receipt-item-note">{d.catatan}</div>}</td>
                        <td>{d.qty}</td>
                        <td>{rp(d.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="kasir-receipt-person-sum">
                  <span>Subtotal {rp(r.harga_subtotal)}</span>
                  {Number(r.surcharge_level) > 0 && <span>Level {rp(r.surcharge_level)}</span>}
                </div>
                {r.catatan && <div className="kasir-receipt-item-note">Catatan: {r.catatan}</div>}

                {isTunai && mode === 'per_orang' && (
                  <div className="border rounded-3 p-2 mt-2 bg-light">
                    <div className="row g-2 align-items-end">
                      <div className="col-sm-6">
                        <label className="form-label small mb-1">Uang Diterima ({r.nama_orang || `Orang ${index + 1}`})</label>
                        <input type="number" min="0" className="form-control form-control-sm" value={uangPerOrang[index]} onChange={(e) => { const next = [...uangPerOrang]; next[index] = e.target.value; setUangPerOrang(next); }} placeholder={String(tagihanOrang)} />
                      </div>
                      <div className="col-sm-6">
                        <div className="small text-secondary">Kembalian</div>
                        <div className={`fw-semibold ${kembali !== null && kembali < 0 ? 'text-danger' : 'text-success'}`}>{kembali === null ? '-' : (kembali < 0 ? `Kurang ${rp(Math.abs(kembali))}` : rp(kembali))}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <table className="kasir-receipt-table is-total-table">
            <tfoot>
              <tr><td colSpan="2">Subtotal semua item</td><td>{rp(o.harga_subtotal)}</td></tr>
              {surcharge > 0 && <tr><td colSpan="2">Biaya tambahan level</td><td>{rp(surcharge)}</td></tr>}
              <tr className="is-total"><td colSpan="2">Total keseluruhan</td><td>{rp(total)}</td></tr>
              {(o.jumlah_bayar !== null && o.jumlah_bayar !== undefined) && <tr><td colSpan="2">Jumlah Bayar</td><td>{rp(o.jumlah_bayar)}</td></tr>}
              {(o.kembalian !== null && o.kembalian !== undefined) && <tr><td colSpan="2">Kembalian</td><td>{rp(o.kembalian)}</td></tr>}
            </tfoot>
          </table>

          {isTunai && mode === 'gabungan' && (
            <div className="border rounded-3 p-3 mt-3">
              <div className="fw-semibold small mb-2"><i className="bi bi-cash-coin me-1" aria-hidden="true"></i>Pembayaran Tunai (Gabungan)</div>
              <div className="row g-2 align-items-end">
                <div className="col-sm-6">
                  <label className="form-label small mb-1">Uang Diterima / Dibayar</label>
                  <input type="number" min="0" className="form-control" value={uangGabungan} onChange={(e) => setUangGabungan(e.target.value)} placeholder={String(total)} />
                </div>
                <div className="col-sm-6">
                  <div className="small text-secondary">Kembalian</div>
                  <div className={`fs-5 fw-bold ${kembalianGabungan !== null && kembalianGabungan < 0 ? 'text-danger' : 'text-success'}`}>{kembalianGabungan === null ? '-' : (kembalianGabungan < 0 ? `Kurang ${rp(Math.abs(kembalianGabungan))}` : rp(kembalianGabungan))}</div>
                </div>
              </div>
              <div className="form-text">Nominal minimal sama dengan total tagihan. Kembalian dihitung otomatis.</div>
            </div>
          )}

          {isTunai && mode === 'per_orang' && <div className="alert alert-info py-2 small mt-3 mb-0">Mode <strong>Terpisah Per Orang</strong>: isi uang diterima tiap orang. Struk akan dicetak per orang.</div>}
          {!isTunai && <div className="alert alert-secondary py-2 small mt-3 mb-0">Metode <strong>{labelMetodeBayar(o.metode_bayar)}</strong> tidak memerlukan input uang tunai/kembalian.</div>}
          {o.catatan && <div className="kasir-receipt-note"><strong>Catatan pesanan:</strong> {o.catatan}</div>}
          {err && <div className="alert alert-danger py-2 mt-3 mb-0">{err}</div>}
        </div>

        <div className="kasir-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Tutup</button>
          <button type="button" className="btn btn-brand" onClick={validasiDanCetak}><i className="bi bi-printer me-1" aria-hidden="true"></i>{mode === 'per_orang' ? 'Cetak Struk Per Orang' : 'Cetak Struk'}</button>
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

  // Peran pemilik sudah disatukan ke admin: seluruh staf memiliki akses penuh.
  const readOnly = false;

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
        labelMetodeBayar(o.metode_bayar),
        o.metode_bayar || 'tunai',
        o.metode_bayar === 'qris' ? 'qris' : 'tunai',
      ].join(' ').toLowerCase();
      return teks.includes(q);
    });
  }, [allOrders, statusFilter, tipeFilter, query]);

  const [confirmOrder, setConfirmOrder] = useState(null);

  const submitAction = (o, action, payload = {}) => {
    setBusyId(o.id);
    router.post(`/kasir/pesanan/${o.id}/${action}`, payload, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => { if (action === 'lunas') setConfirmOrder(null); },
      onError: (errors) => {
        if (action === 'lunas') {
          const msg = errors?.jumlah_bayar || errors?.message || 'Gagal mengonfirmasi pembayaran.';
          // keep modal open; message shown via alert fallback
          alert(msg);
        }
      },
      onFinish: () => setBusyId(null),
    });
  };

  const handleAction = (o, action) => {
    if (action === 'batal' && !confirm(`Batalkan pesanan ${o.kode}? Tindakan ini tidak dapat dibatalkan.`)) return;
    if (action === 'lunas') { setConfirmOrder(o); return; }
    submitAction(o, action);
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
                    {paused ? 'Pembaruan otomatis dijeda' : `Pembaruan otomatis ${AUTO_REFRESH_MS / 1000} dtk`}
                    <span className="sb-sync-sep">·</span>
                    Diperbarui {fmtTime(lastSync)}
                  </span>
                  <button type="button" className="sb-sync-btn" onClick={reloadDashboard} disabled={refreshing}>
                    <i className={`bi ${refreshing ? 'bi-arrow-repeat sb-spin' : 'bi-arrow-clockwise'}`} aria-hidden="true"></i>
                    {refreshing ? 'Memuat…' : 'Muat Ulang'}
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
                <span>Ubah kata pencarian atau atur ulang filter untuk melihat semua pesanan.</span>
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
                      <th>Kode Pesanan</th>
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
      {confirmOrder && <ConfirmPaidModal order={confirmOrder} busy={busyId === confirmOrder.id} onClose={() => setConfirmOrder(null)} onSubmit={(payload) => submitAction(confirmOrder, 'lunas', payload)} />}
    </StaffLayout>
  );
}

