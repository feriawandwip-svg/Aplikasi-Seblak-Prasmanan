import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';

const qrSrc = (data) => `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(data)}`;

// Navigasi internal /qr: QR Meja menjadi tampilan default.
const TAB_QR = [
  { id: 'qr-meja', label: 'QR Meja', icon: 'bi-qr-code' },
  { id: 'daftar-meja', label: 'Daftar Meja', icon: 'bi-table' },
];
const TAB_VALID = TAB_QR.map((t) => t.id);

function bacaTabDariUrl() {
  if (typeof window === 'undefined') return 'qr-meja';
  const query = new URLSearchParams(window.location.search).get('tab');
  if (query && TAB_VALID.includes(query)) return query;
  const hash = window.location.hash.replace(/^#/, '');
  if (hash && TAB_VALID.includes(hash)) return hash;
  return 'qr-meja';
}

export default function Qr({ meja, mejaList = [], mejaData = [], url, urlTakeaway }) {
  const { auth, errors = {} } = usePage().props;
  // Peran pemilik sudah disatukan ke admin: seluruh staf memiliki akses penuh.
  const readOnly = false;
  const [tabAktif, setTabAktif] = useState(bacaTabDariUrl);
  const [jumlah, setJumlah] = useState(1);
  const [tambahOpen, setTambahOpen] = useState(false);
  const [edit, setEdit] = useState(null); // {id, nomor_meja, aktif}
  const [hapus, setHapus] = useState(null); // {id, nomor_meja}
  const [cetakMeja, setCetakMeja] = useState(null);
  const tabRef = useRef(null);

  const mejaAman = Array.isArray(mejaData) ? mejaData : [];
  const mejaListAman = Array.isArray(mejaList) ? mejaList : [];

  // Sinkronisasi tab dengan query (?tab=) / hash saat reload atau navigasi browser.
  useEffect(() => {
    const sinkron = () => setTabAktif(bacaTabDariUrl());
    window.addEventListener('popstate', sinkron);
    window.addEventListener('hashchange', sinkron);
    return () => {
      window.removeEventListener('popstate', sinkron);
      window.removeEventListener('hashchange', sinkron);
    };
  }, []);

  useEffect(() => {
    const selesaiCetak = () => setCetakMeja(null);
    window.addEventListener('afterprint', selesaiCetak);
    return () => window.removeEventListener('afterprint', selesaiCetak);
  }, []);

  const pilihTab = (id) => {
    if (!TAB_VALID.includes(id)) return;
    setEdit(null);
    setHapus(null);
    setTambahOpen(false);
    setTabAktif(id);

    // Perbarui URL tanpa memicu reload/request Inertia (anti blank screen).
    if (typeof window !== 'undefined') {
      const target = new URL(window.location.href);
      if (id === 'qr-meja') target.searchParams.delete('tab');
      else target.searchParams.set('tab', id);
      target.hash = '';
      window.history.replaceState(window.history.state, '', `${target.pathname}${target.search}`);
    }
    tabRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // QR dibuat otomatis dari nomor meja: cukup tentukan jumlah meja baru.
  const generate = (e) => {
    e.preventDefault();
    router.post('/qr/meja/generate', { jumlah }, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => {
        setJumlah(1);
        setTambahOpen(false);
      },
    });
  };

  const simpanEdit = (e) => {
    e.preventDefault();
    if (!edit) return;
    router.put(`/qr/meja/${edit.id}`, {
      nomor_meja: edit.nomor_meja,
      aktif: edit.aktif ? 1 : 0,
    }, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => setEdit(null),
    });
  };

  const toggleStatus = (m) => {
    router.post(`/qr/meja/${m.id}/toggle`, {}, {
      preserveScroll: true,
      preserveState: true,
    });
  };

  const konfirmasiHapus = () => {
    if (!hapus) return;
    router.delete(`/qr/meja/${hapus.id}`, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => setHapus(null),
    });
  };

  const cetakSatu = (m) => {
    setCetakMeja(m);
    setTimeout(() => window.print(), 80);
  };

  const mejaUrl = (nomor) => `${window.location.origin}/menu?meja=${nomor}`;

  return (
    <StaffLayout title="QR / Meja">
      <Head title="QR / Meja" />

      <div className={cetakMeja ? 'is-printing-single' : ''}>
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3 no-print">
          <div>
            <h4 className="fw-bold text-brand mb-1"><i className="bi bi-qr-code me-1"></i>QR Pemesanan</h4>
            <p className="text-secondary small mb-0">
              Tempel QR Kasir / Take Away di area kasir dan QR Meja sesuai nomor mejanya. Penambahan dan pengelolaan meja ada di tab Daftar Meja.
            </p>
          </div>
          <button type="button" className="btn btn-brand" onClick={() => window.print()}>
            <i className="bi bi-printer me-1"></i>Cetak Semua QR
          </button>
        </div>

        <nav className="stok-tabs no-print" ref={tabRef} aria-label="Navigasi halaman QR" role="tablist">
          {TAB_QR.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`qr-tab-${t.id}`}
              aria-controls={`qr-panel-${t.id}`}
              aria-selected={tabAktif === t.id}
              className={`stok-tab${tabAktif === t.id ? ' is-active' : ''}`}
              onClick={() => pilihTab(t.id)}
            >
              <i className={`bi ${t.icon}`} aria-hidden="true"></i>
              <span>{t.label}</span>
              <span className="stok-tab-count">
                {t.id === 'qr-meja' ? mejaListAman.length : mejaAman.length}
              </span>
            </button>
          ))}
        </nav>

        {tabAktif === 'qr-meja' && (
          <div id="qr-panel-qr-meja" role="tabpanel" aria-labelledby="qr-tab-qr-meja">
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
                      {mejaListAman.map((m) => (
                        <Link key={m} href={`/qr?meja=${m}`} className={`btn btn-sm ${m === meja ? 'btn-brand' : 'btn-outline-secondary'}`}>
                          Meja {m}
                        </Link>
                      ))}
                      {mejaListAman.length === 0 && <span className="small text-secondary">Belum ada meja aktif.</span>}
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
          </div>
        )}

        {tabAktif === 'daftar-meja' && (
          <div id="qr-panel-daftar-meja" role="tabpanel" aria-labelledby="qr-tab-daftar-meja">
            <div className="card card-soft no-print">
              <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <div>
                    <h6 className="fw-bold mb-1">Daftar Meja ({mejaAman.length})</h6>
                    <div className="small text-secondary">QR tiap meja memakai URL <code>/menu?meja=nomor</code>. Nomor meja baru otomatis dibuat berurutan tanpa duplikasi.</div>
                  </div>
                  {!readOnly && (
                    <button type="button" className="btn btn-sm btn-brand" onClick={() => setTambahOpen(true)}>
                      <i className="bi bi-plus-lg me-1"></i>Tambah Meja
                    </button>
                  )}
                </div>

                {mejaAman.length === 0 ? (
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
                        {mejaAman.map((m) => {
                          const urlMeja = mejaUrl(m.nomor_meja);
                          return (
                            <tr key={m.id}>
                              <td className="fw-semibold">Meja {m.nomor_meja}</td>
                              <td className="small text-secondary text-break">{urlMeja}</td>
                              <td>
                                <div className="d-flex align-items-center gap-2 flex-wrap">
                                  <span className={`badge ${m.aktif ? 'text-bg-success' : 'text-bg-secondary'}`}>
                                    {m.aktif ? 'Aktif' : 'Nonaktif'}
                                  </span>
                                  {!readOnly && (
                                    <button
                                      type="button"
                                      className={`btn btn-sm ${m.aktif ? 'btn-outline-secondary' : 'btn-outline-success'}`}
                                      onClick={() => toggleStatus(m)}
                                    >
                                      {m.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="text-end">
                                <div className="d-inline-flex gap-1 flex-wrap justify-content-end">
                                  <a className="btn btn-sm btn-outline-secondary" href={qrSrc(urlMeja)} target="_blank" rel="noreferrer" title="Lihat gambar QR">
                                    <i className="bi bi-qr-code me-1"></i>QR
                                  </a>
                                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => cetakSatu(m)} title="Cetak QR meja ini">
                                    <i className="bi bi-printer me-1"></i>Cetak
                                  </button>
                                  {!readOnly && (
                                    <>
                                      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setEdit({ id: m.id, nomor_meja: m.nomor_meja, aktif: !!m.aktif })}>Ubah</button>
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
          </div>
        )}

        {/* Area cetak khusus satu meja saat tombol "Cetak" pada Daftar Meja diklik. */}
        {cetakMeja && (
          <div className="qr-print-single print-area">
            <span className="qr-badge"><i className="bi bi-shop"></i> QR Meja {cetakMeja.nomor_meja}</span>
            <div className="qr-frame">
              <img src={qrSrc(mejaUrl(cetakMeja.nomor_meja))} alt={`QR Meja ${cetakMeja.nomor_meja}`} width="280" height="280" />
            </div>
            <h4 className="fw-bold mb-1">Meja {cetakMeja.nomor_meja}</h4>
            <p className="qr-url mb-0">{mejaUrl(cetakMeja.nomor_meja)}</p>
          </div>
        )}
      </div>

      {tambahOpen && !readOnly && (
        <div className="logout-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setTambahOpen(false); }}>
          <div className="card card-soft logout-modal" role="dialog" aria-modal="true" aria-label="Tambah meja">
            <div className="card-body p-4">
              <h5 className="fw-bold mb-1">Tambah Meja</h5>
              <p className="text-secondary small mb-3">QR dibuat otomatis dari nomor meja. Sistem menambahkan nomor berurutan yang belum dipakai.</p>
              <form onSubmit={generate}>
                <label className="form-label fw-semibold" htmlFor="qr-modal-jumlah">Buat jumlah meja</label>
                <input
                  id="qr-modal-jumlah"
                  type="number"
                  min="1"
                  max="200"
                  autoFocus
                  className="form-control mb-2"
                  value={jumlah}
                  onChange={(e) => setJumlah(e.target.value)}
                  required
                />
                {errors.jumlah && <div className="small text-danger mb-2">{errors.jumlah}</div>}
                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setTambahOpen(false)}>Batal</button>
                  <button type="submit" className="btn btn-brand"><i className="bi bi-plus-lg me-1"></i>Tambah Meja</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {edit && !readOnly && (
        <div className="logout-modal-backdrop" role="dialog" aria-modal="true" aria-label="Ubah meja">
          <div className="card card-soft logout-modal">
            <div className="card-body p-4">
              <h5 className="fw-bold mb-1">Ubah Meja</h5>
              <p className="text-secondary small mb-3">Mengubah nomor meja akan otomatis mengubah URL QR meja ini.</p>
              <form onSubmit={simpanEdit}>
                <label className="form-label fw-semibold" htmlFor="qr-edit-nomor">Nomor Meja</label>
                <input
                  id="qr-edit-nomor"
                  type="number"
                  min="1"
                  className="form-control mb-3"
                  value={edit.nomor_meja}
                  onChange={(e) => setEdit({ ...edit, nomor_meja: e.target.value })}
                  required
                />
                {errors.nomor_meja && <div className="small text-danger mb-2">{errors.nomor_meja}</div>}
                <div className="form-check mb-3">
                  <input
                    id="qr-edit-aktif"
                    className="form-check-input"
                    type="checkbox"
                    checked={!!edit.aktif}
                    onChange={(e) => setEdit({ ...edit, aktif: e.target.checked })}
                  />
                  <label className="form-check-label fw-semibold" htmlFor="qr-edit-aktif">Status Aktif</label>
                </div>
                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setEdit(null)}>Batal</button>
                  <button type="submit" className="btn btn-brand">Simpan</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {hapus && !readOnly && (
        <div className="logout-modal-backdrop" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus meja">
          <div className="card card-soft logout-modal">
            <div className="card-body p-4">
              <h5 className="fw-bold mb-1">Hapus Meja {hapus.nomor_meja}?</h5>
              <p className="text-secondary small mb-3">
                Data meja dan QR untuk Meja {hapus.nomor_meja} akan dihapus. Meja yang sudah terkait transaksi/pelanggan tidak dapat dihapus; nonaktifkan saja. QR Kasir/Take Away tidak terpengaruh.
              </p>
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
