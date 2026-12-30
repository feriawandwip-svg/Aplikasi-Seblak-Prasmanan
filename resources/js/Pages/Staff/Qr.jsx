import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';

const qrSrc = (data) => `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(data)}`;

export default function Qr({ meja, mejaList, mejaData = [], url, urlTakeaway }) {
  const { auth } = usePage().props;
  // Peran pemilik sudah disatukan ke admin: seluruh staf memiliki akses penuh.
  const readOnly = false;
  const [nomorBaru, setNomorBaru] = useState('');
  const [jumlah, setJumlah] = useState(1);
  const [edit, setEdit] = useState(null); // {id, nomor_meja}
  const [hapus, setHapus] = useState(null); // {id, nomor_meja}

  const tambah = (e) => {
    e.preventDefault();
    if (!nomorBaru) return;
    router.post('/qr/meja', { nomor_meja: nomorBaru }, { preserveScroll: true, onSuccess: () => setNomorBaru('') });
  };

  const generate = (e) => {
    e.preventDefault();
    router.post('/qr/meja/generate', { jumlah }, { preserveScroll: true });
  };

  const simpanEdit = (e) => {
    e.preventDefault();
    if (!edit) return;
    router.put(`/qr/meja/${edit.id}`, { nomor_meja: edit.nomor_meja }, {
      preserveScroll: true,
      onSuccess: () => setEdit(null),
    });
  };

  const konfirmasiHapus = () => {
    if (!hapus) return;
    router.delete(`/qr/meja/${hapus.id}`, { preserveScroll: true, onSuccess: () => setHapus(null) });
  };

  return (
    <StaffLayout title="QR / Meja">
      <Head title="QR / Meja" />
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3 no-print">
        <div>
          <h4 className="fw-bold text-brand mb-1"><i className="bi bi-qr-code me-1"></i>QR Pemesanan</h4>
          <p className="text-secondary small mb-0">
            Tempel QR Kasir / Take Away di area kasir dan QR Meja sesuai nomor mejanya. QR meja otomatis mengikuti nomor meja.
          </p>
        </div>
        <button type="button" className="btn btn-brand" onClick={() => window.print()}>
          <i className="bi bi-printer me-1"></i>Cetak Semua QR
        </button>
      </div>

      {!readOnly && (
        <div className="card card-soft mb-3 no-print">
          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
              <div>
                <h6 className="fw-bold mb-1">Kelola Meja & QR</h6>
                <div className="small text-secondary">Tambah, ubah nomor, atau hapus meja. Kode QR diperbarui otomatis dari nomor meja.</div>
              </div>
              <div className="d-flex flex-wrap gap-2 align-items-end">
                <form className="d-flex gap-2 align-items-end" onSubmit={tambah}>
                  <div>
                    <label className="form-label small fw-semibold mb-1">Nomor meja baru</label>
                    <input type="number" min="1" className="form-control form-control-sm" style={{ width: 120 }} value={nomorBaru} onChange={(e) => setNomorBaru(e.target.value)} placeholder="Mis. 11" />
                  </div>
                  <button type="submit" className="btn btn-sm btn-brand"><i className="bi bi-plus-lg me-1"></i>Tambah Meja</button>
                </form>
                <form className="d-flex gap-2 align-items-end" onSubmit={generate}>
                  <div>
                    <label className="form-label small fw-semibold mb-1">Buat jumlah meja</label>
                    <input type="number" min="1" max="200" className="form-control form-control-sm" style={{ width: 100 }} value={jumlah} onChange={(e) => setJumlah(e.target.value)} />
                  </div>
                  <button type="submit" className="btn btn-sm btn-outline-brand"><i className="bi bi-magic me-1"></i>Buat QR</button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="qr-grid">
        <div className="card card-soft print-area qr-card">
          <div className="card-body text-center p-4">
            <span className="qr-badge is-cashier"><i className="bi bi-bag-check"></i> QR Kasir / Take Away</span>
            <div className="qr-frame">
              <img src={qrSrc(urlTakeaway)} alt="QR Kasir Take Away" width="280" height="280" />
            </div>
            <h4 className="fw-bold mb-1">Bawa Pulang</h4>
            <p className="text-secondary small mb-1">Pindai untuk memesan tanpa meja.</p>
            <p className="qr-url mb-0">{urlTakeaway}</p>
          </div>
        </div>

        <div className="card card-soft print-area qr-card">
          <div className="card-body text-center p-4">
            <span className="qr-badge"><i className="bi bi-shop"></i> QR Meja {meja}</span>
            <div className="mb-2 no-print">
              <div className="d-flex flex-wrap justify-content-center gap-2">
                {mejaList.map((m) => (
                  <Link key={m} href={`/qr?meja=${m}`} className={`btn btn-sm ${m === meja ? 'btn-brand' : 'btn-outline-secondary'}`}>
                    Meja {m}
                  </Link>
                ))}
                {mejaList.length === 0 && <span className="small text-secondary">Belum ada meja aktif.</span>}
              </div>
            </div>
            <div className="qr-frame">
              <img src={qrSrc(url)} alt={`QR Meja ${meja}`} width="280" height="280" />
            </div>
            <h4 className="fw-bold mb-1">Meja {meja}</h4>
            <p className="text-secondary small mb-1">Pindai untuk memesan di meja ini.</p>
            <p className="qr-url mb-0">{url}</p>
          </div>
        </div>
      </div>

      <div className="card card-soft mt-3 no-print">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
            <h6 className="fw-bold mb-0">Daftar Meja ({mejaData.length})</h6>
            <span className="small text-secondary">QR tiap meja memakai URL <code>/menu?meja=nomor</code>.</span>
          </div>
          {mejaData.length === 0 ? (
            <div className="text-secondary small">Belum ada meja. Tambahkan meja agar QR meja bisa dicetak.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Meja</th>
                    <th>URL QR</th>
                    <th>Status</th>
                    <th className="text-end">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {mejaData.map((m) => {
                    const mejaUrl = `${window.location.origin}/menu?meja=${m.nomor_meja}`;
                    return (
                      <tr key={m.id}>
                        <td className="fw-semibold">Meja {m.nomor_meja}</td>
                        <td className="small text-secondary text-break">{mejaUrl}</td>
                        <td>
                          <span className={`badge ${m.aktif ? 'text-bg-success' : 'text-bg-secondary'}`}>{m.aktif ? 'Aktif' : 'Nonaktif'}</span>
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1">
                            <a className="btn btn-sm btn-outline-secondary" href={qrSrc(mejaUrl)} target="_blank" rel="noreferrer" title="Buka gambar QR">
                              <i className="bi bi-qr-code"></i>
                            </a>
                            {!readOnly && (
                              <>
                                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setEdit({ id: m.id, nomor_meja: m.nomor_meja })}>Ubah</button>
                                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setHapus(m)}>Hapus</button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {edit && (
        <div className="logout-modal-backdrop" role="dialog" aria-modal="true" aria-label="Ubah nomor meja">
          <div className="card card-soft logout-modal">
            <div className="card-body p-4">
              <h5 className="fw-bold mb-1">Ubah Nomor Meja</h5>
              <p className="text-secondary small mb-3">Mengubah nomor meja akan otomatis mengubah URL QR meja ini.</p>
              <form onSubmit={simpanEdit}>
                <label className="form-label fw-semibold">Nomor Meja</label>
                <input type="number" min="1" className="form-control mb-3" value={edit.nomor_meja} onChange={(e) => setEdit({ ...edit, nomor_meja: e.target.value })} required />
                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setEdit(null)}>Batal</button>
                  <button type="submit" className="btn btn-brand">Simpan</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {hapus && (
        <div className="logout-modal-backdrop" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus meja">
          <div className="card card-soft logout-modal">
            <div className="card-body p-4">
              <h5 className="fw-bold mb-1">Hapus Meja {hapus.nomor_meja}?</h5>
              <p className="text-secondary small mb-3">Data meja dan QR untuk Meja {hapus.nomor_meja} akan dihapus. QR Kasir/Take Away tidak terpengaruh.</p>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setHapus(null)}>Batal</button>
                <button type="button" className="btn btn-danger" onClick={konfirmasiHapus}>Ya, Hapus</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
