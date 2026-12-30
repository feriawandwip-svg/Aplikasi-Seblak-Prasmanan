import { Head, router, useForm } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';
import ToppingName from '../../Components/ToppingName';
import { beriTahuKatalogBerubah } from '../../config/katalog';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

function StatusBadge({ aktif }) {
  return (
    <span className={`stok-status ${aktif ? 'is-on' : 'is-off'}`}>
      <i className={`bi ${aktif ? 'bi-check-circle-fill' : 'bi-dash-circle-fill'}`} aria-hidden="true"></i>
      {aktif ? 'Tersedia' : 'Tidak tersedia'}
    </span>
  );
}

function FotoKartu({ src, nama }) {
  return (
    <div className="stok-photo">
      {src ? (
        <img src={src} alt={nama} loading="lazy" />
      ) : (
        <div className="stok-photo-empty">
          <i className="bi bi-image" aria-hidden="true"></i>
          <span>Belum ada foto</span>
        </div>
      )}
    </div>
  );
}

function TambahMenuModal({ form, kategori, onClose, onSubmit, fotoPreview, onPilihFoto }) {
  const [fileKey, setFileKey] = useState(0);

  return (
    <div
      className="stok-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="stok-modal" role="dialog" aria-modal="true" aria-labelledby="stok-menu-modal-title">
        <div className="stok-modal-head">
          <div>
            <span className="stok-modal-eyebrow">
              <i className="bi bi-plus-circle" aria-hidden="true"></i> Menu Baru
            </span>
            <h3 id="stok-menu-modal-title" className="mb-0">Tambah Menu</h3>
          </div>
          <button type="button" className="stok-modal-close" aria-label="Tutup formulir tambah menu" onClick={onClose}>
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <form id="form-tambah-menu" className="stok-modal-body" onSubmit={onSubmit}>
          <div className="stok-modal-grid">
            <div className="stok-modal-field is-full">
              <label className="stok-modal-label" htmlFor="menu-nama">Nama Menu</label>
              <input
                id="menu-nama"
                autoFocus
                className={`form-control${form.errors.nama ? ' is-invalid' : ''}`}
                placeholder="Mis. Kerupuk Mawar"
                value={form.data.nama}
                onChange={(e) => form.setData('nama', e.target.value)}
                required
              />
              {form.errors.nama && <div className="stok-modal-error">{form.errors.nama}</div>}
            </div>

            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="menu-kategori">Kategori</label>
              <select
                id="menu-kategori"
                className={`form-select${form.errors.id_kategori ? ' is-invalid' : ''}`}
                value={form.data.id_kategori}
                onChange={(e) => form.setData('id_kategori', e.target.value)}
                required
              >
                {kategori.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
              </select>
              {form.errors.id_kategori && <div className="stok-modal-error">{form.errors.id_kategori}</div>}
            </div>

            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="menu-harga">Harga</label>
              <div className="input-group">
                <span className="input-group-text">Rp</span>
                <input
                  id="menu-harga"
                  type="number"
                  min="0"
                  className={`form-control${form.errors.harga_satuan ? ' is-invalid' : ''}`}
                  placeholder="0"
                  value={form.data.harga_satuan}
                  onChange={(e) => form.setData('harga_satuan', e.target.value)}
                  required
                />
              </div>
              {form.errors.harga_satuan && <div className="stok-modal-error">{form.errors.harga_satuan}</div>}
            </div>

            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="menu-satuan">Satuan</label>
              <input
                id="menu-satuan"
                list="stok-satuan-opsi"
                className={`form-control${form.errors.satuan ? ' is-invalid' : ''}`}
                placeholder="porsi"
                value={form.data.satuan}
                onChange={(e) => form.setData('satuan', e.target.value)}
              />
              <datalist id="stok-satuan-opsi">
                <option value="porsi" />
                <option value="porsi kecil" />
                <option value="bungkus" />
                <option value="pcs" />
              </datalist>
              {form.errors.satuan && <div className="stok-modal-error">{form.errors.satuan}</div>}
            </div>

            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="menu-stok">Stok Awal</label>
              <input
                id="menu-stok"
                type="number"
                min="0"
                step="1"
                className={`form-control${form.errors.stok ? ' is-invalid' : ''}`}
                placeholder="mis. 20"
                value={form.data.stok}
                onChange={(e) => form.setData('stok', e.target.value)}
              />
              <div className="stok-modal-hint">
                Status <strong>Tersedia</strong> mengikuti stok otomatis: 0 = tidak tersedia,
                kosongkan bila stok tidak dibatasi.
              </div>
              {form.errors.stok && <div className="stok-modal-error">{form.errors.stok}</div>}
            </div>

            <div className="stok-modal-field is-full">
              <label className="stok-modal-label" htmlFor="menu-foto">
                Foto Menu <span className="stok-modal-optional">(opsional)</span>
              </label>
              <div className="stok-upload">
                <div className={`stok-upload-preview${fotoPreview ? ' has-file' : ''}`}>
                  {fotoPreview ? (
                    <img src={fotoPreview} alt="Pratinjau foto menu" />
                  ) : (
                    <div className="stok-upload-empty">
                      <i className="bi bi-image" aria-hidden="true"></i>
                      <span>Belum ada foto</span>
                    </div>
                  )}
                </div>
                <div className="stok-upload-body">
                  <input
                    key={fileKey}
                    id="menu-foto"
                    type="file"
                    className={`form-control${form.errors.foto ? ' is-invalid' : ''}`}
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => onPilihFoto(e.target.files?.[0] || null)}
                  />
                  <div className="stok-modal-hint">JPG, PNG, WEBP · maks 2 MB. Tanpa foto, kartu memakai placeholder netral.</div>
                  {form.errors.foto && <div className="stok-modal-error">{form.errors.foto}</div>}
                  {fotoPreview && (
                    <button
                      type="button"
                      className="stok-upload-clear"
                      onClick={() => { onPilihFoto(null); setFileKey((k) => k + 1); }}
                    >
                      <i className="bi bi-x-circle" aria-hidden="true"></i> Hapus pilihan foto
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>

        <div className="stok-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={form.processing}>
            Batal
          </button>
          <button type="submit" form="form-tambah-menu" className="btn btn-brand" disabled={form.processing}>
            {form.processing ? 'Menyimpan…' : 'Simpan Menu'}
          </button>
        </div>
      </div>
    </div>
  );
}

function MenuEditor({ editMenu, setEditMenu, kategori, saveMenu }) {
  return (
    <div className="stok-editor">
      <label className="form-label small fw-semibold">Nama menu</label>
      <input
        className="form-control form-control-sm mb-2"
        value={editMenu.nama}
        onChange={(e) => setEditMenu({ ...editMenu, nama: e.target.value })}
      />
      <div className="row g-2 mb-2">
        <div className="col-6">
          <label className="form-label small fw-semibold">Kategori</label>
          <select
            className="form-select form-select-sm"
            value={editMenu.id_kategori}
            onChange={(e) => setEditMenu({ ...editMenu, id_kategori: +e.target.value })}
          >
            {kategori.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
          </select>
        </div>
        <div className="col-3">
          <label className="form-label small fw-semibold">Harga</label>
          <input
            type="number"
            className="form-control form-control-sm"
            value={editMenu.harga}
            onChange={(e) => setEditMenu({ ...editMenu, harga: e.target.value })}
          />
        </div>
        <div className="col-3">
          <label className="form-label small fw-semibold">Satuan</label>
          <input
            className="form-control form-control-sm"
            value={editMenu.satuan || ''}
            placeholder="porsi"
            onChange={(e) => setEditMenu({ ...editMenu, satuan: e.target.value })}
          />
        </div>
      </div>
      <div className="row g-2 mb-2">
        <div className="col-4">
          <label className="form-label small fw-semibold">Stok</label>
          <input
            type="number"
            min="0"
            step="1"
            className="form-control form-control-sm"
            placeholder="Tanpa batas"
            value={editMenu.stok ?? ''}
            onChange={(e) => setEditMenu({ ...editMenu, stok: e.target.value })}
          />
        </div>
        <div className="col-8 d-flex align-items-end">
          <div className="stok-editor-hint">0 = tidak tersedia · kosong = tanpa batas</div>
        </div>
      </div>
      <label className="form-label small fw-semibold">Ganti foto (JPG, PNG, WEBP · maks 2 MB)</label>
      <input
        type="file"
        className="form-control form-control-sm mb-2"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0] || null;
          setEditMenu({ ...editMenu, fotoFile: file, preview: file ? URL.createObjectURL(file) : null });
        }}
      />
      <div className="d-flex gap-2">
        <button type="button" className="btn btn-sm btn-brand" onClick={saveMenu}>Simpan</button>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditMenu(null)}>Batal</button>
      </div>
    </div>
  );
}

function ReorderKategoriModal({ list, onClose, onMove, onDragStart, onDragOver, onDrop, onSave, saving }) {
  return (
    <div
      className="stok-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <div className="stok-modal" role="dialog" aria-modal="true" aria-labelledby="stok-reorder-title" style={{ maxWidth: 760 }}>
        <div className="stok-modal-head">
          <div>
            <span className="stok-modal-eyebrow">
              <i className="bi bi-arrow-down-up" aria-hidden="true"></i> Urutan Kategori
            </span>
            <h3 id="stok-reorder-title" className="mb-0">Atur Urutan Kategori</h3>
            <div className="small text-secondary mt-1">Geser dengan handle, atau gunakan tombol naik/turun. Urutan ini dipakai di /stok dan halaman menu pelanggan.</div>
          </div>
          <button type="button" className="stok-modal-close" aria-label="Tutup" onClick={onClose} disabled={saving}>
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <div className="stok-modal-body">
          {list.length === 0 ? (
            <div className="stok-empty">Belum ada kategori.</div>
          ) : (
            <div className="list-group">
              {list.map((k, index) => (
                <div
                  key={k.id}
                  className="list-group-item d-flex align-items-center gap-2 gap-md-3 py-2"
                  draggable={!saving}
                  onDragStart={(e) => onDragStart(e, index)}
                  onDragOver={(e) => onDragOver(e, index)}
                  onDrop={(e) => onDrop(e, index)}
                  onDragEnd={() => { dragIndexRef.current = null; }}
                  style={{ cursor: saving ? 'default' : 'grab' }}
                >
                  <span className="text-secondary" title="Geser untuk mengubah urutan" style={{ width: 20, textAlign: 'center' }}>
                    <i className="bi bi-grip-vertical" aria-hidden="true"></i>
                  </span>
                  <span className="badge text-bg-light border" style={{ minWidth: 34 }}>{index + 1}</span>
                  <div className="flex-grow-1 min-w-0">
                    <div className="fw-semibold text-truncate">{k.nama}</div>
                    <div className="small text-secondary">{k.items.length} menu</div>
                  </div>
                  <div className="d-inline-flex gap-1">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => onMove(index, -1)}
                      disabled={saving || index === 0}
                      aria-label={`Naikkan ${k.nama}`}
                      title="Naik"
                    >
                      <i className="bi bi-arrow-up" aria-hidden="true"></i>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => onMove(index, 1)}
                      disabled={saving || index === list.length - 1}
                      aria-label={`Turunkan ${k.nama}`}
                      title="Turun"
                    >
                      <i className="bi bi-arrow-down" aria-hidden="true"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="stok-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={saving}>Batal</button>
          <button type="button" className="btn btn-brand" onClick={onSave} disabled={saving || list.length === 0}>
            {saving ? 'Menyimpan...' : 'Simpan Urutan'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Stok({ staf, kategori, meja }) {
  // Peran pemilik sudah disatukan ke admin: seluruh staf memiliki akses penuh.
  const readOnly = false;
  const [showManage, setShowManage] = useState(false);
  const [editKat, setEditKat] = useState(null);
  const [editMenu, setEditMenu] = useState(null);
  const [editMeja, setEditMeja] = useState(null);
  const [activeKat, setActiveKat] = useState('semua');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPreview, setMenuPreview] = useState(null);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [reorderList, setReorderList] = useState([]);
  const [savingReorder, setSavingReorder] = useState(false);
  const dragIndexRef = useRef(null);
  const navRef = useRef(null);

  const totalMenu = useMemo(
    () => kategori.reduce((jumlah, k) => jumlah + k.items.length, 0),
    [kategori],
  );
  const kategoriTampil = activeKat === 'semua'
    ? kategori
    : kategori.filter((k) => k.id === activeKat);
  const kategoriAktif = activeKat === 'semua' ? null : (kategoriTampil[0] || null);

  // Kategori yang dihapus tidak boleh menyisakan tab kosong.
  useEffect(() => {
    if (activeKat !== 'semua' && !kategori.some((k) => k.id === activeKat)) {
      setActiveKat('semua');
    }
  }, [kategori, activeKat]);

  // Setelah kategori dipilih, bawa bar navigasi (dan daftar item di bawahnya)
  // kembali ke layar tanpa perlu menggulir panjang.
  const navPertama = useRef(true);
  useEffect(() => {
    if (navPertama.current) {
      navPertama.current = false;
      return;
    }
    const nav = navRef.current;
    nav?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Pastikan pill aktif terlihat di dalam bar yang bisa digeser.
    const pill = nav?.querySelector('.stok-cat-pill.is-active');
    const scroller = pill?.parentElement;
    if (pill && scroller) {
      const target = pill.offsetLeft - (scroller.clientWidth - pill.offsetWidth) / 2;
      scroller.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
    }
  }, [activeKat]);

  const pilihKategori = (id) => {
    if (id !== 'semua' && editMenu && editMenu.id_kategori !== id) {
      setEditMenu(null);
    }
    setActiveKat(id);
  };

  // Kunci gulir halaman dan dukung tombol Escape saat modal tambah menu terbuka.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  // Modal atur urutan: kunci gulir & Escape (kecuali saat menyimpan).
  useEffect(() => {
    if (!reorderOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape' && !savingReorder) setReorderOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [reorderOpen, savingReorder]);

  // Pratinjau foto memakai object URL; bersihkan saat diganti atau modal ditutup.
  useEffect(() => () => {
    if (menuPreview?.startsWith('blob:')) URL.revokeObjectURL(menuPreview);
  }, [menuPreview]);

  const katForm = useForm({ nama: '', urutan: '' });
  const menuForm = useForm({ id_kategori: kategori[0]?.id || '', nama: '', harga_satuan: '', satuan: 'porsi', stok: '', foto: null });
  const mejaForm = useForm({ nomor_meja: '', aktif: true });

  const bukaTambahMenu = (idKategori) => {
    const target = idKategori ?? (activeKat !== 'semua' ? activeKat : kategori[0]?.id);
    menuForm.clearErrors();
    menuForm.setData({
      id_kategori: target ? String(target) : '',
      nama: '',
      harga_satuan: '',
      satuan: 'porsi',
      stok: '',
      foto: null,
    });
    setMenuPreview(null);
    setMenuOpen(true);
  };

  const tutupTambahMenu = () => {
    setMenuOpen(false);
    menuForm.clearErrors();
    setMenuPreview(null);
  };

  const pilihFotoMenu = (file) => {
    menuForm.setData('foto', file);
    setMenuPreview(file ? URL.createObjectURL(file) : null);
  };

  const submitKat = (e) => {
    e.preventDefault();
    katForm.post('/stok/kategori', {
      preserveScroll: true,
      onSuccess: () => {
        katForm.reset('nama', 'urutan');
        beriTahuKatalogBerubah();
      },
    });
  };
  const submitMenu = (e) => {
    e.preventDefault();
    const targetKat = Number(menuForm.data.id_kategori);
    menuForm.post('/stok/menu', {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        setMenuOpen(false);
        setMenuPreview(null);
        menuForm.reset();
        beriTahuKatalogBerubah();
        // Fokuskan kategori tujuan agar menu baru langsung terlihat.
        if (kategori.some((k) => k.id === targetKat)) {
          setActiveKat(targetKat);
        }
      },
    });
  };
  const submitMeja = (e) => {
    e.preventDefault();
    mejaForm.post('/stok/meja', { preserveScroll: true, onSuccess: () => mejaForm.reset('nomor_meja') });
  };

  const saveKat = () => router.put(
    `/stok/kategori/${editKat.id}`,
    { nama: editKat.nama, urutan: editKat.urutan },
    { preserveScroll: true, onSuccess: () => { setEditKat(null); beriTahuKatalogBerubah(); } },
  );

  const saveMenu = () => {
    const payload = {
      _method: 'put',
      id_kategori: editMenu.id_kategori,
      nama: editMenu.nama,
      harga_satuan: editMenu.harga,
      satuan: editMenu.satuan || 'porsi',
      stok: editMenu.stok ?? '',
    };
    if (editMenu.fotoFile) payload.foto = editMenu.fotoFile;
    router.post(`/stok/menu/${editMenu.id}`, payload, {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => { setEditMenu(null); beriTahuKatalogBerubah(); },
    });
  };

  const saveMeja = () => router.put(`/stok/meja/${editMeja.id}`, { nomor_meja: editMeja.nomor_meja, aktif: editMeja.aktif ? 1 : 0 }, { preserveScroll: true, onSuccess: () => setEditMeja(null) });

  const del = (url, msg) => {
    if (confirm(msg)) router.delete(url, {
      preserveScroll: true,
      onSuccess: () => {
        if (url.startsWith('/stok/kategori/') || url.startsWith('/stok/menu/')) {
          beriTahuKatalogBerubah();
        }
      },
    });
  };

  const bukaTambahKategori = () => {
    setShowManage(true);
    window.setTimeout(() => document.getElementById('form-kategori')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  };

  const bukaAturUrutan = () => {
    setReorderList(kategori.map((k) => ({ id: k.id, nama: k.nama, items: k.items || [] })));
    setReorderOpen(true);
  };
  const tutupAturUrutan = () => { if (!savingReorder) setReorderOpen(false); };
  const pindahUrutan = (index, arah) => {
    setReorderList((list) => {
      const target = index + arah;
      if (target < 0 || target >= list.length) return list;
      const next = list.slice();
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };
  const dragStart = (e, index) => { dragIndexRef.current = index; e.dataTransfer.effectAllowed = 'move'; };
  const dragOver = (e, index) => {
    e.preventDefault();
    const from = dragIndexRef.current;
    if (from === null || from === index) return;
    setReorderList((list) => {
      const next = list.slice();
      const [item] = next.splice(from, 1);
      next.splice(index, 0, item);
      return next;
    });
    dragIndexRef.current = index;
  };
  const dragDrop = (e) => { e.preventDefault(); dragIndexRef.current = null; };
  const simpanUrutan = () => {
    setSavingReorder(true);
    router.post('/stok/kategori/reorder', { ids: reorderList.map((k) => k.id) }, {
      preserveScroll: true,
      onSuccess: () => { setReorderOpen(false); beriTahuKatalogBerubah(); },
      onFinish: () => setSavingReorder(false),
    });
  };

  return (
    <StaffLayout>
      <Head title="Stok" />

      <div className="stok-head">
        <div>
          <h1 className="staff-page-title mb-1">Manajemen Menu &amp; Stok</h1>
          <p className="stok-sub mb-0">
            Status ketersediaan dikelola otomatis oleh sistem, bukan diubah manual.
            {readOnly && ' Mode baca saja.'}
          </p>
        </div>
        {!readOnly && (
          <div className="stok-head-actions">
            <button type="button" className="btn btn-brand" onClick={() => bukaTambahMenu()} disabled={kategori.length === 0}>
              <i className="bi bi-plus-lg" aria-hidden="true"></i> Tambah Menu
            </button>
            <button type="button" className="btn btn-outline-brand" onClick={bukaTambahKategori}>
              <i className="bi bi-folder-plus" aria-hidden="true"></i> Tambah Kategori
            </button>
            <button type="button" className="btn btn-outline-brand" onClick={bukaAturUrutan} disabled={kategori.length < 2}>
              <i className="bi bi-arrow-down-up" aria-hidden="true"></i> Atur Urutan
            </button>
            <button type="button" className="btn btn-outline-brand" onClick={() => setShowManage((v) => !v)}>
              <i className="bi bi-sliders" aria-hidden="true"></i> {showManage ? 'Tutup Ubah Stok' : 'Ubah Stok'}
            </button>
          </div>
        )}
      </div>

      <section className="stok-cat-nav" ref={navRef} aria-label="Navigasi kategori menu">
        <div className="stok-cat-head">
          <span className="stok-cat-title">
            <i className="bi bi-tags" aria-hidden="true"></i>Kategori Menu
          </span>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="stok-cat-note">
              {kategoriAktif
                ? `${kategoriAktif.items.length} menu`
                : `${kategori.length} kategori ? ${totalMenu} menu`}
            </span>
            {!readOnly && kategori.length > 1 && (
              <button type="button" className="btn btn-sm btn-outline-brand" onClick={bukaAturUrutan}>
                <i className="bi bi-arrow-down-up" aria-hidden="true"></i> Atur Urutan
              </button>
            )}
          </div>
        </div>
        <div className="stok-cat-scroll" role="group" aria-label="Pilih kategori menu">
          <button
            type="button"
            className={`stok-cat-pill${activeKat === 'semua' ? ' is-active' : ''}`}
            onClick={() => pilihKategori('semua')}
            aria-pressed={activeKat === 'semua'}
          >
            <i className="bi bi-grid-3x3-gap" aria-hidden="true"></i>
            <span>Semua Kategori</span>
            <span className="stok-cat-count">{totalMenu}</span>
          </button>
          {kategori.map((k) => (
            <button
              type="button"
              key={k.id}
              className={`stok-cat-pill${activeKat === k.id ? ' is-active' : ''}`}
              onClick={() => pilihKategori(k.id)}
              aria-pressed={activeKat === k.id}
              title={`${k.nama} · ${k.items.length} menu`}
            >
              <span>{k.nama}</span>
              <span className="stok-cat-count">{k.items.length}</span>
            </button>
          ))}
        </div>
      </section>

      {showManage && !readOnly && (
        <div className="stok-form-panel" id="form-kategori">
          <h2 className="stok-form-title">Tambah Kategori</h2>
          <form className="row g-2" onSubmit={submitKat}>
            <div className="col-12 col-md-5">
              <input className="form-control" placeholder="Nama kategori" value={katForm.data.nama} onChange={(e) => katForm.setData('nama', e.target.value)} required />
            </div>
            <div className="col-6 col-md-3">
              <input type="number" className="form-control" placeholder="Urutan" value={katForm.data.urutan} onChange={(e) => katForm.setData('urutan', e.target.value)} />
            </div>
            <div className="col-6 col-md-2">
              <button className="btn btn-brand w-100" disabled={katForm.processing}>Tambah</button>
            </div>
          </form>
        </div>
      )}

      {kategoriTampil.map((k) => (
        <section className="stok-section" key={k.id}>
          <div className="stok-section-head">
            {editKat?.id === k.id ? (
              <div className="d-flex gap-2 flex-grow-1 align-items-center">
                <input className="form-control form-control-sm" value={editKat.nama} onChange={(e) => setEditKat({ ...editKat, nama: e.target.value })} />
                <input type="number" className="form-control form-control-sm" style={{ maxWidth: 90 }} value={editKat.urutan} onChange={(e) => setEditKat({ ...editKat, urutan: e.target.value })} />
                <button type="button" className="btn btn-sm btn-brand" onClick={saveKat}>Simpan</button>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditKat(null)}>Batal</button>
              </div>
            ) : (
              <>
                <h2 className="stok-section-title">{k.nama} <span>· {k.items.length} menu</span></h2>
                {!readOnly && (
                  <div className="stok-section-actions">
                    <button type="button" className="stok-mini-btn is-add" onClick={() => bukaTambahMenu(k.id)} disabled={kategori.length === 0}>
                      <i className="bi bi-plus-lg" aria-hidden="true"></i> Tambah Menu
                    </button>
                    <button type="button" className="stok-mini-btn" onClick={() => setEditKat({ ...k })}>
                      <i className="bi bi-pencil" aria-hidden="true"></i> Kategori
                    </button>
                    <button type="button" className="stok-mini-btn is-danger" onClick={() => del(`/stok/kategori/${k.id}`, 'Hapus kategori ini?')}>
                      <i className="bi bi-trash" aria-hidden="true"></i>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {k.items.length === 0 ? (
            <div className="stok-empty">Belum ada menu pada kategori ini.</div>
          ) : (
            <div className="row g-3">
              {k.items.map((m) => {
                const src = editMenu?.id === m.id && editMenu.preview ? editMenu.preview : m.foto;
                return (
                  <div className="col-12 col-sm-6 col-xl-4" key={m.id}>
                    <div className="card stok-card h-100">
                      <FotoKartu src={src} nama={m.nama} />
                      <div className="card-body">
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div>
                            <div className="stok-card-name"><ToppingName nama={m.nama} /></div>
                            <div className="stok-card-price">
                              {rp(m.harga)} <span className="stok-card-unit">/ {m.satuan || 'porsi'}</span>
                            </div>
                            {m.stok !== null && m.stok !== undefined && (
                              <span className={`stok-card-stock${m.stok > 0 ? '' : ' is-empty'}`}>
                                <i className="bi bi-box-seam" aria-hidden="true"></i> Stok {m.stok}
                              </span>
                            )}
                          </div>
                          <StatusBadge aktif={m.aktif} />
                        </div>

                        {!readOnly && (
                          <div className="d-flex gap-2 mt-3">
                            <button type="button" className="btn btn-sm stok-btn-edit" onClick={() => setEditMenu({ ...m, fotoFile: null, preview: null })}>
                              <i className="bi bi-camera" aria-hidden="true"></i> Ubah Foto
                            </button>
                            <button type="button" className="btn btn-sm stok-btn-hapus" onClick={() => del(`/stok/menu/${m.id}`, 'Hapus menu ini?')}>
                              <i className="bi bi-trash" aria-hidden="true"></i> Hapus
                            </button>
                          </div>
                        )}

                        {editMenu?.id === m.id && (
                          <MenuEditor editMenu={editMenu} setEditMenu={setEditMenu} kategori={kategori} saveMenu={saveMenu} />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ))}

      {/* Blok lama "Manajemen Kuah" diarsipkan: /menu kini memakai 3 tekstur
          kuah (Nyemek, Kuah Biasa, Kuah Banyak). Route & tabel kuah lama
          tetap dipertahankan untuk kompatibilitas riwayat pesanan. */}

      <section className="stok-section stok-section--meja">
        <div className="stok-section-head">
          <h2 className="stok-section-title">Meja</h2>
          <span className="stok-section-note">{meja.filter((m) => m.aktif).length} meja aktif</span>
        </div>

        <div className="row g-2">
          {meja.map((m) => (
            <div className="col-6 col-md-3 col-xl-2" key={m.id}>
              <div className="stok-meja">
                {editMeja?.id === m.id ? (
                  <>
                    <input
                      type="number"
                      className="form-control form-control-sm mb-2"
                      value={editMeja.nomor_meja}
                      onChange={(e) => setEditMeja({ ...editMeja, nomor_meja: e.target.value })}
                    />
                    <div className="d-flex gap-1">
                      <button type="button" className="btn btn-sm btn-brand" onClick={saveMeja}>Simpan</button>
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditMeja(null)}>Batal</button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="d-flex justify-content-between align-items-center gap-1">
                      <span className="fw-semibold">Meja {m.nomor_meja}</span>
                      <span className={`stok-dot ${m.aktif ? 'is-on' : 'is-off'}`} title={m.aktif ? 'Aktif' : 'Nonaktif'}></span>
                    </div>
                    {!readOnly && (
                      <div className="d-flex gap-1 mt-2">
                        <button type="button" className="stok-mini-btn" onClick={() => setEditMeja({ ...m })}>Ubah</button>
                        <button
                          type="button"
                          className="stok-mini-btn"
                          onClick={() => router.post(`/stok/meja/${m.id}/toggle`, {}, { preserveScroll: true })}
                        >
                          {m.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        {showManage && !readOnly && (
          <div className="stok-form-panel mt-3">
            <h2 className="stok-form-title">Tambah Meja</h2>
            <form className="row g-2" onSubmit={submitMeja}>
              <div className="col-6 col-md-3">
                <input type="number" className="form-control" placeholder="Nomor meja" value={mejaForm.data.nomor_meja} onChange={(e) => mejaForm.setData('nomor_meja', e.target.value)} required />
              </div>
              <div className="col-6 col-md-2">
                <button className="btn btn-brand w-100" disabled={mejaForm.processing}>Tambah</button>
              </div>
            </form>
          </div>
        )}
      </section>

      {menuOpen && !readOnly && (
        <TambahMenuModal
          form={menuForm}
          kategori={kategori}
          onClose={tutupTambahMenu}
          onSubmit={submitMenu}
          fotoPreview={menuPreview}
          onPilihFoto={pilihFotoMenu}
        />
      )}

      {reorderOpen && !readOnly && (
        <ReorderKategoriModal
          list={reorderList}
          onClose={tutupAturUrutan}
          onMove={pindahUrutan}
          onDragStart={dragStart}
          onDragOver={dragOver}
          onDrop={dragDrop}
          onSave={simpanUrutan}
          saving={savingReorder}
        />
      )}
    </StaffLayout>
  );
}
