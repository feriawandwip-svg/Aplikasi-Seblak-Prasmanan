import { Head, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import StaffLayout from '../../../Layouts/StaffLayout';

const hariIni = () => new Date().toLocaleDateString('en-CA');
const emptyKaryawan = {
  kode_karyawan: '', nama: '', kontak: '', alamat: '', catatan: '',
  tanggal_masuk: hariIni(), bagian_id: '', username: '', aktif: true,
};
const isKasirBagian = (bagianList, bagianId) => {
  if (!bagianId) return false;
  const b = bagianList.find((item) => String(item.id) === String(bagianId));
  return !!b && String(b.nama || '').trim().toLowerCase() === 'kasir';
};

export default function Karyawan({ staf, bagian = [], karyawan = [], kata_sandi_awal = '12345678' }) {
  const [editBagian, setEditBagian] = useState(null);
  const [editKaryawan, setEditKaryawan] = useState(null);

  const bagianForm = useForm({ nama: '', aktif: true });
  const bagianEditForm = useForm({ nama: '', aktif: true });
  const kForm = useForm({ ...emptyKaryawan });
  const kEditForm = useForm({ ...emptyKaryawan });
  const isKasirCreate = isKasirBagian(bagian, kForm.data.bagian_id);
  const isKasirEdit = isKasirBagian(bagian, kEditForm.data.bagian_id);

  // Kosongkan username saat bagian bukan Kasir agar tidak terkirim/tersisa.
  useEffect(() => {
    if (!isKasirCreate && kForm.data.username !== '') kForm.setData('username', '');
  }, [isKasirCreate]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isKasirEdit && kEditForm.data.username !== '') kEditForm.setData('username', '');
  }, [isKasirEdit]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitBagian = (e) => {
    e.preventDefault();
    bagianForm.post('/owner/bagian', { preserveScroll: true, onSuccess: () => bagianForm.reset() });
  };
  const startEditBagian = (b) => { setEditBagian(b.id); bagianEditForm.setData({ nama: b.nama, aktif: !!b.aktif }); };
  const submitEditBagian = (e) => {
    e.preventDefault();
    if (!editBagian) return;
    bagianEditForm.post(`/owner/bagian/${editBagian}`, { preserveScroll: true, onSuccess: () => setEditBagian(null) });
  };
  const hapusBagian = (b) => { if (confirm(`Hapus bagian "${b.nama}"?`)) router.post(`/owner/bagian/${b.id}/delete`, {}, { preserveScroll: true }); };

  const activeForm = editKaryawan ? kEditForm : kForm;
  const activeIsKasir = editKaryawan ? isKasirEdit : isKasirCreate;
  const submitKaryawan = (e) => {
    e.preventDefault();
    if (editKaryawan) {
      const k = karyawan.find((x) => x.key === editKaryawan);
      if (!k) return;
      kEditForm.transform((data) => {
        const kasir = isKasirBagian(bagian, data.bagian_id);
        return { ...data, username: kasir ? data.username : '' };
      });
      kEditForm.post(`/owner/karyawan/${k.table}/${k.id}`, { preserveScroll: true, onSuccess: () => setEditKaryawan(null) });
    } else {
      kForm.transform((data) => {
        const kasir = isKasirBagian(bagian, data.bagian_id);
        return { ...data, username: kasir ? data.username : '' };
      });
      kForm.post('/owner/karyawan', { preserveScroll: true, onSuccess: () => kForm.reset() });
    }
  };
  const startEditKaryawan = (k) => {
    setEditKaryawan(k.key);
    kEditForm.setData({
      kode_karyawan: k.kode_karyawan || '',
      nama: k.nama || '',
      kontak: k.kontak || '',
      alamat: k.alamat || '',
      catatan: k.catatan || '',
      tanggal_masuk: k.tanggal_masuk || hariIni(),
      bagian_id: k.bagian_id || '',
      username: k.username || '',
      aktif: !!k.aktif,
    });
  };
  const batalEdit = () => { setEditKaryawan(null); kEditForm.reset(); };
  const hapusKaryawan = (k) => {
    const msg = k.username
      ? `Hapus karyawan "${k.nama}" beserta akun login kasirnya?`
      : `Hapus karyawan "${k.nama}"?`;
    if (confirm(msg)) {
      router.delete(`/owner/karyawan/${k.table}/${k.id}`, { preserveScroll: true, onSuccess: () => { if (editKaryawan === k.key) batalEdit(); } });
    }
  };
  const toggleKaryawan = (k) => {
    if (!k.username) return;
    const aksi = k.aktif ? 'nonaktifkan' : 'aktifkan';
    if (confirm(`${aksi.charAt(0).toUpperCase() + aksi.slice(1)} akun login kasir "${k.nama}"?`)) {
      router.post(`/owner/karyawan/${k.table}/${k.id}/toggle`, {}, { preserveScroll: true });
    }
  };

  return (
    <StaffLayout title="Manajemen Karyawan" breadcrumb={[{ label: 'Dasbor', href: '/kasir' }, { label: 'Manajemen Karyawan' }]}>
      <Head title="Manajemen Karyawan" />
      <div className="sb-page-sub">
        <span className="sb-page-sub-item"><i className="bi bi-people" aria-hidden="true"></i>Kelola data karyawan, bagian kerja, dan akun login Kasir.</span>
        <span className="sb-page-sub-item sb-page-sub-muted"><i className="bi bi-shield-lock" aria-hidden="true"></i>Khusus admin</span>
      </div>
      <div className="alert alert-info sb-alert" role="note">
        <i className="bi bi-info-circle me-2" aria-hidden="true"></i>
        Hanya bagian <strong>Kasir</strong> yang mendapat akun login (username wajib) dengan kata sandi awal <code>{kata_sandi_awal}</code>.
        Bagian non-kasir (Dapur/Pelayan/dll.) tidak memerlukan akun login. Admin tidak dapat mengubah atau mereset kata sandi karyawan; perubahan dilakukan sendiri melalui menu <strong>Ubah Kata Sandi</strong>.
      </div>

      <div className="row g-3">
        <div className="col-xl-4">
          <div className="card sb-panel h-100">
            <div className="card-header sb-panel-header"><div className="sb-panel-title"><i className="bi bi-diagram-3" aria-hidden="true"></i><span>Bagian / Departemen</span></div></div>
            <div className="card-body sb-panel-body">
              <form onSubmit={submitBagian} className="mb-3">
                <label className="form-label small fw-semibold">Tambah bagian</label>
                <div className="d-flex gap-2">
                  <input className="form-control form-control-sm" placeholder="Nama bagian" value={bagianForm.data.nama} onChange={(e) => bagianForm.setData('nama', e.target.value)} required />
                  <button className="btn btn-brand btn-sm" disabled={bagianForm.processing}>Tambah</button>
                </div>
                {bagianForm.errors.nama && <div className="text-danger small mt-1">{bagianForm.errors.nama}</div>}
              </form>

              <div className="table-responsive">
                <table className="table table-sm table-bordered align-middle mb-0">
                  <thead><tr><th>Nama</th><th>Status</th><th className="text-end">Aksi</th></tr></thead>
                  <tbody>
                    {bagian.length === 0 ? <tr><td colSpan="3" className="text-center text-secondary small py-3">Belum ada bagian.</td></tr> : bagian.map((b) => (
                      <tr key={b.id}>
                        <td>
                          {editBagian === b.id ? (
                            <form onSubmit={submitEditBagian} className="d-flex gap-2">
                              <input className="form-control form-control-sm" value={bagianEditForm.data.nama} onChange={(e) => bagianEditForm.setData('nama', e.target.value)} required />
                              <label className="small d-inline-flex align-items-center gap-1"><input type="checkbox" checked={!!bagianEditForm.data.aktif} onChange={(e) => bagianEditForm.setData('aktif', e.target.checked)} />Aktif</label>
                              <button className="btn btn-brand btn-sm" disabled={bagianEditForm.processing}>Simpan</button>
                              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setEditBagian(null)}>Batal</button>
                            </form>
                          ) : (<><div className="fw-semibold">{b.nama}</div><div className="small text-secondary">{b.jumlah_karyawan} karyawan</div></>)}
                        </td>
                        <td>{b.aktif ? <span className="badge text-bg-success">Aktif</span> : <span className="badge text-bg-secondary">Nonaktif</span>}</td>
                        <td className="text-end">
                          {editBagian !== b.id && (
                            <div className="d-inline-flex gap-1">
                              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => startEditBagian(b)}>Edit</button>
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
            <div className="card-header sb-panel-header"><div className="sb-panel-title"><i className="bi bi-person-plus" aria-hidden="true"></i><span>{editKaryawan ? 'Edit Karyawan' : 'Tambah Karyawan'}</span></div></div>
            <div className="card-body sb-panel-body">
              <form onSubmit={submitKaryawan}>
                <div className="row g-2">
                  <div className="col-md-6">
                    <label className="form-label small">Nama Lengkap <span className="text-danger">*</span></label>
                    <input className={`form-control form-control-sm ${activeForm.errors.nama ? 'is-invalid' : ''}`} value={activeForm.data.nama} onChange={(e) => activeForm.setData('nama', e.target.value)} required />
                    {activeForm.errors.nama && <div className="text-danger small">{activeForm.errors.nama}</div>}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small">
                      Username Login Kasir {activeIsKasir && <span className="text-danger">*</span>}
                    </label>
                    <input
                      className={`form-control form-control-sm ${activeForm.errors.username ? 'is-invalid' : ''}`}
                      value={activeForm.data.username}
                      onChange={(e) => activeForm.setData('username', e.target.value)}
                      required={activeIsKasir}
                      disabled={!activeIsKasir}
                      placeholder={activeIsKasir ? 'contoh: kasir2' : 'Tidak diperlukan untuk bagian ini'}
                    />
                    {activeForm.errors.username && <div className="text-danger small">{activeForm.errors.username}</div>}
                    {!activeIsKasir && (
                      <div className="form-text small">Bagian non-kasir tidak memerlukan akun login kasir. Username dikosongkan dan akun login dicabut bila sebelumnya ada.</div>
                    )}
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
                    <label className="form-label small">Alamat / Catatan (opsional)</label>
                    <input className="form-control form-control-sm" value={activeForm.data.alamat} onChange={(e) => activeForm.setData('alamat', e.target.value)} placeholder="Alamat atau catatan data diri" />
                  </div>
                  <div className="col-md-12">
                    <label className="form-label small">Catatan Tambahan (opsional)</label>
                    <input className="form-control form-control-sm" value={activeForm.data.catatan} onChange={(e) => activeForm.setData('catatan', e.target.value)} placeholder="Mis. kontak darurat, keterangan bagian" />
                  </div>
                  <div className="col-md-4 d-flex align-items-end">
                    <div className="mb-2">
                      <label className={`form-check small mb-0 ${!activeIsKasir ? 'text-secondary' : ''}`}>
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={!!activeForm.data.aktif}
                          onChange={(e) => activeForm.setData('aktif', e.target.checked)}
                          disabled={!activeIsKasir}
                        />
                        <span className="form-check-label">{activeIsKasir ? 'Akun login kasir aktif' : 'Akun login kasir (tidak berlaku)'}</span>
                      </label>
                      {!activeIsKasir && <div className="form-text small">Bagian non-kasir tidak punya akun login, sehingga status login kasir tidak digunakan.</div>}
                    </div>
                  </div>
                </div>
                <div className="d-flex gap-2 mt-3">
                  <button className="btn btn-brand btn-sm" disabled={activeForm.processing}>{editKaryawan ? 'Simpan Perubahan' : 'Tambah Karyawan'}</button>
                  {editKaryawan && <button type="button" className="btn btn-outline-secondary btn-sm" onClick={batalEdit}>Batal Edit</button>}
                </div>
              </form>
            </div>
          </div>

          <div className="card sb-panel">
            <div className="card-header sb-panel-header"><div className="sb-panel-title"><i className="bi bi-people" aria-hidden="true"></i><span>Daftar Karyawan</span></div><div className="sb-panel-meta"><span className="sb-panel-count">{karyawan.length} karyawan</span></div></div>
            <div className="card-body sb-panel-body">
              <div className="table-responsive">
                <table className="table table-bordered table-hover align-middle sb-table mb-0">
                  <thead><tr><th>Nama & Kontak</th><th>Bagian</th><th>Tanggal Masuk</th><th>Username</th><th>Status</th><th className="text-end">Aksi</th></tr></thead>
                  <tbody>
                    {karyawan.length === 0 ? <tr><td colSpan="6" className="text-center text-secondary py-4">Belum ada data karyawan.</td></tr> : karyawan.map((k) => (
                      <tr key={k.key}>
                        <td>
                          <div className="fw-semibold">{k.nama}</div>
                          <div className="small text-secondary">{[k.kode_karyawan, k.kontak, k.alamat, k.catatan].filter(Boolean).join(' · ') || (k.username ? 'Karyawan Kasir' : 'Karyawan non-login')}</div>
                        </td>
                        <td>{k.bagian_nama || <span className="text-secondary">-</span>}</td>
                        <td>{k.tanggal_masuk || '-'}</td>
                        <td>{k.username ? <code>{k.username}</code> : <span className="text-secondary">- <span className="badge text-bg-light border ms-1">Non-login</span></span>}</td>
                        <td>
                          {k.username
                            ? (k.aktif ? <span className="badge text-bg-success">Aktif</span> : <span className="badge text-bg-secondary">Nonaktif</span>)
                            : <span className="badge text-bg-light border text-secondary">Non-login</span>}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1 flex-wrap justify-content-end">
                            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => startEditKaryawan(k)}>Edit</button>
                            {k.username ? (
                              <button type="button" className={`btn btn-sm ${k.aktif ? 'btn-outline-danger' : 'btn-outline-success'}`} onClick={() => toggleKaryawan(k)}>{k.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
                            ) : (
                              <span className="btn btn-sm btn-outline-secondary disabled" aria-disabled="true">Non-login</span>
                            )}
                            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => hapusKaryawan(k)}>Hapus</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="small text-secondary mt-2">Catatan: akun login kasir hanya berlaku untuk bagian <strong>Kasir</strong> (username wajib, kata sandi awal <code>{kata_sandi_awal}</code>). Bagian non-kasir tidak memiliki akun login; jika dipindahkan dari Kasir, akun loginnya dicabut otomatis. Riwayat persetujuan lama tetap aman karena nama staf disimpan sebagai snapshot.</div>
            </div>
          </div>
        </div>
      </div>
    </StaffLayout>
  );
}
