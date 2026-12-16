import { Head, router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';
import { jenisSeblakLabel, labelTipePesanan, levelLabel, rasaLabel } from '../../labels';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

/** Daftar racikan per orang; pesanan lama tetap memakai detail di pesanan. */
const racikanDari = (o) => {
  if (Array.isArray(o.racikan) && o.racikan.length) return o.racikan;
  return [{
    id: `lama-${o.id}`,
    nama_orang: o.nama_pelanggan,
    jenis_seblak: o.jenis_seblak,
    kuah: o.kuah,
    level: o.level,
    rasa: o.rasa,
    catatan: null,
    details: o.details || [],
  }];
};

const fmtJam = (v) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
};
const fmtTanggalJam = (v) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const hariIniIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const isoTanggal = (v) => {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const jumlahItem = (o) => racikanDari(o).reduce((s, r) => s + (r.details || []).reduce((n, d) => n + (Number(d.qty) || 0), 0), 0);
const ringkasItem = (o) => {
  const names = [];
  racikanDari(o).forEach((r) => (r.details || []).forEach((d) => { if (d.nama_barang && !names.includes(d.nama_barang)) names.push(d.nama_barang); }));
  const head = names.slice(0, 2).join(', ');
  const more = names.length - 2;
  return head ? `${head}${more > 0 ? ` +${more} lainnya` : ''}` : 'Tanpa topping';
};

function OrderRow({ o, readOnly, onSelesai, onDetail, riwayat }) {
  const daftar = racikanDari(o);
  const jumlahOrang = Number(o.jumlah_orang) || daftar.length;
  const qty = jumlahItem(o);
  const waktu = riwayat ? fmtTanggalJam(o.diperbarui_pada || o.dibuat_pada) : fmtJam(o.dibuat_pada);
  return (
    <tr className="kasir-row" onClick={() => onDetail(o)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onDetail(o); } }} tabIndex={0} role="button" aria-label={`Lihat detail ${o.kode}`}>
      <td className="kasir-row-code">
        <strong>{o.kode}</strong>
        <div className="kasir-row-sub d-md-none">{waktu}</div>
      </td>
      <td className="d-none d-md-table-cell">{waktu}</td>
      <td>
        <span className="kasir-row-main">{o.nama_pelanggan}</span>
        <div className="kasir-row-sub"><i className={`bi ${o.tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'} me-1`} aria-hidden="true"></i>{labelTipePesanan(o)} · {jumlahOrang} orang</div>
      </td>
      <td className="d-none d-lg-table-cell">
        <span className="kasir-row-main">{qty} item</span>
        <div className="kasir-row-sub">{ringkasItem(o)}</div>
      </td>
      <td>
        {riwayat
          ? <span className="badge text-bg-success">Selesai</span>
          : <span className="badge text-bg-warning text-dark">Perlu dimasak</span>}
      </td>
      <td className="text-end kasir-row-actions" onClick={(e) => e.stopPropagation()}>
        {!riwayat && !readOnly ? (
          <button type="button" className="btn btn-brand btn-sm" onClick={() => onSelesai(o.id)}>Selesai</button>
        ) : (
          <span className="btn btn-outline-secondary btn-sm kasir-row-detail-hint"><i className="bi bi-chevron-right" aria-hidden="true"></i></span>
        )}
      </td>
    </tr>
  );
}

function OrderDetailModal({ order, onClose, readOnly, onSelesai, riwayat }) {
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

  return (
    <div className="kasir-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="kasir-modal kasir-modal-wide" role="dialog" aria-modal="true" aria-labelledby="dapur-detail-title">
        <div className="kasir-modal-head">
          <div>
            <span className="kasir-modal-eyebrow"><i className="bi bi-fire" aria-hidden="true"></i> Rincian Masak</span>
            <h3 id="dapur-detail-title" className="mb-0">{o.kode}</h3>
            <div className="kasir-modal-sub">
              <span><i className="bi bi-person" aria-hidden="true"></i>{o.nama_pelanggan}</span>
              <span><i className={`bi ${o.tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'}`} aria-hidden="true"></i>{labelTipePesanan(o)}</span>
              <span><i className="bi bi-people" aria-hidden="true"></i>{jumlahOrang} orang</span>
              <span><i className="bi bi-clock" aria-hidden="true"></i>{riwayat ? fmtTanggalJam(o.diperbarui_pada || o.dibuat_pada) : fmtJam(o.dibuat_pada)}</span>
            </div>
          </div>
          <button type="button" className="kasir-modal-close" aria-label="Tutup detail" onClick={onClose}>
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <div className="kasir-modal-body">
          <div className="d-flex gap-2 flex-wrap mb-3">
            {riwayat
              ? <span className="badge text-bg-success">Selesai dimasak</span>
              : <span className="badge text-bg-warning text-dark">Perlu dimasak</span>}
            <span className="badge text-bg-light border text-dark">{jumlahItem(o)} item</span>
          </div>

          {daftar.map((r, index) => (
            <div className="dapur-person" key={r.id ?? index}>
              <div className="dapur-person-head">
                <strong>{index + 1}. {r.nama_orang || `Orang ${index + 1}`}</strong>
                <span>{jenisSeblakLabel(r.jenis_seblak)} · {r.kuah?.nama || '-'} · {rasaLabel(r.rasa)} · L{r.level} {levelLabel(r.level)}</span>
              </div>
              <ul className="list-unstyled mb-1">
                {(r.details || []).map((d) => (
                  <li key={d.id}>
                    <strong className="text-brand">x{d.qty}</strong> {d.nama_barang}
                    {d.catatan && <span className="small text-secondary"> — {d.catatan}</span>}
                  </li>
                ))}
                {(r.details || []).length === 0 && <li className="text-secondary small">Belum ada topping.</li>}
              </ul>
              {r.catatan && <div className="alert alert-warning py-1 px-2 small mb-1">Catatan {r.nama_orang}: {r.catatan}</div>}
            </div>
          ))}

          {o.catatan && <div className="alert alert-warning py-2 px-2 small mb-0">Catatan pesanan: {o.catatan}</div>}
        </div>

        <div className="kasir-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Tutup</button>
          {!riwayat && !readOnly && (
            <button type="button" className="btn btn-brand" onClick={() => { onSelesai(o.id); onClose(); }}>
              <i className="bi bi-check2-circle me-1" aria-hidden="true"></i>Tandai Selesai
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Dapur({ staf, orders = [], aktif = [], selesai = [] }) {
  const [tab, setTab] = useState('masuk');
  const [q, setQ] = useState('');
  const [tanggal, setTanggal] = useState('');
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    const t = setInterval(() => router.reload({ only: ['orders', 'aktif', 'selesai'], preserveScroll: true, preserveState: true }), 5000);
    return () => clearInterval(t);
  }, []);

  const readOnly = staf?.role === 'pemilik';
  const masuk = aktif.length ? aktif : orders;
  const riwayat = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (selesai || []).filter((o) => {
      if (tanggal && isoTanggal(o.diperbarui_pada || o.dibuat_pada) !== tanggal) return false;
      if (!needle) return true;
      const namaOrang = (o.racikan || []).map((r) => r.nama_orang).join(' ');
      const hay = `${o.kode} ${o.nama_pelanggan || ''} ${namaOrang} ${o.no_meja ?? ''}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [selesai, q, tanggal]);

  const onSelesai = (id) => router.post(`/dapur/pesanan/${id}/selesai`, {}, { preserveScroll: true, preserveState: true });

  return (
    <StaffLayout title="Tampilan Dapur">
      <Head title="Dapur" />
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div className="text-secondary">{staf?.nama} · {staf?.role} · muat ulang otomatis 5 detik</div>
        <div className="kasir-filter-scroll" role="group" aria-label="Navigasi pesanan dapur">
          <button type="button" className={`kasir-chip${tab === 'masuk' ? ' is-active' : ''}`} onClick={() => setTab('masuk')} aria-pressed={tab === 'masuk'}>
            <i className="bi bi-inbox" aria-hidden="true"></i>Pesanan Masuk
            <span className="kasir-chip-count">{masuk.length}</span>
          </button>
          <button type="button" className={`kasir-chip${tab === 'selesai' ? ' is-active' : ''}`} onClick={() => setTab('selesai')} aria-pressed={tab === 'selesai'}>
            <i className="bi bi-check2-circle" aria-hidden="true"></i>Pesanan Selesai
            <span className="kasir-chip-count">{(selesai || []).length}</span>
          </button>
        </div>
      </div>

      {tab === 'masuk' ? (
        <>
          <h4 className="fw-bold text-primary mb-3">Antre Masak ({masuk.length})</h4>
          {masuk.length === 0 ? (
            <div className="card card-soft"><div className="card-body text-secondary">Tidak ada pesanan masuk.</div></div>
          ) : (
            <div className="card kasir-table-card">
              <div className="table-responsive">
                <table className="table kasir-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th className="d-none d-md-table-cell">Waktu Masuk</th>
                      <th>Pelanggan / Tipe</th>
                      <th className="d-none d-lg-table-cell">Item</th>
                      <th>Status</th>
                      <th className="text-end">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {masuk.map((o) => <OrderRow key={o.id} o={o} readOnly={readOnly} onSelesai={onSelesai} onDetail={setDetail} />)}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
            <div>
              <h4 className="fw-bold text-success mb-1">Riwayat Pesanan Selesai</h4>
              <div className="small text-secondary">Menampilkan {riwayat.length} dari {(selesai || []).length} pesanan selesai terbaru.</div>
            </div>
            <div className="d-flex flex-wrap gap-2 align-items-end">
              <div>
                <label className="form-label small fw-semibold mb-1">Cari kode / nama</label>
                <input className="form-control form-control-sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Contoh: SBL-... atau Budi" style={{ minWidth: 220 }} />
              </div>
              <div>
                <label className="form-label small fw-semibold mb-1">Tanggal</label>
                <div className="d-flex gap-1">
                  <input type="date" className="form-control form-control-sm" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setTanggal(hariIniIso())}>Hari ini</button>
                  {tanggal && <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setTanggal('')}>Reset</button>}
                </div>
              </div>
            </div>
          </div>

          {riwayat.length === 0 ? (
            <div className="card card-soft"><div className="card-body text-secondary">Belum ada riwayat pesanan selesai yang cocok.</div></div>
          ) : (
            <div className="card kasir-table-card">
              <div className="table-responsive">
                <table className="table kasir-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th className="d-none d-md-table-cell">Waktu Selesai</th>
                      <th>Pelanggan / Tipe</th>
                      <th className="d-none d-lg-table-cell">Item</th>
                      <th>Status</th>
                      <th className="text-end">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {riwayat.map((o) => <OrderRow key={o.id} o={o} readOnly={readOnly} onSelesai={onSelesai} onDetail={setDetail} riwayat />)}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {detail && <OrderDetailModal order={detail} readOnly={readOnly} onSelesai={onSelesai} onClose={() => setDetail(null)} riwayat={tab === 'selesai' || detail.status_pesanan === 'disajikan'} />}
    </StaffLayout>
  );
}
