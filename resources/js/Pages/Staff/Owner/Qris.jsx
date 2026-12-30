import { Head, router, useForm } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import StaffLayout from '../../../Layouts/StaffLayout';

const fmtDateTime = (value) => {
  if (!value) return '-';
  const d = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

function QrisFormModal({ item, onClose }) {
  const editMode = Boolean(item?.id);
  const [preview, setPreview] = useState(item?.foto || null);
  const objectUrlRef = useRef(null);

  const form = useForm({
    merchant_label: item?.merchant_label || '',
    catatan: item?.catatan || '',
    aktif: Boolean(item?.aktif),
    foto: null,
  });

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  const pilihFoto = (file) => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (!file) {
      setPreview(item?.foto || null);
      form.setData('foto', null);
      return;
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setPreview(url);
    form.setData('foto', file);
  };

  const submit = (event) => {
    event.preventDefault();
    form.transform((data) => ({
      merchant_label: data.merchant_label,
      catatan: data.catatan || '',
      aktif: data.aktif ? 1 : 0,
      ...(data.foto ? { foto: data.foto } : {}),
      ...(editMode ? { _method: 'put' } : {}),
    }));
    const options = {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        form.reset();
        onClose();
      },
    };
    if (editMode) {
      form.post(`/owner/qris/${item.id}`, options);
    } else {
      form.post('/owner/qris', options);
    }
  };

  return (
    <div
      className="stok-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !form.processing) onClose(); }}
    >
      <div className="stok-modal" role="dialog" aria-modal="true" aria-labelledby="qris-modal-title">
        <div className="stok-modal-head">
          <div>
            <span className="stok-modal-eyebrow">
              <i className={`bi ${editMode ? 'bi-pencil-square' : 'bi-plus-circle'}`} aria-hidden="true"></i>
              {editMode ? 'Ubah QRIS' : 'QRIS Baru'}
            </span>
            <h3 id="qris-modal-title" className="mb-0">{editMode ? 'Ubah Data QRIS' : 'Tambah QRIS Kasir'}</h3>
          </div>
          <button type="button" className="stok-modal-close" aria-label="Tutup formulir QRIS" onClick={onClose} disabled={form.processing}>
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <form id="form-qris" className="stok-modal-body" onSubmit={submit} encType="multipart/form-data">
          <div className="stok-modal-grid">
            <div className="stok-modal-field is-full">
              <label className="stok-modal-label" htmlFor="qris-merchant">Nama Merchant QRIS</label>
              <input
                id="qris-merchant"
                className={`form-control${form.errors.merchant_label ? ' is-invalid' : ''}`}
                value={form.data.merchant_label}
                onChange={(event) => form.setData('merchant_label', event.target.value)}
                maxLength={100}
                placeholder="Mis. Seblak Prasmanan"
                required
                autoFocus
              />
              {form.errors.merchant_label && <div className="stok-modal-error">{form.errors.merchant_label}</div>}
            </div>

            <div className="stok-modal-field is-full">
              <label className="stok-modal-label" htmlFor="qris-catatan">Catatan <span className="stok-modal-optional">(opsional)</span></label>
              <textarea
                id="qris-catatan"
                className={`form-control${form.errors.catatan ? ' is-invalid' : ''}`}
                rows={3}
                maxLength={500}
                value={form.data.catatan}
                onChange={(event) => form.setData('catatan', event.target.value)}
                placeholder="Mis. Gunakan QRIS atas nama usaha, berlaku untuk semua kasir."
              />
              {form.errors.catatan && <div className="stok-modal-error">{form.errors.catatan}</div>}
            </div>

            <div className="stok-modal-field is-full">
              <label className="stok-modal-label" htmlFor="qris-foto">
                Gambar QRIS {editMode ? <span className="stok-modal-optional">(biarkan kosong bila tidak diganti)</span> : null}
              </label>
              <div className="stok-upload">
                <div className={`stok-upload-preview${preview ? ' has-file' : ''}`}>
                  {preview ? (
                    <img src={preview} alt="Pratinjau gambar QRIS" />
                  ) : (
                    <div className="stok-upload-empty">
                      <i className="bi bi-qr-code" aria-hidden="true"></i>
                      <span>Belum ada gambar QRIS</span>
                    </div>
                  )}
                </div>
                <div className="stok-upload-body">
                  <input
                    id="qris-foto"
                    type="file"
                    className={`form-control${form.errors.foto ? ' is-invalid' : ''}`}
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => pilihFoto(event.target.files?.[0] || null)}
                  />
                  <div className="stok-modal-hint">Format JPG, PNG, atau WEBP · maksimal 2 MB.</div>
                  {form.errors.foto && <div className="stok-modal-error">{form.errors.foto}</div>}
                  {(item?.foto || form.data.foto) && (
                    <button
                      type="button"
                      className="stok-upload-clear"
                      onClick={() => {
                        pilihFoto(null);
                        const input = document.getElementById('qris-foto');
                        if (input) input.value = '';
                      }}
                    >
                      <i className="bi bi-x-circle" aria-hidden="true"></i> Hapus pilihan gambar
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="stok-modal-field is-full">
              <label className="d-flex align-items-center gap-2 mb-0" htmlFor="qris-aktif">
                <input
                  id="qris-aktif"
                  type="checkbox"
                  className="form-check-input mt-0"
                  checked={form.data.aktif}
                  onChange={(event) => form.setData('aktif', event.target.checked)}
                />
                <span>
                  <strong>Aktifkan QRIS ini</strong>
                  <span className="d-block small text-secondary">Hanya satu QRIS yang dapat aktif dan tampil di halaman pelanggan.</span>
                </span>
              </label>
              {form.errors.aktif && <div className="stok-modal-error">{form.errors.aktif}</div>}
            </div>
          </div>
        </form>

        <div className="stok-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={form.processing}>Batal</button>
          <button type="submit" form="form-qris" className="btn btn-brand" disabled={form.processing}>
            {form.processing ? 'Menyimpan…' : 'Simpan QRIS'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Qris({ qris = [] }) {
  const [modal, setModal] = useState(null);
  const [hapus, setHapus] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const aktif = useMemo(() => qris.find((item) => item.aktif) || null, [qris]);

  const toggle = (item) => {
    setBusyId(item.id);
    router.post(`/owner/qris/${item.id}/toggle`, {}, {
      preserveScroll: true,
      preserveState: true,
      onFinish: () => setBusyId(null),
    });
  };

  const konfirmasiHapus = () => {
    if (!hapus) return;
    setBusyId(hapus.id);
    router.delete(`/owner/qris/${hapus.id}`, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => setHapus(null),
      onFinish: () => setBusyId(null),
    });
  };

  return (
    <StaffLayout title="QRIS Kasir">
      <Head title="QRIS Kasir" />
      <div className="qris-manage-page">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div>
            <p className="text-secondary mb-1">
              Kelola gambar QRIS statis yang ditampilkan kepada pelanggan saat memilih pembayaran QRIS.
              Pembayaran tetap diverifikasi oleh kasir sebelum status transaksi menjadi lunas.
            </p>
            <div className="small text-secondary">
              <i className="bi bi-shield-check me-1" aria-hidden="true"></i>
              Hanya admin yang dapat menambah, mengubah, mengaktifkan, atau menghapus QRIS.
            </div>
          </div>
          <button type="button" className="btn btn-brand" onClick={() => setModal({})}>
            <i className="bi bi-plus-lg me-1" aria-hidden="true"></i>Tambah QRIS
          </button>
        </div>

        {aktif ? (
          <div className="alert alert-success py-2 d-flex align-items-center gap-2">
            <i className="bi bi-check-circle-fill" aria-hidden="true"></i>
            <span>QRIS aktif saat ini: <strong>{aktif.merchant_label}</strong>. Gambar ini tampil di halaman konfirmasi pesanan pelanggan.</span>
          </div>
        ) : (
          <div className="alert alert-warning py-2 d-flex align-items-center gap-2">
            <i className="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
            <span>Belum ada QRIS aktif. Pelanggan sementara hanya dapat memilih <strong>Bayar di Kasir</strong>.</span>
          </div>
        )}

        <div className="card card-soft">
          <div className="card-body">
            {qris.length === 0 ? (
              <div className="text-center py-5 text-secondary">
                <div className="display-6 mb-2"><i className="bi bi-qr-code" aria-hidden="true"></i></div>
                <strong>Belum ada data QRIS.</strong>
                <p className="small mb-3">Tambahkan gambar QRIS dan nama merchant untuk mengaktifkan pembayaran QRIS.</p>
                <button type="button" className="btn btn-brand btn-sm" onClick={() => setModal({})}>
                  <i className="bi bi-plus-lg me-1" aria-hidden="true"></i>Tambah QRIS Pertama
                </button>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Gambar</th>
                      <th>Nama Merchant</th>
                      <th>Catatan</th>
                      <th>Status</th>
                      <th>Diperbarui</th>
                      <th className="text-end">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {qris.map((item) => (
                      <tr key={item.id}>
                        <td style={{ width: 120 }}>
                          <a href={item.foto} target="_blank" rel="noreferrer" title="Buka gambar QRIS">
                            <img src={item.foto} alt={`QRIS ${item.merchant_label}`} className="qris-manage-thumb" />
                          </a>
                        </td>
                        <td>
                          <strong>{item.merchant_label}</strong>
                          {item.aktif && <div className="small text-success">Sedang tampil ke pelanggan</div>}
                        </td>
                        <td className="small text-secondary" style={{ maxWidth: 280 }}>{item.catatan || '-'}</td>
                        <td>
                          <span className={`badge ${item.aktif ? 'text-bg-success' : 'text-bg-secondary'}`}>
                            {item.aktif ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="small text-secondary">{fmtDateTime(item.diperbarui_pada || item.dibuat_pada)}</td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1 flex-wrap justify-content-end">
                            <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setModal(item)}>
                              <i className="bi bi-pencil-square me-1" aria-hidden="true"></i>Ubah
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${item.aktif ? 'btn-outline-secondary' : 'btn-outline-success'}`}
                              disabled={busyId === item.id}
                              onClick={() => toggle(item)}
                            >
                              <i className={`bi ${item.aktif ? 'bi-pause-circle' : 'bi-play-circle'} me-1`} aria-hidden="true"></i>
                              {item.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setHapus(item)}>
                              <i className="bi bi-trash me-1" aria-hidden="true"></i>Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {modal && (
        <QrisFormModal
          key={modal.id || 'baru'}
          item={modal}
          onClose={() => setModal(null)}
        />
      )}

      {hapus && (
        <div className="logout-modal-backdrop" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus QRIS">
          <div className="card card-soft logout-modal">
            <div className="card-body p-4">
              <h5 className="fw-bold mb-1">Hapus QRIS {hapus.merchant_label}?</h5>
              <p className="text-secondary small mb-3">
                Gambar QRIS ini akan dihapus. Transaksi lama yang sudah memakai QRIS tetap menyimpan metode pembayarannya.
              </p>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setHapus(null)} disabled={busyId === hapus.id}>Batal</button>
                <button type="button" className="btn btn-danger" onClick={konfirmasiHapus} disabled={busyId === hapus.id}>
                  {busyId === hapus.id ? 'Menghapus…' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
