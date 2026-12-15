import { router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';

export const MAKS_ORANG = 10;

/**
 * Form data pelanggan: tipe pesanan, meja, jumlah orang, dan nama per orang.
 * Dipakai di halaman awal (`/`) dan sebagai modal di `/menu` supaya pelanggan
 * yang masuk lewat scan QR bisa langsung mengisi data tanpa meninggalkan menu.
 */
export default function CustomerProfileForm({
  mejaList = [],
  initial,
  scan,
  submitLabel = 'Lanjut Pilih Menu',
  onCancel,
  onSaved,
}) {
  const errors = usePage().props.errors || {};
  const awal = useMemo(() => {
    const daftar = initial?.orang?.length ? initial.orang : [initial?.nama || ''];
    return daftar.map((nama) => nama || '');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [orang, setOrang] = useState(awal);
  const [tipe, setTipe] = useState(initial?.tipe || 'dine-in');
  const [meja, setMeja] = useState(initial?.meja ?? '');
  const [ubahMode, setUbahMode] = useState(!scan?.qr);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);

  const dariScan = Boolean(scan?.qr);

  const ubahJumlah = (delta) => {
    setError('');
    setOrang((prev) => {
      const jumlah = Math.min(MAKS_ORANG, Math.max(1, prev.length + delta));
      if (jumlah === prev.length) return prev;
      if (jumlah < prev.length) return prev.slice(0, jumlah);
      return [...prev, ...Array.from({ length: jumlah - prev.length }, () => '')];
    });
  };

  const ubahNama = (index, value) => {
    setError('');
    setOrang((prev) => prev.map((nama, i) => (i === index ? value : nama)));
  };

  const submit = (e) => {
    e.preventDefault();
    const namaBersih = orang.map((nama) => nama.trim());

    if (namaBersih.some((nama) => nama === '')) {
      setError('Semua nama orang wajib diisi sebelum memilih menu.');
      return;
    }
    if (tipe === 'dine-in' && !meja) {
      setError('Pilih nomor meja terlebih dahulu.');
      return;
    }

    setError('');
    setProcessing(true);
    router.post('/mulai', {
      tipe,
      meja: tipe === 'dine-in' ? meja : null,
      orang: namaBersih,
    }, {
      onFinish: () => setProcessing(false),
      onSuccess: () => {
        if (typeof onSaved === 'function') onSaved(namaBersih);
      },
      onError: (errs) => setError(Object.values(errs)[0] || 'Periksa kembali data pelanggan.'),
    });
  };

  const tampilError = error || Object.values(errors)[0] || '';

  return (
    <form onSubmit={submit} className="customer-profile-form">
      <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-1">Data Pelanggan</h4>
          <p className="text-secondary small mb-0">Isi nama tiap orang agar racikan seblak tidak tertukar.</p>
        </div>
        {onCancel && (
          <button type="button" className="btn btn-sm btn-light border" onClick={onCancel} aria-label="Tutup form data pelanggan">
            <i className="bi bi-x-lg"></i>
          </button>
        )}
      </div>

      {tampilError && <div className="alert alert-danger py-2 small">{tampilError}</div>}

      {dariScan && (
        <div className="scan-info mb-3">
          <span className="scan-info-chip">
            <i className={`bi ${tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'}`}></i>
            {tipe === 'takeaway' ? 'Bawa Pulang' : `Meja ${meja || '-'}`}
            <span className="scan-info-source">hasil scan QR</span>
          </span>
          {!ubahMode && (
            <button type="button" className="btn btn-sm btn-outline-brand" onClick={() => setUbahMode(true)}>
              <i className="bi bi-pencil-square me-1"></i>Ubah
            </button>
          )}
        </div>
      )}

      {ubahMode && (
        <div className="mb-3">
          <label className="form-label fw-semibold">Tipe Pesanan</label>
          <div className="row g-2">
            <div className="col-6">
              <input type="radio" className="btn-check" name="tipe" id="dinein" checked={tipe === 'dine-in'} onChange={() => { setTipe('dine-in'); setError(''); }} />
              <label className="btn type-choice w-100 py-3" htmlFor="dinein"><i className="bi bi-shop d-block fs-4 mb-1"></i>Makan di Tempat</label>
            </div>
            <div className="col-6">
              <input type="radio" className="btn-check" name="tipe" id="takeaway" checked={tipe === 'takeaway'} onChange={() => { setTipe('takeaway'); setMeja(''); setError(''); }} />
              <label className="btn type-choice w-100 py-3" htmlFor="takeaway"><i className="bi bi-bag-check d-block fs-4 mb-1"></i>Bawa Pulang</label>
            </div>
          </div>
        </div>
      )}

      {ubahMode && tipe === 'dine-in' && (
        <div className="mb-3">
          <label className="form-label fw-semibold" htmlFor="profile-meja">Nomor Meja</label>
          <select id="profile-meja" className="form-select form-select-lg" value={meja} onChange={(e) => { setMeja(e.target.value); setError(''); }}>
            <option value="">Pilih nomor meja…</option>
            {mejaList.map((m) => <option key={m} value={m}>Meja {m}</option>)}
          </select>
        </div>
      )}

      <div className="mb-3">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <label className="form-label fw-semibold mb-0">Jumlah Orang</label>
          <div className="orang-counter" role="group" aria-label="Atur jumlah orang">
            <button type="button" onClick={() => ubahJumlah(-1)} disabled={orang.length <= 1} aria-label="Kurangi jumlah orang">−</button>
            <span className="orang-counter-value" aria-live="polite">{orang.length}</span>
            <button type="button" onClick={() => ubahJumlah(1)} disabled={orang.length >= MAKS_ORANG} aria-label="Tambah jumlah orang">+</button>
          </div>
        </div>
        <div className="orang-list">
          {orang.map((nama, index) => (
            <div className="orang-field" key={index}>
              <label htmlFor={`orang-${index}`}>Nama Orang {index + 1}{index === 0 ? ' (pemesan)' : ''}</label>
              <input
                id={`orang-${index}`}
                className="form-control"
                value={nama}
                onChange={(e) => ubahNama(index, e.target.value)}
                placeholder="Contoh: Budi"
                maxLength={80}
                required
              />
            </div>
          ))}
        </div>
        {orang.length > 1 && (
          <div className="small text-secondary mt-2">
            <i className="bi bi-info-circle me-1"></i>Setiap orang memilih kuah, level, rasa, dan topping sendiri.
          </div>
        )}
      </div>

      <button type="submit" className="btn btn-brand btn-lg w-100" disabled={processing}>
        {processing ? 'Menyimpan…' : submitLabel} <i className="bi bi-arrow-right ms-1"></i>
      </button>
    </form>
  );
}
