import { Head, router } from '@inertiajs/react';
import { useEffect } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';
import { labelTipePesanan } from '../../labels';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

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
          {orders.map(o => (
            <div className="col-md-6 col-lg-4" key={o.id}>
              <div className="card card-soft h-100 border-start border-4 border-danger"><div className="card-body">
                <div className="d-flex justify-content-between mb-1"><strong className="text-brand fs-5">{o.kode}</strong><span className="text-secondary small">{new Date(o.dibuat_pada).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}</span></div>
                <div className="fw-semibold">{o.nama_pelanggan} · {labelTipePesanan(o)}</div>
                <div className="text-secondary small mb-2">{o.kuah?.nama || '-'} · Level {o.level}</div>
                <ul className="list-unstyled mb-2">
                  {(o.details||[]).map(d => (
                    <li key={d.id}>
                      <strong className="text-brand">×{d.qty}</strong> {d.nama_barang}
                      {d.catatan && <span className="small text-secondary"> — {d.catatan}</span>}
                    </li>
                  ))}
                </ul>
                {o.catatan && <div className="alert alert-warning py-1 px-2 small mb-2">Catatan: {o.catatan}</div>}
                {!readOnly ? <button className="btn btn-brand w-100" onClick={() => router.post(`/dapur/pesanan/${o.id}/selesai`, {}, { preserveScroll: true })}>Selesai</button> : <div className="text-secondary small">Mode baca saja.</div>}
              </div></div>
            </div>
          ))}
        </div>
      )}
    </StaffLayout>
  );
}
