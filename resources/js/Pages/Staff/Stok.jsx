import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

function InlineForm({ children }) {
  return <div className="border rounded p-3 bg-light mb-3">{children}</div>;
}

export default function Stok({ staf, kategori, kuah, meja }) {
  const readOnly = staf?.role === 'pemilik';
  const [editKat, setEditKat] = useState(null);
  const [editMenu, setEditMenu] = useState(null);
  const [editKuah, setEditKuah] = useState(null);
  const [editMeja, setEditMeja] = useState(null);

  const katForm = useForm({ nama: '', urutan: 0 });
  const menuForm = useForm({ id_kategori: kategori[0]?.id || '', nama: '', harga_satuan: 0, aktif: true });
  const kuahForm = useForm({ nama: '', harga: 0, aktif: true });
  const mejaForm = useForm({ nomor_meja: '', aktif: true });

  const submitAdd = (form, url, resetExtra = {}) => (e) => {
    e.preventDefault();
    form.post(url, { preserveScroll: true, onSuccess: () => form.reset(...Object.keys(resetExtra).length ? Object.keys(resetExtra) : []) });
  };

  const saveKat = (k) => router.put(`/stok/kategori/${k.id}`, { nama: k.nama, urutan: k.urutan }, { preserveScroll: true, onSuccess: () => setEditKat(null) });
  const saveMenu = (m) => router.put(`/stok/menu/${m.id}`, { id_kategori: m.id_kategori, nama: m.nama, harga_satuan: m.harga, aktif: m.aktif ? 1 : 0 }, { preserveScroll: true, onSuccess: () => setEditMenu(null) });
  const saveKuah = (k) => router.put(`/stok/kuah/${k.id}`, { nama: k.nama, harga: k.harga, aktif: k.aktif ? 1 : 0 }, { preserveScroll: true, onSuccess: () => setEditKuah(null) });
  const saveMeja = (m) => router.put(`/stok/meja/${m.id}`, { nomor_meja: m.nomor_meja, aktif: m.aktif ? 1 : 0 }, { preserveScroll: true, onSuccess: () => setEditMeja(null) });
  const del = (url, msg) => { if (confirm(msg)) router.delete(url, { preserveScroll: true }); };

  return (
    <StaffLayout title="Manajemen Menu & Stok">
      <Head title="Stok" />
      <div className="text-secondary mb-3">{staf?.nama} · {readOnly ? 'baca saja' : 'kelola data menu, kuah, dan meja'}</div>

      {!readOnly && (
        <InlineForm>
          <h6 className="fw-bold mb-2">Tambah Kategori</h6>
          <form className="row g-2" onSubmit={(e)=>{e.preventDefault(); katForm.post('/stok/kategori', { preserveScroll:true, onSuccess:()=>katForm.reset('nama','urutan') });}}>
            <div className="col-md-5"><input className="form-control" placeholder="Nama kategori" value={katForm.data.nama} onChange={e=>katForm.setData('nama',e.target.value)} required /></div>
            <div className="col-md-3"><input type="number" className="form-control" placeholder="Urutan" value={katForm.data.urutan} onChange={e=>katForm.setData('urutan',e.target.value)} /></div>
            <div className="col-md-2"><button className="btn btn-brand w-100" disabled={katForm.processing}>Tambah</button></div>
          </form>
        </InlineForm>
      )}

      {kategori.map(k => (
        <div key={k.id} className="mb-4">
          <div className="d-flex justify-content-between align-items-center mb-2 gap-2">
            {editKat?.id === k.id ? (
              <div className="d-flex gap-2 flex-grow-1">
                <input className="form-control form-control-sm" value={editKat.nama} onChange={e=>setEditKat({...editKat,nama:e.target.value})} />
                <input type="number" className="form-control form-control-sm" style={{width:90}} value={editKat.urutan} onChange={e=>setEditKat({...editKat,urutan:e.target.value})} />
                <button className="btn btn-sm btn-brand" onClick={()=>saveKat(editKat)}>Simpan</button>
                <button className="btn btn-sm btn-outline-secondary" onClick={()=>setEditKat(null)}>Batal</button>
              </div>
            ) : (
              <>
                <h5 className="fw-bold text-brand mb-0">{k.nama} <small className="text-secondary fs-6">(urutan {k.urutan})</small></h5>
                {!readOnly && <div className="d-flex gap-1">
                  <button className="btn btn-sm btn-outline-secondary" onClick={()=>setEditKat({...k})}>Ubah</button>
                  <button className="btn btn-sm btn-outline-danger" onClick={()=>del(`/stok/kategori/${k.id}`, 'Hapus kategori ini?')}>Hapus</button>
                </div>}
              </>
            )}
          </div>
          <div className="card card-soft"><div className="list-group list-group-flush">
            {k.items.length === 0 ? <div className="list-group-item text-secondary">Belum ada menu.</div> : k.items.map(m => (
              <div key={m.id} className="list-group-item">
                {editMenu?.id === m.id ? (
                  <div className="row g-2 align-items-center">
                    <div className="col-md-3"><select className="form-select form-select-sm" value={editMenu.id_kategori} onChange={e=>setEditMenu({...editMenu,id_kategori:+e.target.value})}>{kategori.map(c=><option key={c.id} value={c.id}>{c.nama}</option>)}</select></div>
                    <div className="col-md-3"><input className="form-control form-control-sm" value={editMenu.nama} onChange={e=>setEditMenu({...editMenu,nama:e.target.value})} /></div>
                    <div className="col-md-2"><input type="number" className="form-control form-control-sm" value={editMenu.harga} onChange={e=>setEditMenu({...editMenu,harga:e.target.value})} /></div>
                    <div className="col-md-2"><label className="form-check small"><input type="checkbox" className="form-check-input" checked={!!editMenu.aktif} onChange={e=>setEditMenu({...editMenu,aktif:e.target.checked})} /> Aktif</label></div>
                    <div className="col-md-2 d-flex gap-1"><button className="btn btn-sm btn-brand" onClick={()=>saveMenu(editMenu)}>Simpan</button><button className="btn btn-sm btn-outline-secondary" onClick={()=>setEditMenu(null)}>Batal</button></div>
                  </div>
                ) : (
                  <div className="d-flex justify-content-between align-items-center gap-2">
                    <div><div className="fw-semibold">{m.nama}</div><div className="small text-secondary">{rp(m.harga)}</div></div>
                    <div className="d-flex gap-1">
                      <button className={`btn btn-sm ${m.aktif ? 'btn-success' : 'btn-outline-secondary'}`} disabled={readOnly} onClick={() => !readOnly && router.post(`/stok/menu/${m.id}/toggle`, {}, { preserveScroll: true })}>{m.aktif ? 'Tersedia' : 'Habis'}</button>
                      {!readOnly && <button className="btn btn-sm btn-outline-secondary" onClick={()=>setEditMenu({...m})}>Ubah</button>}
                      {!readOnly && <button className="btn btn-sm btn-outline-danger" onClick={()=>del(`/stok/menu/${m.id}`, 'Hapus menu ini?')}>Hapus</button>}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div></div>
        </div>
      ))}

      {!readOnly && (
        <InlineForm>
          <h6 className="fw-bold mb-2">Tambah Menu</h6>
          <form className="row g-2" onSubmit={(e)=>{e.preventDefault(); menuForm.post('/stok/menu', { preserveScroll:true, onSuccess:()=>menuForm.reset('nama','harga_satuan') });}}>
            <div className="col-md-3"><select className="form-select" value={menuForm.data.id_kategori} onChange={e=>menuForm.setData('id_kategori',e.target.value)}>{kategori.map(c=><option key={c.id} value={c.id}>{c.nama}</option>)}</select></div>
            <div className="col-md-3"><input className="form-control" placeholder="Nama menu" value={menuForm.data.nama} onChange={e=>menuForm.setData('nama',e.target.value)} required /></div>
            <div className="col-md-2"><input type="number" className="form-control" placeholder="Harga" value={menuForm.data.harga_satuan} onChange={e=>menuForm.setData('harga_satuan',e.target.value)} required /></div>
            <div className="col-md-2"><label className="form-check mt-2"><input type="checkbox" className="form-check-input" checked={menuForm.data.aktif} onChange={e=>menuForm.setData('aktif',e.target.checked)} /> Aktif</label></div>
            <div className="col-md-2"><button className="btn btn-brand w-100" disabled={menuForm.processing}>Tambah</button></div>
          </form>
        </InlineForm>
      )}

      <h5 className="fw-bold text-brand mt-4">Kuah</h5>
      <div className="card card-soft mb-3"><div className="list-group list-group-flush">
        {kuah.map(k => (
          <div key={k.id} className="list-group-item">
            {editKuah?.id === k.id ? (
              <div className="row g-2 align-items-center">
                <div className="col-md-4"><input className="form-control form-control-sm" value={editKuah.nama} onChange={e=>setEditKuah({...editKuah,nama:e.target.value})} /></div>
                <div className="col-md-3"><input type="number" className="form-control form-control-sm" value={editKuah.harga} onChange={e=>setEditKuah({...editKuah,harga:e.target.value})} /></div>
                <div className="col-md-2"><label className="form-check small"><input type="checkbox" className="form-check-input" checked={!!editKuah.aktif} onChange={e=>setEditKuah({...editKuah,aktif:e.target.checked})} /> Aktif</label></div>
                <div className="col-md-3 d-flex gap-1"><button className="btn btn-sm btn-brand" onClick={()=>saveKuah(editKuah)}>Simpan</button><button className="btn btn-sm btn-outline-secondary" onClick={()=>setEditKuah(null)}>Batal</button></div>
              </div>
            ) : (
              <div className="d-flex justify-content-between align-items-center gap-2">
                <div><span className="fw-semibold">{k.nama}</span> <span className="text-secondary small ms-2">{k.harga>0?rp(k.harga):'Gratis'}</span></div>
                <div className="d-flex gap-1">
                  <button className={`btn btn-sm ${k.aktif ? 'btn-success' : 'btn-outline-secondary'}`} disabled={readOnly} onClick={() => !readOnly && router.post(`/stok/kuah/${k.id}/toggle`, {}, { preserveScroll: true })}>{k.aktif ? 'Aktif' : 'Nonaktif'}</button>
                  {!readOnly && <button className="btn btn-sm btn-outline-secondary" onClick={()=>setEditKuah({...k})}>Ubah</button>}
                  {!readOnly && <button className="btn btn-sm btn-outline-danger" onClick={()=>del(`/stok/kuah/${k.id}`, 'Hapus kuah ini?')}>Hapus</button>}
                </div>
              </div>
            )}
          </div>
        ))}
      </div></div>
      {!readOnly && (
        <InlineForm>
          <h6 className="fw-bold mb-2">Tambah Kuah</h6>
          <form className="row g-2" onSubmit={(e)=>{e.preventDefault(); kuahForm.post('/stok/kuah', { preserveScroll:true, onSuccess:()=>kuahForm.reset('nama','harga') });}}>
            <div className="col-md-4"><input className="form-control" placeholder="Nama kuah" value={kuahForm.data.nama} onChange={e=>kuahForm.setData('nama',e.target.value)} required /></div>
            <div className="col-md-3"><input type="number" className="form-control" placeholder="Harga" value={kuahForm.data.harga} onChange={e=>kuahForm.setData('harga',e.target.value)} required /></div>
            <div className="col-md-2"><label className="form-check mt-2"><input type="checkbox" className="form-check-input" checked={kuahForm.data.aktif} onChange={e=>kuahForm.setData('aktif',e.target.checked)} /> Aktif</label></div>
            <div className="col-md-2"><button className="btn btn-brand w-100" disabled={kuahForm.processing}>Tambah</button></div>
          </form>
        </InlineForm>
      )}

      <h5 className="fw-bold text-brand mt-4">Meja</h5>
      <div className="card card-soft mb-3"><div className="list-group list-group-flush">
        {meja.map(m => (
          <div key={m.id} className="list-group-item">
            {editMeja?.id === m.id ? (
              <div className="row g-2 align-items-center">
                <div className="col-md-3"><input type="number" className="form-control form-control-sm" value={editMeja.nomor_meja} onChange={e=>setEditMeja({...editMeja,nomor_meja:e.target.value})} /></div>
                <div className="col-md-2"><label className="form-check small"><input type="checkbox" className="form-check-input" checked={!!editMeja.aktif} onChange={e=>setEditMeja({...editMeja,aktif:e.target.checked})} /> Aktif</label></div>
                <div className="col-md-3 d-flex gap-1"><button className="btn btn-sm btn-brand" onClick={()=>saveMeja(editMeja)}>Simpan</button><button className="btn btn-sm btn-outline-secondary" onClick={()=>setEditMeja(null)}>Batal</button></div>
              </div>
            ) : (
              <div className="d-flex justify-content-between align-items-center gap-2">
                <div><span className="fw-semibold">Meja {m.nomor_meja}</span> <span className={`badge ${m.aktif?'text-bg-success':'text-bg-secondary'} ms-2`}>{m.aktif?'Aktif':'Nonaktif'}</span></div>
                <div className="d-flex gap-1">
                  <button className={`btn btn-sm ${m.aktif ? 'btn-success' : 'btn-outline-secondary'}`} disabled={readOnly} onClick={() => !readOnly && router.post(`/stok/meja/${m.id}/toggle`, {}, { preserveScroll: true })}>{m.aktif ? 'Aktif' : 'Nonaktif'}</button>
                  {!readOnly && <button className="btn btn-sm btn-outline-secondary" onClick={()=>setEditMeja({...m})}>Ubah</button>}
                  {!readOnly && <button className="btn btn-sm btn-outline-danger" onClick={()=>del(`/stok/meja/${m.id}`, 'Hapus meja ini?')}>Hapus</button>}
                </div>
              </div>
            )}
          </div>
        ))}
      </div></div>
      {!readOnly && (
        <InlineForm>
          <h6 className="fw-bold mb-2">Tambah Meja</h6>
          <form className="row g-2" onSubmit={(e)=>{e.preventDefault(); mejaForm.post('/stok/meja', { preserveScroll:true, onSuccess:()=>mejaForm.reset('nomor_meja') });}}>
            <div className="col-md-3"><input type="number" className="form-control" placeholder="Nomor meja" value={mejaForm.data.nomor_meja} onChange={e=>mejaForm.setData('nomor_meja',e.target.value)} required /></div>
            <div className="col-md-2"><label className="form-check mt-2"><input type="checkbox" className="form-check-input" checked={mejaForm.data.aktif} onChange={e=>mejaForm.setData('aktif',e.target.checked)} /> Aktif</label></div>
            <div className="col-md-2"><button className="btn btn-brand w-100" disabled={mejaForm.processing}>Tambah</button></div>
          </form>
        </InlineForm>
      )}
    </StaffLayout>
  );
}
