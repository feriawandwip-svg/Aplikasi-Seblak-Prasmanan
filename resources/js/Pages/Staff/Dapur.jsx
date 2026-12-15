import { Head, router } from '@inertiajs/react';
import { useEffect } from 'react';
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

export default function Dapur({ staf, orders }) {
  useEffect(() => { const t = setInterval(() => router.reload({ only: ['orders'] }), 5000); return () => clearInterval(t); }, []);
  const readOnly = staf?.role === 'pemilik';
  return (
    <StaffLayout title="Tampilan Dapur">
      <Head title="Dapur" />
      <div className="text-secondary mb-3">{staf?.nama} · {staf?.role} · muat ulang otomatis 5 detik</div>
      <h4 className="fw-bold text-primary">Antre Masak ({orders.length})</h4>
      {orders.length === 0 ? <div className="card card-soft"><div className="card-body text-secondary">Tidak ada pesanan.</div></div> : (
        <div className="row g-3">
          {orders.map((o) => {
            const daftar = racikanDari(o);
            const jumlahOrang = Number(o.jumlah_orang) || daftar.length;
            return (
              <div className="col-md-6 col-lg-4" key={o.id}>
                <div className="card card-soft h-100 border-start border-4 border-danger"><div className="card-body">
                  <div className="d-flex justify-content-between mb-1">
                    <strong className="text-brand fs-5">{o.kode}</strong>
                    <span className="text-secondary small">{new Date(o.dibuat_pada).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}</span>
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

                  {o.catatan && <div className="alert alert-warning py-1 px-2 small mb-2">Catatan: {o.catatan}</div>}
                  {!readOnly ? <button className="btn btn-brand w-100" onClick={() => router.post(`/dapur/pesanan/${o.id}/selesai`, {}, { preserveScroll: true })}>Selesai</button> : <div className="text-secondary small">Mode baca saja.</div>}
                </div></div>
              </div>
            );
          })}
        </div>
      )}
    </StaffLayout>
  );
}
