import { Head, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

export default function Index({ mejaList, prefill }) {
  const { data, setData, post, processing, errors } = useForm({
    nama: prefill?.nama || '',
    tipe: prefill?.tipe || 'dine-in',
    meja: prefill?.meja || '',
  });

  const submit = (e) => { e.preventDefault(); post('/mulai'); };

  return (
    <AppLayout>
      <Head title="Mulai Pesan" />
      <div className="row justify-content-center">
        <div className="col-lg-6 col-md-8">
          <div className="text-center mb-4">
            <span className="badge hero-badge rounded-pill px-3 py-2 mb-2"><i className="bi bi-fire me-1"></i>Pesan cepat, rasa mantap</span>
            <h1 className="fw-bold mb-1">Selamat Datang <i className="bi bi-fire text-accent fs-4 align-middle"></i></h1>
            <p className="text-secondary mb-0">Pilih bahan seblak favoritmu, bayar tunai di kasir.</p>
          </div>
          <div className="card card-soft">
            <div className="card-body p-4 p-md-5">
              {(errors.nama || errors.meja) && <div className="alert alert-danger">{errors.nama || errors.meja}</div>}
              <form onSubmit={submit}>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Nama Anda</label>
                  <input className="form-control form-control-lg" value={data.nama} onChange={e => setData('nama', e.target.value)} placeholder="Contoh: Budi" maxLength={80} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Tipe Pesanan</label>
                  <div className="row g-2">
                    <div className="col-6">
                      <input type="radio" className="btn-check" name="tipe" id="dinein" checked={data.tipe === 'dine-in'} onChange={() => setData('tipe', 'dine-in')} />
                      <label className="btn type-choice w-100 py-3" htmlFor="dinein"><i className="bi bi-shop d-block fs-4 mb-1"></i>Makan di Tempat</label>
                    </div>
                    <div className="col-6">
                      <input type="radio" className="btn-check" name="tipe" id="takeaway" checked={data.tipe === 'takeaway'} onChange={() => setData('tipe', 'takeaway')} />
                      <label className="btn type-choice w-100 py-3" htmlFor="takeaway"><i className="bi bi-bag-check d-block fs-4 mb-1"></i>Bawa Pulang</label>
                    </div>
                  </div>
                </div>
                {data.tipe === 'dine-in' && (
                  <div className="mb-4">
                    <label className="form-label fw-semibold">Nomor Meja</label>
                    <select className="form-select form-select-lg" value={data.meja} onChange={e => setData('meja', e.target.value)} required>
                      <option value="">Pilih nomor meja…</option>
                      {mejaList.map(m => <option key={m} value={m}>Meja {m}</option>)}
                    </select>
                  </div>
                )}
                <button className="btn btn-brand btn-lg w-100" disabled={processing}>Lanjut Pilih Menu <i className="bi bi-arrow-right ms-1"></i></button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
