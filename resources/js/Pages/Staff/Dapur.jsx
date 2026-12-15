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

function OrderCard({ o, readOnly, onSelesai, riwayat }) {
  const daftar = racikanDari(o);
  const jumlahOrang = Number(o.jumlah_orang) || daftar.length;
  return (
    <div className="col-md-6 col-lg-4">
      <div className={`card card-soft h-100 border-start border-4 ${riwayat ? 'border-success' : 'border-danger'}`}>
        <div className="card-body">
          <div className="d-flex justify-content-between mb-1 gap-2">
            <strong className="text-brand fs-5">{o.kode}</strong>
            <span className="text-secondary small">{riwayat ? fmtTanggalJam(o.diperbarui_pada || o.dibuat_pada) : fmtJam(o.dibuat_pada)}</span>
          </div>
          <div className="fw-semibold">{o.nama_pelanggan} · {labelTipePesanan(o)}</div>
          <div className="text-secondary small mb-2">{jumlahOrang} orang · total {rp(o.tot_harga)}</div>

          {daftar.map((r, index) => (
            <div className="dapur-person" key={r.id ?? index}>
              <div className="dapur-person-head">
                <strong>{index + 1}. {r.nama_orang || `Orang ${index + 1}`}</strong>
                <span>{jenisSeblakLabel(r.jenis_seblak)} · {r.kuah?.nama || '-'} · {rasaLabel(r.rasa)} · L{r.level} {levelLabel(r.level)}</span>
              </div>
              <ul className="list-unstyled mb-1">
                {(r.details || []).map((d) => (
                  <li key={d.id}>
                    <strong className="text-brand">×{d.qty}</strong> {d.nama_barang}
                    {d.catatan && <span className="small text-secondary"> — {d.catatan}</span>}
                  </li>
                ))}
              </ul>
              {r.catatan && <div className="alert alert-warning py-1 px-2 small mb-1">Catatan {r.nama_orang}: {r.catatan}</div>}
            </div>
          ))}

          {o.catatan && <div className="alert alert-warning py-1 px-2 small mb-2">Catatan pesanan: {o.catatan}</div>}

          {!riwayat && (
            !readOnly
              ? <button className="btn btn-brand w-100" onClick={() => onSelesai(o.id)}>Selesai</button>
              : <div className="text-secondary small">Mode baca saja.</div>
          )}
          {riwayat && <div className="small text-success fw-semibold"><i className="bi bi-check2-circle me-1"></i>Selesai dimasak</div>}
        </div>
      </div>
    </div>
  );
}

export default function Dapur({ staf, orders = [], aktif = [], selesai = [] }) {
  const [tab, setTab] = useState('masuk');
  const [q, setQ] = useState('');
  const [tanggal, setTanggal] = useState('');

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
            <div className="row g-3">
              {masuk.map((o) => <OrderCard key={o.id} o={o} readOnly={readOnly} onSelesai={onSelesai} />)}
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
            <div className="row g-3">
              {riwayat.map((o) => <OrderCard key={o.id} o={o} readOnly={readOnly} riwayat />)}
            </div>
          )}
        </>
      )}
    </StaffLayout>
  );
}
