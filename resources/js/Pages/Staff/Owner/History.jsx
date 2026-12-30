import { Head, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import StaffLayout from '../../../Layouts/StaffLayout';
import { labelStatusPembayaran, labelStatusPesanan, labelTipePesanan, jenisSeblakLabel as jenisLabel, levelLabel } from '../../../labels';

const AKSI_SISTEM = {
  login: 'Masuk',
  logout: 'Keluar',
  change_password: 'Ubah Kata Sandi',
  create: 'Tambah',
  update: 'Ubah',
  delete: 'Hapus',
  activate: 'Aktifkan',
  deactivate: 'Nonaktifkan',
  approve_order: 'Setujui Pesanan',
  cancel_order: 'Batalkan Pesanan',
  finish_order: 'Selesaikan Pesanan',
};
const MODUL_SISTEM = {
  auth: 'Autentikasi',
  bagian: 'Bagian',
  karyawan: 'Karyawan',
  pesanan: 'Pesanan',
  qris_kasir: 'QRIS Kasir',
};
const labelAksi = (aksi) => AKSI_SISTEM[aksi] || aksi || '-';
const labelModul = (modul) => MODUL_SISTEM[modul] || modul || '-';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const fmtDateTime = (value) => { const d = new Date(value); return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('id-ID', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }); };
const fmtTime = (value) => { const d = new Date(value); return Number.isNaN(d.getTime()) ? '-' : d.toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' }); };
const racikanDari = (o) => {
  if (Array.isArray(o?.racikan) && o.racikan.length) return o.racikan;
  return [{ id:`lama-${o?.id}`, nama_orang:o?.nama_pelanggan, jenis_seblak:o?.jenis_seblak, kuah:o?.kuah, level:o?.level, harga_subtotal:o?.harga_subtotal, harga_kuah:o?.harga_kuah, surcharge_level:o?.surcharge_level, tot_harga:o?.tot_harga, catatan:null, details:o?.details || [] }];
};

function OrderModal({ order, onClose }) {
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow='hidden'; const onKey=(e)=>{if(e.key==='Escape') onClose();}; window.addEventListener('keydown',onKey); return ()=>{document.body.style.overflow=prev; window.removeEventListener('keydown',onKey);}; }, [onClose]);
  if (!order) return null;
  const daftar = racikanDari(order);
  return (
    <div className="kasir-modal-backdrop" role="presentation" onMouseDown={(e)=>{ if(e.target===e.currentTarget) onClose(); }}>
      <div className="kasir-modal kasir-modal-wide" role="dialog" aria-modal="true">
        <div className="kasir-modal-head">
          <div>
            <span className="kasir-modal-eyebrow"><i className="bi bi-receipt" aria-hidden="true"></i> Detail Pesanan</span>
            <h3 className="mb-0">{order.kode}</h3>
            <div className="kasir-modal-sub">
              <span><i className="bi bi-person" aria-hidden="true"></i>{order.nama_pelanggan}</span>
              <span><i className="bi bi-clock" aria-hidden="true"></i>Dibuat {fmtDateTime(order.dibuat_pada)}</span>
              <span><i className="bi bi-check2-circle" aria-hidden="true"></i>Disetujui {fmtDateTime(order.approved_at)} oleh {order.approved_by_name || '-'}</span>
            </div>
          </div>
          <button type="button" className="kasir-modal-close" onClick={onClose} aria-label="Tutup"><i className="bi bi-x-lg"></i></button>
        </div>
        <div className="kasir-modal-body">
          <div className="d-flex gap-2 flex-wrap mb-3">
            <span className="badge text-bg-light border text-dark">{labelTipePesanan(order)}</span>
            <span className="badge text-bg-warning">{labelStatusPembayaran(order.status_pembayaran)}</span>
            <span className="badge text-bg-primary">{labelStatusPesanan(order.status_pesanan)}</span>
            <span className="badge text-bg-light border text-dark">Total {rp(order.tot_harga)}</span>
          </div>
          {daftar.map((r, idx) => (
            <div className="kasir-person" key={r.id ?? idx}>
              <div className="kasir-person-head"><span className="kasir-person-name"><i className="bi bi-person-circle" aria-hidden="true"></i>{r.nama_orang || `Orang ${idx+1}`}</span><span className="kasir-person-total">{rp(r.tot_harga)}</span></div>
              <div className="kasir-recipe-grid">
                <div className="kasir-recipe"><span>Jenis Seblak</span><strong>{jenisLabel(r.jenis_seblak)}</strong></div>
                <div className="kasir-recipe is-level"><span>Level Pedas</span><strong><i className="bi bi-fire me-1" aria-hidden="true"></i>Lvl {r.level} - {levelLabel(r.level)}</strong></div>
              </div>
              <div className="kasir-toppings">
                <div className="kasir-block-label"><i className="bi bi-basket" aria-hidden="true"></i>Topping ({(r.details||[]).length})</div>
                <div className="kasir-topping-list">{(r.details||[]).length === 0 ? <span className="text-secondary small">Belum ada topping.</span> : (r.details||[]).map((d) => <span className="kasir-topping" key={d.id}><span>{d.nama_barang}</span><b>x{d.qty}</b></span>)}</div>
              </div>
            </div>
          ))}
          {order.catatan && <div className="kasir-order-note"><i className="bi bi-chat-left-text" aria-hidden="true"></i><span><strong>Catatan pesanan:</strong> {order.catatan}</span></div>}
        </div>
        <div className="kasir-modal-foot"><button type="button" className="btn btn-outline-secondary" onClick={onClose}>Tutup</button></div>
      </div>
    </div>
  );
}

export default function History({ staf, filters, kasirOptions = [], approvals = [], sistem = [], selectedOrder = null }) {
  const [form, setForm] = useState({ tab: filters?.tab || 'persetujuan', tanggal: filters?.tanggal || '', kasir: filters?.kasir || '', q: filters?.q || '' });
  useEffect(() => { setForm({ tab: filters?.tab || 'persetujuan', tanggal: filters?.tanggal || '', kasir: filters?.kasir || '', q: filters?.q || '' }); }, [filters]);

  const apply = (patch = {}) => {
    const next = { ...form, ...patch };
    setForm(next);
    router.get('/owner/history', next, { preserveState: true, preserveScroll: true, replace: true });
  };

  const openDetail = (id) => {
    router.get('/owner/history', { ...form, order_id: id }, { preserveState: true, preserveScroll: true, replace: true });
  };
  const closeDetail = () => {
    router.get('/owner/history', { ...form }, { preserveState: true, preserveScroll: true, replace: true });
  };

  return (
    <StaffLayout title="Riwayat Sistem" breadcrumb={[{ label: 'Dasbor', href: '/kasir' }, { label: 'Riwayat Sistem' }]}>
      <Head title="Riwayat Sistem" />
      <div className="sb-page-sub">
        <span className="sb-page-sub-item"><i className="bi bi-clock-history" aria-hidden="true"></i>Riwayat persetujuan pesanan dan log sistem.</span>
        <span className="sb-page-sub-item sb-page-sub-muted"><i className="bi bi-shield-lock" aria-hidden="true"></i>Khusus admin</span>
      </div>

      <div className="card sb-panel">
        <div className="card-header sb-panel-header">
          <div className="sb-panel-title"><i className="bi bi-journal-text" aria-hidden="true"></i><span>Riwayat</span></div>
          <div className="sb-panel-meta">
            <div className="d-inline-flex gap-2">
              <button type="button" className={`sb-filter-btn${form.tab === 'persetujuan' ? ' is-active' : ''}`} onClick={() => apply({ tab: 'persetujuan' })}><i className="bi bi-check2-square" aria-hidden="true"></i><span>Persetujuan Pesanan</span></button>
              <button type="button" className={`sb-filter-btn${form.tab === 'sistem' ? ' is-active' : ''}`} onClick={() => apply({ tab: 'sistem' })}><i className="bi bi-activity" aria-hidden="true"></i><span>Catatan Sistem</span></button>
            </div>
          </div>
        </div>
        <div className="card-body sb-panel-body">
          <div className="row g-2 mb-3 align-items-end">
            <div className="col-md-3">
              <label className="form-label small">Tanggal</label>
              <input type="date" className="form-control form-control-sm" value={form.tanggal} onChange={(e) => apply({ tanggal: e.target.value })} />
            </div>
            {form.tab === 'persetujuan' && (
              <>
                <div className="col-md-3">
                  <label className="form-label small">Kasir penyetuju</label>
                  <select className="form-select form-select-sm" value={form.kasir} onChange={(e) => apply({ kasir: e.target.value })}>
                    <option value="">Semua kasir</option>
                    {kasirOptions.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small">Cari kode / nama pelanggan</label>
                  <input className="form-control form-control-sm" value={form.q} onChange={(e) => setForm((s) => ({ ...s, q: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter') apply({ q: e.currentTarget.value }); }} placeholder="Contoh: K1-..." />
                </div>
                <div className="col-md-2">
                  <button type="button" className="btn btn-outline-secondary btn-sm w-100" onClick={() => apply({ q: form.q })}>Terapkan</button>
                </div>
              </>
            )}
          </div>

          {form.tab === 'persetujuan' ? (
            <div className="table-responsive sb-table-wrap">
              <table className="table table-bordered table-hover align-middle sb-table mb-0">
                <thead><tr><th>Jam Setuju</th><th>Kode Pesanan</th><th>Pelanggan</th><th>Tipe</th><th className="text-end">Total</th><th>Kasir Penyetuju</th><th>Status</th></tr></thead>
                <tbody>
                  {approvals.length === 0 ? <tr><td colSpan="7" className="text-center text-secondary py-4">Belum ada persetujuan pada filter ini.</td></tr> : approvals.map((o) => (
                    <tr key={o.id} className="kasir-row" style={{ cursor: 'pointer' }} onClick={() => openDetail(o.id)}>
                      <td><strong>{fmtTime(o.approved_at)}</strong><div className="kasir-row-sub">{fmtDateTime(o.approved_at)}</div></td>
                      <td><strong className="text-brand">{o.kode}</strong></td>
                      <td>{o.nama_pelanggan}<div className="kasir-row-sub">{o.jumlah_orang || 1} orang</div></td>
                      <td>{labelTipePesanan(o)}</td>
                      <td className="text-end"><strong className="text-brand">{rp(o.tot_harga)}</strong></td>
                      <td><span className="fw-semibold">{o.approved_by_name || '-'}</span><div className="kasir-row-sub">menyetujui pesanan</div></td>
                      <td><span className="badge text-bg-success">{labelStatusPembayaran(o.status_pembayaran)}</span> <span className="badge text-bg-primary">{labelStatusPesanan(o.status_pesanan)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-responsive sb-table-wrap">
              <table className="table table-bordered table-hover align-middle sb-table mb-0">
                <thead><tr><th>Waktu</th><th>Pengguna</th><th>Peran</th><th>Aksi</th><th>Modul</th><th>Keterangan</th></tr></thead>
                <tbody>
                  {sistem.length === 0 ? <tr><td colSpan="6" className="text-center text-secondary py-4">Belum ada catatan sistem pada tanggal ini.</td></tr> : sistem.map((r) => (
                    <tr key={r.id}>
                      <td>{fmtDateTime(r.waktu)}</td>
                      <td>{r.user_name || '-'}</td>
                      <td>{r.role || '-'}</td>
                      <td>{labelAksi(r.aksi)}</td>
                      <td>{labelModul(r.modul)}</td>
                      <td>{r.keterangan || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {selectedOrder && <OrderModal order={selectedOrder} onClose={closeDetail} />}
    </StaffLayout>
  );
}
