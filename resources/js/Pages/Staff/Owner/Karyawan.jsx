import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import StaffLayout from '../../../Layouts/StaffLayout';

const emptyKaryawan = { kode_karyawan: '', nama: '', kontak: '', bagian_id: '', role: 'kasir', username: '', password: '', password_confirmation: '', aktif: true };

export default function Karyawan({ staf, bagian = [], karyawan = [] }) {
  const [editBagian, setEditBagian] = useState(null);
  const [editKaryawan, setEditKaryawan] = useState(null);
  const [resetFor, setResetFor] = useState(null);

  const bagianForm = useForm({ nama: '', aktif: true });
  const bagianEditForm = useForm({ nama: '', aktif: true });
  const kForm = useForm({ ...emptyKaryawan });
  const kEditForm = useForm({ ...emptyKaryawan });
  const resetForm = useForm({ password: '', password_confirmation: '' });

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

  const submitKaryawan = (e) => {
    e.preventDefault();
    kForm.post('/owner/karyawan', { preserveScroll: true, onSuccess: () => kForm.reset() });
  };
  const startEditKaryawan = (k) => {
    setEditKaryawan(k.key);
    kEditForm.setData({ kode_karyawan: k.kode_karyawan || '', nama: k.nama || '', kontak: k.kontak || '', bagian_id: k.bagian_id || '', role: k.role || 'kasir', username: k.username || '', password: '', password_confirmation: '', aktif: !!k.aktif });
  };
  const submitEditKaryawan = (e) => {
    e.preventDefault();
    if (!editKaryawan) return;
    const k = karyawan.find((x) => x.key === editKaryawan);
    if (!k) return;
    kEditForm.post(`/owner/karyawan/${k.table}/${k.id}`, { preserveScroll: true, onSuccess: () => setEditKaryawan(null) });
  };
  const toggleKaryawan = (k) => {
    const aksi = k.aktif ? 'nonaktifkan' : 'aktifkan';
    if (confirm(`${aksi.charAt(0).toUpperCase() + aksi.slice(1)} karyawan "${k.nama}"?`)) {
      router.post(`/owner/karyawan/${k.table}/${k.id}/toggle`, {}, { preserveScroll: true });
    }
  };
  const submitReset = (e) => {
    e.preventDefault();
    if (!resetFor) return;
    resetForm.post(`/owner/karyawan/${resetFor.table}/${resetFor.id}/reset-password`, { preserveScroll: true, onSuccess: () => { resetForm.reset(); setResetFor(null); } });
  };

  return (
    <StaffLayout title="Karyawan & Bagian" breadcrumb={[{ label: 'Dasbor', href: '/kasir' }, { label: 'Karyawan & Bagian' }]}>
      <Head title="Karyawan & Bagian" />
      <div className="sb-page-sub">
        <span className="sb-page-sub-item"><i className="bi bi-people" aria-hidden="true"></i>Kelola bagian/departemen dan akun karyawan.</span>
        <span className="sb-page-sub-item sb-page-sub-muted"><i className="bi bi-shield-lock" aria-hidden="true"></i>Khusus pemilik</span>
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
              <form onSubmit={editKaryawan ? submitEditKaryawan : submitKaryawan}>
                <div className="row g-2">
                  <div className="col-md-3"><label className="form-label small">Kode (opsional)</label><input className="form-control form-control-sm" value={(editKaryawan ? kEditForm : kForm).data.kode_karyawan} onChange={(e) => (editKaryawan ? kEditForm : kForm).setData('kode_karyawan', e.target.value)} />{(editKaryawan ? kEditForm : kForm).errors.kode_karyawan && <div className="text-danger small">{(editKaryawan ? kEditForm : kForm).errors.kode_karyawan}</div>}</div>
                  <div className="col-md-5"><label className="form-label small">Nama</label><input className="form-control form-control-sm" value={(editKaryawan ? kEditForm : kForm).data.nama} onChange={(e) => (editKaryawan ? kEditForm : kForm).setData('nama', e.target.value)} required />{(editKaryawan ? kEditForm : kForm).errors.nama && <div className="text-danger small">{(editKaryawan ? kEditForm : kForm).errors.nama}</div>}</div>
                  <div className="col-md-4"><label className="form-label small">Kontak</label><input className="form-control form-control-sm" value={(editKaryawan ? kEditForm : kForm).data.kontak} onChange={(e) => (editKaryawan ? kEditForm : kForm).setData('kontak', e.target.value)} /></div>
                  <div className="col-md-4"><label className="form-label small">Bagian</label><select className="form-select form-select-sm" value={(editKaryawan ? kEditForm : kForm).data.bagian_id} onChange={(e) => (editKaryawan ? kEditForm : kForm).setData('bagian_id', e.target.value)}><option value="">- Pilih bagian -</option>{bagian.map((b) => <option key={b.id} value={b.id}>{b.nama}{!b.aktif ? ' (nonaktif)' : ''}</option>)}</select></div>
                  <div className="col-md-4"><label className="form-label small">Role / Akses</label><select className="form-select form-select-sm" value={(editKaryawan ? kEditForm : kForm).data.role} onChange={(e) => (editKaryawan ? kEditForm : kForm).setData('role', e.target.value)}><option value="kasir">Kasir</option><option value="admin">Admin</option><option value="pemilik">Pemilik</option></select>{(editKaryawan ? kEditForm : kForm).errors.role && <div className="text-danger small">{(editKaryawan ? kEditForm : kForm).errors.role}</div>}</div>
                  <div className="col-md-4"><label className="form-label small">Username</label><input className="form-control form-control-sm" value={(editKaryawan ? kEditForm : kForm).data.username} onChange={(e) => (editKaryawan ? kEditForm : kForm).setData('username', e.target.value)} required />{(editKaryawan ? kEditForm : kForm).errors.username && <div className="text-danger small">{(editKaryawan ? kEditForm : kForm).errors.username}</div>}</div>
                  <div className="col-md-4"><label className="form-label small">{editKaryawan ? 'Password baru (opsional)' : 'Password'}</label><input type="password" className="form-control form-control-sm" value={(editKaryawan ? kEditForm : kForm).data.password} onChange={(e) => (editKaryawan ? kEditForm : kForm).setData('password', e.target.value)} {...(editKaryawan ? {} : { required: true })} />{(editKaryawan ? kEditForm : kForm).errors.password && <div className="text-danger small">{(editKaryawan ? kEditForm : kForm).errors.password}</div>}</div>
                  <div className="col-md-4"><label className="form-label small">Konfirmasi password</label><input type="password" className="form-control form-control-sm" value={(editKaryawan ? kEditForm : kForm).data.password_confirmation} onChange={(e) => (editKaryawan ? kEditForm : kForm).setData('password_confirmation', e.target.value)} /></div>
                  <div className="col-md-4 d-flex align-items-end"><label className="form-check small mb-2"><input className="form-check-input" type="checkbox" checked={!!(editKaryawan ? kEditForm : kForm).data.aktif} onChange={(e) => (editKaryawan ? kEditForm : kForm).setData('aktif', e.target.checked)} /> <span className="form-check-label">Akun aktif</span></label></div>
                </div>
                <div className="d-flex gap-2 mt-3">
                  <button className="btn btn-brand btn-sm" disabled={(editKaryawan ? kEditForm : kForm).processing}>{editKaryawan ? 'Simpan Perubahan' : 'Tambah Karyawan'}</button>
                  {editKaryawan && <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => { setEditKaryawan(null); kEditForm.reset(); }}>Batal Edit</button>}
                </div>
              </form>
            </div>
          </div>

          <div className="card sb-panel">
            <div className="card-header sb-panel-header"><div className="sb-panel-title"><i className="bi bi-people" aria-hidden="true"></i><span>Daftar Karyawan</span></div><div className="sb-panel-meta"><span className="sb-panel-count">{karyawan.length} akun</span></div></div>
            <div className="card-body sb-panel-body">
              <div className="table-responsive">
                <table className="table table-bordered table-hover align-middle sb-table mb-0">
                  <thead><tr><th>Nama</th><th>Bagian</th><th>Role</th><th>Username</th><th>Status</th><th className="text-end">Aksi</th></tr></thead>
                  <tbody>
                    {karyawan.length === 0 ? <tr><td colSpan="6" className="text-center text-secondary py-4">Belum ada data karyawan.</td></tr> : karyawan.map((k) => (
                      <tr key={k.key}>
                        <td><div className="fw-semibold">{k.nama}</div><div className="small text-secondary">{k.kode_karyawan || 'Tanpa kode'}{k.kontak ? ` · ${k.kontak}` : ''}</div></td>
                        <td>{k.bagian_nama || <span className="text-secondary">-</span>}</td>
                        <td><span className={`badge text-bg-${k.role === 'pemilik' ? 'dark' : k.role === 'kasir' ? 'primary' : 'secondary'}`}>{k.role}</span></td>
                        <td><code>{k.username}</code></td>
                        <td>{k.aktif ? <span className="badge text-bg-success">Aktif</span> : <span className="badge text-bg-secondary">Nonaktif</span>}</td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1 flex-wrap justify-content-end">
                            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => startEditKaryawan(k)}>Edit</button>
                            <button type="button" className="btn btn-outline-warning btn-sm" onClick={() => { setResetFor(k); resetForm.reset(); }}>Reset PW</button>
                            <button type="button" className={`btn btn-sm ${k.aktif ? 'btn-outline-danger' : 'btn-outline-success'}`} onClick={() => toggleKaryawan(k)}>{k.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="small text-secondary mt-2">Catatan: karyawan nonaktif tidak bisa login. Riwayat transaksi/persetujuan lama tetap aman karena nama persetujuan disimpan sebagai snapshot.</div>
            </div>
          </div>
        </div>
      </div>

      {resetFor && (
        <div className="kasir-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setResetFor(null); }}>
          <div className="kasir-modal" style={{ maxWidth: 460 }} role="dialog" aria-modal="true">
            <div className="kasir-modal-head">
              <div><span className="kasir-modal-eyebrow"><i className="bi bi-key" aria-hidden="true"></i> Reset Password</span><h3 className="mb-0">{resetFor.nama}</h3></div>
              <button type="button" className="kasir-modal-close" onClick={() => setResetFor(null)} aria-label="Tutup"><i className="bi bi-x-lg"></i></button>
            </div>
            <form onSubmit={submitReset}>
              <div className="kasir-modal-body">
                <div className="mb-2"><label className="form-label small">Password baru</label><input type="password" className="form-control" value={resetForm.data.password} onChange={(e) => resetForm.setData('password', e.target.value)} required />{resetForm.errors.password && <div className="text-danger small">{resetForm.errors.password}</div>}</div>
                <div><label className="form-label small">Konfirmasi password baru</label><input type="password" className="form-control" value={resetForm.data.password_confirmation} onChange={(e) => resetForm.setData('password_confirmation', e.target.value)} required /></div>
              </div>
              <div className="kasir-modal-foot">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setResetFor(null)}>Batal</button>
                <button className="btn btn-brand" disabled={resetForm.processing}>Simpan Password</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
