import { Head, Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import {
  jenisSeblakLabel,
  labelStatusPembayaran,
  labelStatusPesanan,
  labelTipePesanan,
  levelLabel,
  rasaLabel,
} from '../../labels';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

export default function Success({ pesanan }) {
  const canEdit = pesanan.status_pembayaran === 'pending' && pesanan.status_pesanan === 'baru';

  const racikan = Array.isArray(pesanan.racikan) && pesanan.racikan.length
    ? pesanan.racikan
    : [{
      id: 'lama',
      nama_orang: pesanan.nama_pelanggan,
      jenis_seblak: pesanan.jenis_seblak,
      kuah: pesanan.kuah,
      level: pesanan.level,
      rasa: pesanan.rasa,
      harga_subtotal: pesanan.harga_subtotal,
      harga_kuah: pesanan.harga_kuah,
      surcharge_level: pesanan.surcharge_level,
      tot_harga: pesanan.tot_harga,
      catatan: null,
      details: pesanan.details || [],
    }];

  const jumlahOrang = Number(pesanan.jumlah_orang) || racikan.length;

  return (
    <AppLayout>
      <Head title="Pesanan Berhasil" />
      <div className="row justify-content-center"><div className="col-lg-8">
        <div className="card card-soft text-center mb-3"><div className="card-body p-4 p-md-5">
          <div className="display-6 text-success mb-2"><i className="bi bi-check-circle-fill"></i></div>
          <h2 className="fw-bold">Pesanan Berhasil Dibuat</h2>
          <p className="text-secondary">Tunjukkan kode ini ke kasir untuk pembayaran tunai.</p>
          <div className="bg-light rounded-4 p-3 my-3">
            <div className="small text-secondary">Kode Pesanan</div>
            <div className="fs-3 fw-bold text-brand">{pesanan.kode}</div>
            <div className="fs-4 fw-bold mt-1">{rp(pesanan.tot_harga)}</div>
            <div className="small text-secondary mt-1">
              {labelTipePesanan(pesanan)} · {jumlahOrang} orang
            </div>
          </div>
          <span className="badge rounded-pill text-bg-warning px-3 py-2 mb-3">{labelStatusPembayaran(pesanan.status_pembayaran)} / {labelStatusPesanan(pesanan.status_pesanan)}</span>
          <div className="d-grid gap-2 d-sm-flex justify-content-sm-center">
            {canEdit && <Link href={`/menu?edit=${encodeURIComponent(pesanan.kode)}`} className="btn btn-outline-danger"><i className="bi bi-pencil-square me-1"></i>Ubah Pesanan</Link>}
            <Link href="/" className="btn btn-brand">Pesan Lagi</Link>
          </div>
        </div></div>

        <div className="card card-soft"><div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-semibold mb-0">Rincian per Orang</h5>
            <span className="badge text-bg-light border">{jumlahOrang} orang · {labelTipePesanan(pesanan)}</span>
          </div>

          {racikan.map((r, index) => (
            <div className="receipt-person" key={r.id ?? index}>
              <div className="receipt-person-head">
                <strong>{index + 1}. {r.nama_orang || `Orang ${index + 1}`}</strong>
                <span className="text-brand fw-bold">{rp(r.tot_harga)}</span>
              </div>
              <div className="receipt-person-recipe">
                <span>{jenisSeblakLabel(r.jenis_seblak)}</span>
                <span>Kuah {r.kuah?.nama || '-'}</span>
                <span>{rasaLabel(r.rasa)}</span>
                <span>L{r.level} · {levelLabel(r.level)}</span>
              </div>
              <ul className="list-group list-group-flush">
                {(r.details || []).map((d) => (
                  <li key={d.id} className="list-group-item d-flex justify-content-between px-0">
                    <span>
                      {d.nama_barang} <small className="text-secondary">× {d.qty}</small>
                      {d.catatan && <div className="small text-brand"><i className="bi bi-chat-left-text me-1"></i>{d.catatan}</div>}
                    </span>
                    <strong>{rp(d.subtotal)}</strong>
                  </li>
                ))}
              </ul>
              <div className="receipt-person-sum">
                <span>Subtotal {rp(r.harga_subtotal)}</span>
                <span>Kuah {Number(r.harga_kuah) > 0 ? rp(r.harga_kuah) : 'Gratis'}</span>
                {Number(r.surcharge_level) > 0 && <span>Level {rp(r.surcharge_level)}</span>}
              </div>
              {r.catatan && <div className="small text-secondary mt-1"><i className="bi bi-chat-left-text me-1"></i>{r.catatan}</div>}
            </div>
          ))}

          <hr />
          <div className="d-flex justify-content-between"><span>Subtotal semua item</span><span>{rp(pesanan.harga_subtotal)}</span></div>
          <div className="d-flex justify-content-between"><span>Total kuah</span><span>{Number(pesanan.harga_kuah) > 0 ? rp(pesanan.harga_kuah) : 'Gratis'}</span></div>
          {Number(pesanan.surcharge_level) > 0 && <div className="d-flex justify-content-between"><span>Biaya tambahan level</span><span>{rp(pesanan.surcharge_level)}</span></div>}
          <div className="d-flex justify-content-between fs-5 mt-2"><span>Total keseluruhan</span><strong className="text-brand">{rp(pesanan.tot_harga)}</strong></div>
          {pesanan.catatan && <div className="alert alert-warning py-2 small mt-3 mb-0"><strong>Catatan:</strong> {pesanan.catatan}</div>}
        </div></div>
      </div></div>
    </AppLayout>
  );
}
