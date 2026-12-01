import { Head, Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { labelStatusPembayaran, labelStatusPesanan } from '../../labels';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

export default function Success({ pesanan }) {
  const canEdit = pesanan.status_pembayaran === 'pending' && pesanan.status_pesanan === 'baru';
  return (
    <AppLayout>
      <Head title="Pesanan Berhasil" />
      <div className="row justify-content-center"><div className="col-lg-7">
        <div className="card card-soft text-center mb-3"><div className="card-body p-4 p-md-5">
          <div className="display-6 text-success mb-2"><i className="bi bi-check-circle-fill"></i></div>
          <h2 className="fw-bold">Pesanan Berhasil Dibuat</h2>
          <p className="text-secondary">Tunjukkan kode ini ke kasir untuk pembayaran tunai.</p>
          <div className="bg-light rounded-4 p-3 my-3">
            <div className="small text-secondary">Kode Pesanan</div>
            <div className="fs-3 fw-bold text-brand">{pesanan.kode}</div>
            <div className="fs-4 fw-bold mt-1">{rp(pesanan.tot_harga)}</div>
          </div>
          <span className="badge rounded-pill text-bg-warning px-3 py-2 mb-3">{labelStatusPembayaran(pesanan.status_pembayaran)} / {labelStatusPesanan(pesanan.status_pesanan)}</span>
          <div className="d-grid gap-2 d-sm-flex justify-content-sm-center">
            {canEdit && <Link href={`/menu?edit=${encodeURIComponent(pesanan.kode)}`} className="btn btn-outline-danger"><i className="bi bi-pencil-square me-1"></i>Ubah Pesanan</Link>}
            <Link href="/" className="btn btn-brand">Pesan Lagi</Link>
          </div>
        </div></div>
        <div className="card card-soft"><div className="card-body">
          <h5 className="fw-semibold mb-3">Rincian</h5>
          <ul className="list-group list-group-flush">
            {(pesanan.details || []).map(d => (
              <li key={d.id} className="list-group-item d-flex justify-content-between px-0">
                <span>
                  {d.nama_barang} <small className="text-secondary">× {d.qty}</small>
                  {d.catatan && <div className="small text-brand"><i className="bi bi-chat-left-text me-1"></i>{d.catatan}</div>}
                </span>
                <strong>{rp(d.subtotal)}</strong>
              </li>
            ))}
          </ul>
          <hr />
          <div className="d-flex justify-content-between"><span>Subtotal</span><span>{rp(pesanan.harga_subtotal)}</span></div>
          <div className="d-flex justify-content-between"><span>Kuah</span><span>{Number(pesanan.harga_kuah) > 0 ? rp(pesanan.harga_kuah) : 'Gratis'}</span></div>
          {Number(pesanan.surcharge_level) > 0 && <div className="d-flex justify-content-between"><span>Biaya Tambahan Level {pesanan.level}</span><span>{rp(pesanan.surcharge_level)}</span></div>}
          <div className="d-flex justify-content-between fs-5 mt-2"><span>Total</span><strong className="text-brand">{rp(pesanan.tot_harga)}</strong></div>
        </div></div>
      </div></div>
    </AppLayout>
  );
}
