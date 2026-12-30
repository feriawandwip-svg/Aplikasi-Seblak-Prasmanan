import { Head, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import StaffLayout from '../../../Layouts/StaffLayout';

const hariIni = () => new Date().toLocaleDateString('en-CA');
const emptyKaryawan = {
  kode_karyawan: '', nama: '', kontak: '', alamat: '', catatan: '',
  tanggal_masuk: hariIni(), tanggal_resign: '', alasan_resign: '', bagian_id: '', username: '', aktif: true,
};
const isKasirBagian = (bagianList, bagianId) => {
  if (!bagianId) return false;
  const b = bagianList.find((item) => String(item.id) === String(bagianId));
  return !!b && String(b.nama || '').trim().toLowerCase() === 'kasir';
};

export default function Karyawan({ staf, bagian = [], karyawan = [], kata_sandi_awal = '12345678', filter = {} }) {
  const [editBagian, setEditBagian] = useState(null);
  const [editKaryawan, setEditKaryawan] = useState(null);
  const [resignTarget, setResignTarget] = useState(null);

  const bagianForm = useForm({ nama: '', aktif: true });
  const bagianEditForm = useForm({ nama: '', aktif: true });
  const kForm = useForm({ ...emptyKaryawan });
  const kEditForm = useForm({ ...emptyKaryawan });
  const resignForm = useForm({ tanggal_resign: hariIni(), alasan_resign: '' });
  const filterForm = useForm({
    q: filter.q || '',
    bagian_id: filter.bagian_id || '',
    status: filter.status || 'aktif',
  });
  const isKasirCreate = isKasirBagian(bagian, kForm.data.bagian_id);
  const isKasirEdit = isKasirBagian(bagian, kEditForm.data.bagian_id);

  useEffect(() => { if (!isKasirCreate && kForm.data.username !== '') kForm.setData('username', ''); }, [isKasirCreate]); // eslint-disable-line
  useEffect(() => { if (!isKasirEdit && kEditForm.data.username !== '') kEditForm.setData('username', ''); }, [isKasirEdit]); // eslint-disable-line

  const submitBagian = (e) => {
    e.preventDefault();
    bagianForm.post('/owner/bagian', { onSuccess: () => bagianForm.reset() });
  };
  const startEditBagian = (b) => { setEditBagian(b.id); bagianEditForm.setData({ nama: b.nama || '', aktif: !!b.aktif }); };
  const submitEditBagian = (e) => {
    e.preventDefault(); if (!editBagian) return;
    bagianEditForm.post(`/owner/bagian/${editBagian}`, { onSuccess: () => setEditBagian(null) });
  };
  const hapusBagian = (b) => {
    if (!confirm(`Hapus bagian ${b.nama}?`)) return;
    router.post(`/owner/bagian/${b.id}/delete`);
  };

  const submitKaryawan = (e) => {
    e.preventDefault();
    if (editKaryawan) {
      kEditForm.post(`/owner/karyawan/${editKaryawan.table}/${editKaryawan.id}`, { onSuccess: () => { setEditKaryawan(null); kEditForm.reset(); kEditForm.setData({ ...emptyKaryawan }); } });
    } else {
      kForm.post('/owner/karyawan', { onSuccess: () => { kForm.reset(); kForm.setData({ ...emptyKaryawan }); } });
    }
  };
  const startEditKaryawan = (k) => {
    setEditKaryawan({ id: k.id, table: k.table });
    kEditForm.setData({
      kode_karyawan: k.kode_karyawan || '', nama: k.nama || '', kontak: k.kontak || '',
      alamat: k.alamat || '', catatan: k.catatan || '', tanggal_masuk: k.tanggal_masuk || '',
      tanggal_resign: k.tanggal_resign || '', alasan_resign: k.alasan_resign || '',
      bagian_id: k.bagian_id || '', username: k.username || '', aktif: !!k.aktif,
    });
  };
  const batalEdit = () => { setEditKaryawan(null); kEditForm.reset(); kEditForm.setData({ ...emptyKaryawan }); };
  const hapusKaryawan = (k) => {
    if (!confirm(`Hapus karyawan ${k.nama}? Akun kasirnya (jika ada) juga akan dihapus.`)) return;
    router.delete(`/owner/karyawan/${k.table}/${k.id}`);
  };
  const bukaNonaktif = (k) => {
    resignForm.setData({ tanggal_resign: hariIni(), alasan_resign: '' });
    setResignTarget(k);
  };
  const kirimResign = (e) => {
    e.preventDefault();
    if (!resignTarget) return;
    resignForm.post(`/owner/karyawan/${resignTarget.table}/${resignTarget.id}/toggle`, {
      preserveScroll: true,
      onSuccess: () => setResignTarget(null),
    });
  };
  const toggleKaryawan = (k) => {
    if (k.aktif) { bukaNonaktif(k); return; }
    if (!confirm(`Aktifkan kembali ${k.nama}?`)) return;
    router.post(`/owner/karyawan/${k.table}/${k.id}/toggle`, {}, { preserveScroll: true });
  };

  const applyFilter = (patch = {}) => {
    const next = { ...filterForm.data, ...patch };
    filterForm.setData(next);
    router.get('/owner/karyawan', {
      q: next.q || '',
      bagian_id: next.bagian_id || '',
      status: next.status || 'aktif',
    }, { preserveState: true, preserveScroll: true, replace: true });
  };

  const activeForm = editKaryawan ? kEditForm : kForm;
  const activeIsKasir = editKaryawan ? isKasirEdit : isKasirCreate;
  const statusLabel = (k) => {
    if (k.aktif) return <span className="badge text-bg-success">Aktif</span>;
    return <span className="badge text-bg-secondary">Nonaktif / Resign</span>;
  };

  return (
    <StaffLayout title="Data Diri Karyawan" breadcrumb={[{ label: 'Dasbor', href: '/kasir' }, { label: 'Admin' }, { label: 'Karyawan' }]}>
      <Head title="Karyawan" />
      <div className="sb-page-sub">
        <span className="sb-page-sub-item"><i className="bi bi-person-badge" aria-hidden="true"></i>{staf?.nama} • {staf?.role}</span>
        <span className="sb-page-sub-item sb-page-sub-muted"><i className="bi bi-people" aria-hidden="true"></i>Kelola bagian kerja & data karyawan</span>
      </div>

      <div className="row g-3">
        <div className="col-xl-4">
          <div className="card sb-panel mb-3">
            <div className="card-header sb-panel-header"><div className="sb-panel-title"><i className="bi bi-diagram-3" aria-hidden="true"></i><span>Bagian Kerja</span></div></div>
            <div className="card-body sb-panel-body">
              <form onSubmit={submitBagian} className="mb-3">
                <label className="form-label small">Tambah Bagian</label>
                <div className="d-flex gap-2">
                  <input className={`form-control form-control-sm ${bagianForm.errors.nama ? 'is-invalid' : ''}`} value={bagianForm.data.nama} onChange={(e) => bagianForm.setData('nama', e.target.value)} placeholder="Contoh: Dapur, Kasir, Pelayan" />
                  <button className="btn btn-brand btn-sm" disabled={bagianForm.processing}>Tambah</button>
                </div>
                {bagianForm.errors.nama && <div className="text-danger small mt-1">{bagianForm.errors.nama}</div>}
              </form>

              {editBagian && (
                <form onSubmit={submitEditBagian} className="border rounded-3 p-2 mb-3 bg-light">
                  <div className="small fw-semibold mb-2">Ubah Bagian</div>
                  <input className="form-control form-control-sm mb-2" value={bagianEditForm.data.nama} onChange={(e) => bagianEditForm.setData('nama', e.target.value)} />
                  <label className="form-check small mb-2">
                    <input className="form-check-input" type="checkbox" checked={!!bagianEditForm.data.aktif} onChange={(e) => bagianEditForm.setData('aktif', e.target.checked)} />
                    <span className="form-check-label">Aktif</span>
                  </label>
                  <div className="d-flex gap-2">
                    <button className="btn btn-brand btn-sm" disabled={bagianEditForm.processing}>Simpan</button>
                    <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setEditBagian(null)}>Batal</button>
                  </div>
                </form>
              )}

              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead><tr><th>Bagian</th><th>Jml</th><th>Status</th><th></th></tr></thead>
                  <tbody>
                    {bagian.length === 0 ? <tr><td colSpan="4" className="text-secondary small">Belum ada bagian.</td></tr> : bagian.map((b) => (
                      <tr key={b.id}>
                        <td>{b.nama}</td>
                        <td>{b.jumlah_karyawan ?? 0}</td>
                        <td>{b.aktif ? <span className="badge text-bg-success">Aktif</span> : <span className="badge text-bg-secondary">Nonaktif</span>}</td>
                        <td className="text-end">
                          {editBagian !== b.id && (
                            <div className="d-inline-flex gap-1">
                              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => startEditBagian(b)}>Ubah</button>
                              <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => hapusBagian(b)}>Hapus</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div className="col-xl-8">
          <div className="card sb-panel mb-3">
            <div className="card-header sb-panel-header"><div className="sb-panel-title"><i className="bi bi-person-plus" aria-hidden="true"></i><span>{editKaryawan ? 'Ubah Karyawan' : 'Tambah Karyawan'}</span></div></div>
            <div className="card-body sb-panel-body">
              <form onSubmit={submitKaryawan}>
                <div className="row g-2">
                  <div className="col-md-6">
                    <label className="form-label small">Nama Lengkap <span className="text-danger">*</span></label>
                    <input className={`form-control form-control-sm ${activeForm.errors.nama ? 'is-invalid' : ''}`} value={activeForm.data.nama} onChange={(e) => activeForm.setData('nama', e.target.value)} required />
                    {activeForm.errors.nama && <div className="text-danger small">{activeForm.errors.nama}</div>}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small">Nama Pengguna Kasir {activeIsKasir && <span className="text-danger">*</span>}</label>
                    <input className={`form-control form-control-sm ${activeForm.errors.username ? 'is-invalid' : ''}`} value={activeForm.data.username} onChange={(e) => activeForm.setData('username', e.target.value)} required={activeIsKasir} disabled={!activeIsKasir} placeholder={activeIsKasir ? 'contoh: kasir2' : 'Tidak diperlukan untuk bagian ini'} />
                    {activeForm.errors.username && <div className="text-danger small">{activeForm.errors.username}</div>}
                    {!activeIsKasir && <div className="form-text small">Bagian non-kasir tidak memerlukan akun kasir.</div>}
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small">No. HP / Kontak</label>
                    <input className="form-control form-control-sm" value={activeForm.data.kontak} onChange={(e) => activeForm.setData('kontak', e.target.value)} placeholder="08xx" />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small">Tanggal Masuk</label>
                    <input type="date" className={`form-control form-control-sm ${activeForm.errors.tanggal_masuk ? 'is-invalid' : ''}`} value={activeForm.data.tanggal_masuk} onChange={(e) => activeForm.setData('tanggal_masuk', e.target.value)} />
                    {activeForm.errors.tanggal_masuk && <div className="text-danger small">{activeForm.errors.tanggal_masuk}</div>}
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small">Bagian Kerja</label>
                    <select className={`form-select form-select-sm ${activeForm.errors.bagian_id ? 'is-invalid' : ''}`} value={activeForm.data.bagian_id} onChange={(e) => activeForm.setData('bagian_id', e.target.value)}>
                      <option value="">- Pilih bagian -</option>
                      {bagian.map((b) => <option key={b.id} value={b.id}>{b.nama}{!b.aktif ? ' (nonaktif)' : ''}</option>)}
                    </select>
                    {activeForm.errors.bagian_id && <div className="text-danger small">{activeForm.errors.bagian_id}</div>}
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small">Kode Karyawan (opsional)</label>
                    <input className={`form-control form-control-sm ${activeForm.errors.kode_karyawan ? 'is-invalid' : ''}`} value={activeForm.data.kode_karyawan} onChange={(e) => activeForm.setData('kode_karyawan', e.target.value)} />
                    {activeForm.errors.kode_karyawan && <div className="text-danger small">{activeForm.errors.kode_karyawan}</div>}
                  </div>
                  <div className="col-md-9">
                    <label className="form-label small">Alamat (opsional)</label>
                    <input className="form-control form-control-sm" value={activeForm.data.alamat} onChange={(e) => activeForm.setData('alamat', e.target.value)} placeholder="Alamat atau catatan data diri" />
                  </div>
                  <div className="col-md-12">
                    <label className="form-label small">Catatan Tambahan (opsional)</label>
                    <input className="form-control form-control-sm" value={activeForm.data.catatan} onChange={(e) => activeForm.setData('catatan', e.target.value)} placeholder="Mis. kontak darurat, keterangan bagian" />
                  </div>
                  <div className="col-md-4 d-flex align-items-end">
                    <div className="mb-2">
                      <label className={`form-check small mb-0 ${!activeIsKasir ? 'text-secondary' : ''}`}>
                        <input className="form-check-input" type="checkbox" checked={!!activeForm.data.aktif} onChange={(e) => activeForm.setData('aktif', e.target.checked)} disabled={!activeIsKasir} />
                        <span className="form-check-label">{activeIsKasir ? 'Akun kasir aktif' : 'Akun kasir (tidak berlaku)'}</span>
                      </label>
                      {!activeIsKasir && <div className="form-text small">Bagian non-kasir tidak memiliki akun, sehingga status akun kasir tidak digunakan.</div>}
                    </div>
                  </div>
                  {!activeForm.data.aktif && (
                    <>
                      <div className="col-md-4">
                        <label className="form-label small">Tanggal Resign { /* saat nonaktif */}</label>
                        <input type="date" className={`form-control form-control-sm ${activeForm.errors.tanggal_resign ? 'is-invalid' : ''}`} value={activeForm.data.tanggal_resign || ''} onChange={(e) => activeForm.setData('tanggal_resign', e.target.value)} />
                        {activeForm.errors.tanggal_resign && <div className="text-danger small">{activeForm.errors.tanggal_resign}</div>}
                      </div>
                      <div className="col-md-8">
                        <label className="form-label small">Catatan Alasan Resign (opsional)</label>
                        <input className={`form-control form-control-sm ${activeForm.errors.alasan_resign ? 'is-invalid' : ''}`} value={activeForm.data.alasan_resign || ''} onChange={(e) => activeForm.setData('alasan_resign', e.target.value)} maxLength={1000} placeholder="Contoh: pindah domisili" />
                        {activeForm.errors.alasan_resign && <div className="text-danger small">{activeForm.errors.alasan_resign}</div>}
                      </div>
                    </>
                  )}
                </div>
                <div className="d-flex gap-2 mt-3">
                  <button className="btn btn-brand btn-sm" disabled={activeForm.processing}>{editKaryawan ? 'Simpan Perubahan' : 'Tambah Karyawan'}</button>
                  {editKaryawan && <button type="button" className="btn btn-outline-secondary btn-sm" onClick={batalEdit}>Batal Ubah</button>}
                </div>
              </form>
            </div>
          </div>

          <div className="card sb-panel">
            <div className="card-header sb-panel-header"><div className="sb-panel-title"><i className="bi bi-people" aria-hidden="true"></i><span>Daftar Karyawan</span></div><div className="sb-panel-meta"><span className="sb-panel-count">{karyawan.length} karyawan</span></div></div>
            <div className="card-body sb-panel-body">
              <div className="d-flex gap-1 flex-wrap mb-3" role="tablist" aria-label="Filter bagian kerja">
                <button type="button" role="tab" aria-selected={filterForm.data.bagian_id === ''} className={`btn btn-sm ${filterForm.data.bagian_id === '' ? 'btn-brand' : 'btn-outline-secondary'}`} onClick={() => applyFilter({ bagian_id: '' })}>Semua</button>
                {bagian.map((b) => (
                  <button key={b.id} type="button" role="tab" aria-selected={String(filterForm.data.bagian_id) === String(b.id)} className={`btn btn-sm ${String(filterForm.data.bagian_id) === String(b.id) ? 'btn-brand' : 'btn-outline-secondary'}`} onClick={() => applyFilter({ bagian_id: String(b.id) })}>{b.nama}</button>
                ))}
              </div>
              <div className="row g-2 mb-3 align-items-end">
                <div className="col-md-4">
                  <label className="form-label small mb-1">Cari nama/kode/username</label>
                  <input className="form-control form-control-sm" value={filterForm.data.q} onChange={(e) => filterForm.setData('q', e.target.value)} placeholder="Cari..." onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyFilter(); } }} />
                </div>
                <div className="col-md-3">
                  <label className="form-label small mb-1">Bagian</label>
                  <select className="form-select form-select-sm" value={filterForm.data.bagian_id} onChange={(e) => applyFilter({ bagian_id: e.target.value })}>
                    <option value="">Semua Bagian</option>
                    {bagian.map((b) => <option key={b.id} value={b.id}>{b.nama}</option>)}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label small mb-1">Status</label>
                  <select className="form-select form-select-sm" value={filterForm.data.status} onChange={(e) => applyFilter({ status: e.target.value })}>
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif & Resign</option>
                    <option value="semua">Semua</option>
                  </select>
                </div>
                <div className="col-md-2 d-flex gap-2">
                  <button type="button" className="btn btn-brand btn-sm w-100" onClick={() => applyFilter()}>Terapkan</button>
                </div>
              </div>

              <div className="table-responsive">
                <table className="table table-bordered table-hover align-middle sb-table mb-0">
                  <thead><tr><th>Nama & Kontak</th><th>Bagian</th><th>Tanggal Masuk</th><th>Nama Pengguna</th><th>Status / Resign</th><th className="text-end">Aksi</th></tr></thead>
                  <tbody>
                    {karyawan.length === 0 ? <tr><td colSpan="6" className="text-center text-secondary py-4">Belum ada data karyawan untuk filter ini.</td></tr> : karyawan.map((k) => (
                      <tr key={k.key}>
                        <td>
                          <div className="fw-semibold">{k.nama}</div>
                          <div className="small text-secondary">{[k.kode_karyawan, k.kontak, k.alamat, k.catatan].filter(Boolean).join(' • ') || (k.username ? 'Karyawan Kasir' : 'Karyawan tanpa akun')}</div>
                        </td>
                        <td>{k.bagian_nama || k.bagian || <span className="text-secondary">-</span>}</td>
                        <td>{k.tanggal_masuk || '-'}</td>
                        <td>{k.username ? <code>{k.username}</code> : <span className="text-secondary">- <span className="badge text-bg-light border ms-1">Tanpa akun</span></span>}</td>
                        <td>
                          {statusLabel(k)}
                          {!k.aktif && (k.tanggal_resign || k.alasan_resign) && (
                            <div className="small text-secondary mt-1">
                              {k.tanggal_resign ? <div>Resign: {k.tanggal_resign}</div> : null}
                              {k.alasan_resign ? <div>Alasan: {k.alasan_resign}</div> : null}
                            </div>
                          )}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1 flex-wrap justify-content-end">
                            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => startEditKaryawan(k)}>Ubah</button>
                            <button type="button" className={`btn btn-sm ${k.aktif ? 'btn-outline-danger' : 'btn-outline-success'}`} onClick={() => toggleKaryawan(k)}>{k.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
                            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => hapusKaryawan(k)}>Hapus</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="small text-secondary mt-2">Catatan: akun kasir hanya berlaku untuk bagian <strong>Kasir</strong> (nama pengguna wajib, kata sandi awal <code>{kata_sandi_awal}</code>). Bagian non-kasir tidak memiliki akun; jika dipindahkan dari Kasir, akunnya dicabut otomatis. Saat dinonaktifkan/resign, isi tanggal resign (wajib) dan alasan (opsional); akses login kasir dicabut atomik. Riwayat transaksi lama tetap aman karena nama staf disimpan sebagai snapshot.</div>
            </div>
          </div>
        </div>
      </div>

      {resignTarget && (
        <div className="modal d-block" tabIndex="-1" role="dialog" style={{ background: 'rgba(15,23,42,.45)' }} onMouseDown={(e) => { if (e.target === e.currentTarget) setResignTarget(null); }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title">Nonaktifkan / Resign Karyawan</h5>
                <button type="button" className="btn-close" aria-label="Tutup" onClick={() => setResignTarget(null)}></button>
              </div>
              <form onSubmit={kirimResign}>
                <div className="modal-body">
                  <p className="small text-secondary mb-3">Karyawan: <strong>{resignTarget.nama}</strong>. Akses login kasir (jika ada) akan dicabut secara atomik.</p>
                  <div className="mb-3">
                    <label className="form-label small">Tanggal Resign <span className="text-danger">*</span></label>
                    <input type="date" className={`form-control ${resignForm.errors.tanggal_resign ? 'is-invalid' : ''}`} value={resignForm.data.tanggal_resign} onChange={(e) => resignForm.setData('tanggal_resign', e.target.value)} required />
                    {resignForm.errors.tanggal_resign && <div className="invalid-feedback">{resignForm.errors.tanggal_resign}</div>}
                  </div>
                  <div>
                    <label className="form-label small">Catatan Alasan Resign (opsional)</label>
                    <textarea className={`form-control ${resignForm.errors.alasan_resign ? 'is-invalid' : ''}`} rows="3" maxLength={1000} value={resignForm.data.alasan_resign} onChange={(e) => resignForm.setData('alasan_resign', e.target.value)} placeholder="Contoh: pindah domisili / selesai kontrak" />
                    {resignForm.errors.alasan_resign && <div className="invalid-feedback">{resignForm.errors.alasan_resign}</div>}
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setResignTarget(null)}>Batal</button>
                  <button type="submit" className="btn btn-danger" disabled={resignForm.processing}>{resignForm.processing ? 'Menyimpan...' : 'Nonaktifkan & Simpan'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
