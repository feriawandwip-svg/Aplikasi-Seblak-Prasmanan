import { router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';

export const MAKS_ORANG = 10;

const mejaLabel = (meja) => `Meja ${String(meja).padStart(2, '0')}`;

/**
 * Form data pelanggan: tipe pesanan, meja dari QR/sesi, nama panggilan,
 * jumlah orang, dan nama per orang. Dipakai di halaman awal (`/`) dan sebagai
 * modal di `/menu` supaya pelanggan hasil scan QR tetap bisa mengisi data.
 *
 * Nomor meja tidak pernah dipilih manual: nilainya berasal dari sesi scan QR
 * dan hanya ditampilkan sebagai info read-only.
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
  const namaAwal = useMemo(() => {
    const daftar = initial?.orang?.length ? initial.orang : [initial?.nama || ''];
    return daftar.map((nama) => nama || '');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Tipe/meja dari QR bersifat final. State masih dipakai untuk mengirim
  // nilai yang sama persis ke backend, tetapi tidak lagi bisa diubah UI.
  const terkunci = Boolean(scan?.locked);
  const tipeKunci = terkunci ? (scan?.tipe || initial?.tipe || 'dine-in') : null;
  const mejaKunci = terkunci ? (scan?.meja ?? initial?.meja ?? '') : null;

  const panggilanAwal = initial?.panggilan ?? initial?.nama ?? '';
  const [panggilan, setPanggilan] = useState(panggilanAwal);
  // `jumlah` mengontrol stepper dan menentukan berapa slot yang harus diisi.
  // `orang` disimpan terpisah supaya nilai lama tetap ada di memori saat
  // jumlah diturunkan ke 1 lalu dinaikkan lagi.
  const [jumlah, setJumlah] = useState(Math.max(1, namaAwal.length));
  const [orang, setOrang] = useState(() => {
    const daftar = namaAwal.map((nama) => nama || '');
    if (!daftar[0] && panggilanAwal) daftar[0] = panggilanAwal;
    return daftar;
  });
  const [tipe, setTipe] = useState(tipeKunci || initial?.tipe || 'dine-in');
  const [meja, setMeja] = useState(terkunci ? (mejaKunci ?? '') : (initial?.meja ?? ''));
  const [ubahMode, setUbahMode] = useState(!scan?.qr && !terkunci);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);

  const dariScan = Boolean(scan?.qr);
  const tipeKirim = terkunci ? (tipeKunci || tipe) : tipe;
  const mejaKirim = terkunci
    ? (tipeKirim === 'dine-in' ? (mejaKunci ?? '') : null)
    : (tipe === 'dine-in' && meja ? meja : null);

  const statusLabel = tipeKirim === 'takeaway'
    ? (terkunci ? 'Bawa Pulang (QR Kasir)' : 'Bawa Pulang')
    : mejaKirim
      ? `Makan di Tempat • ${mejaLabel(mejaKirim)}${terkunci ? ' (QR Meja)' : ''}`
      : (terkunci ? 'Makan di Tempat • Tanpa Meja (QR)' : 'Pindai QR Meja');
  const statusSource = terkunci
    ? (scan?.sumber || 'terkunci dari QR')
    : (dariScan ? 'hasil pindai QR' : (meja ? 'dari sesi' : 'nomor meja otomatis'));

  const ubahJumlah = (delta) => {
    const berikut = Math.min(MAKS_ORANG, Math.max(1, jumlah + delta));
    if (berikut === jumlah) return;
    setError('');
    setJumlah(berikut);
    setOrang((prev) => (
      prev.length >= berikut
        ? prev
        : [...prev, ...Array.from({ length: berikut - prev.length }, () => '')]
    ));
  };

  const ubahNama = (index, value) => {
    setError('');
    setOrang((prev) => prev.map((nama, i) => (i === index ? value : nama)));
  };

  const samakanPertama = () => {
    const nama = panggilan.trim();
    if (!nama) {
      setError('Isi nama untuk dipanggil terlebih dahulu.');
      return;
    }
    setError('');
    setOrang((prev) => prev.map((namaOrang, i) => (i === 0 ? nama : namaOrang)));
  };

  const submit = (e) => {
    e.preventDefault();
    const panggilanBersih = panggilan.trim();

    if (panggilanBersih === '') {
      setError('Nama untuk dipanggil wajib diisi.');
      return;
    }

    // Satu orang cukup memakai nama panggilan. Slot orang tambahan hanya
    // dipakai/divalidasi saat jumlah orang lebih dari satu.
    const daftarNama = jumlah === 1
      ? [panggilanBersih]
      : orang.slice(0, jumlah).map((nama) => nama.trim());

    if (jumlah > 1 && daftarNama.some((nama) => nama === '')) {
      setError('Semua nama orang wajib diisi sebelum memilih menu.');
      return;
    }

    setError('');
    setProcessing(true);
    router.post('/mulai', {
      nama_panggilan: panggilanBersih,
      tipe: tipeKirim,
      meja: mejaKirim,
      orang: daftarNama,
    }, {
      onFinish: () => setProcessing(false),
      onSuccess: () => {
        if (typeof onSaved === 'function') onSaved(daftarNama, panggilanBersih);
      },
      onError: (errs) => setError(Object.values(errs)[0] || 'Periksa kembali data pelanggan.'),
    });
  };

  const tampilError = error || Object.values(errors)[0] || '';

  return (
    <form onSubmit={submit} className="customer-profile-form">
      {terkunci && (
        <>
          <input type="hidden" name="tipe" value={tipeKirim} />
          <input type="hidden" name="meja" value={mejaKirim || ''} />
        </>
      )}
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

      <div className="scan-info mb-3">
        <span className="scan-info-chip">
          <i className={`bi ${tipeKirim === 'takeaway' ? 'bi-bag-check' : 'bi-shop'}`}></i>
          {statusLabel}
          <span className="scan-info-source">{statusSource}</span>
        </span>
        {dariScan && !ubahMode && !terkunci && (
          <button type="button" className="btn btn-sm btn-outline-brand" onClick={() => setUbahMode(true)}>
            <i className="bi bi-pencil-square me-1"></i>Ubah
          </button>
        )}
      </div>

      {ubahMode && !terkunci && (
        <div className="mb-3">
          <label className="form-label fw-semibold">Tipe Pesanan</label>
          <div className="row g-2">
            <div className="col-6">
              <input type="radio" className="btn-check" name="tipe" id="dinein" checked={tipe === 'dine-in'} onChange={() => { setTipe('dine-in'); setError(''); }} />
              <label className="btn type-choice w-100 py-3" htmlFor="dinein"><i className="bi bi-shop d-block fs-4 mb-1"></i>Makan di Tempat</label>
            </div>
            <div className="col-6">
              <input type="radio" className="btn-check" name="tipe" id="takeaway" checked={tipe === 'takeaway'} onChange={() => { setTipe('takeaway'); setError(''); }} />
              <label className="btn type-choice w-100 py-3" htmlFor="takeaway"><i className="bi bi-bag-check d-block fs-4 mb-1"></i>Bawa Pulang</label>
            </div>
          </div>
          {tipe === 'dine-in' && !meja && (
            <div className="form-text"><i className="bi bi-qr-code-scan me-1"></i>Nomor meja otomatis terbaca dari QR meja; tidak perlu dipilih manual.</div>
          )}
        </div>
      )}

      <div className="mb-3">
        <label className="form-label fw-semibold" htmlFor="profile-panggilan">
          Nama (untuk dipanggil) <span className="text-danger">*</span>
        </label>
        <input
          id="profile-panggilan"
          className="form-control form-control-lg"
          value={panggilan}
          onChange={(e) => { setPanggilan(e.target.value); setError(''); }}
          placeholder="Contoh: Budi / Mbak Rina"
          maxLength={80}
          required
        />
        <div className="form-text">Dipakai untuk panggilan antrean, struk, dan daftar pesanan di kasir.</div>
      </div>

      <div className="mb-3">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <label className="form-label fw-semibold mb-0">Jumlah Orang</label>
          <div className="orang-counter" role="group" aria-label="Atur jumlah orang">
            <button type="button" onClick={() => ubahJumlah(-1)} disabled={jumlah <= 1} aria-label="Kurangi jumlah orang">−</button>
            <span className="orang-counter-value" aria-live="polite">{jumlah}</span>
            <button type="button" onClick={() => ubahJumlah(1)} disabled={jumlah >= MAKS_ORANG} aria-label="Tambah jumlah orang">+</button>
          </div>
        </div>
        {jumlah > 1 && (
          <>
            <div className="orang-list">
              {orang.slice(0, jumlah).map((nama, index) => (
                <div className="orang-field" key={index}>
                  <label htmlFor={`orang-${index}`}>Nama Orang {index + 1}{index === 0 ? ' (pemesan)' : ''}</label>
                  <input
                    id={`orang-${index}`}
                    className="form-control"
                    value={nama || ''}
                    onChange={(e) => ubahNama(index, e.target.value)}
                    placeholder="Contoh: Budi"
                    maxLength={80}
                    required
                  />
                  {index === 0 && !(nama || '').trim() && (
                    <button type="button" className="btn btn-link btn-sm p-0 mt-1" onClick={samakanPertama} disabled={!panggilan.trim()}>
                      <i className="bi bi-check2-circle me-1"></i>Samakan dengan nama panggilan
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="small text-secondary mt-2">
              <i className="bi bi-info-circle me-1"></i>Setiap orang memilih jenis seblak, level pedas, dan topping sendiri.
            </div>
          </>
        )}
      </div>

      <button type="submit" className="btn btn-brand btn-lg w-100" disabled={processing}>
        {processing ? 'Menyimpan…' : submitLabel} <i className="bi bi-arrow-right ms-1"></i>
      </button>
    </form>
  );
}
