import { Head, router, useForm } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';
import ToppingName from '../../Components/ToppingName';
import { beriTahuKatalogBerubah } from '../../config/katalog';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

// Navigasi internal /stok: Kategori Menu menjadi tampilan default,
// master Jenis Kuah & Level Pedas dipisah ke tab masing-masing.
const TAB_BAGIAN = [
  { id: 'kategori', label: 'Kategori Menu', icon: 'bi-grid-3x3-gap' },
  { id: 'jenis-kuah', label: 'Jenis Kuah', icon: 'bi-cup-hot' },
  { id: 'level-pedas', label: 'Level Pedas', icon: 'bi-fire' },
];
const TAB_VALID = TAB_BAGIAN.map((t) => t.id);

function bacaTabDariUrl() {
  if (typeof window === 'undefined') return 'kategori';
  const query = new URLSearchParams(window.location.search).get('tab');
  if (query && TAB_VALID.includes(query)) return query;
  const hash = window.location.hash.replace(/^#/, '');
  if (hash && TAB_VALID.includes(hash)) return hash;
  return 'kategori';
}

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
                {(kategori || []).map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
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

function TambahJenisModal({ form, onClose, onSubmit }) {
  return (
    <div
      className="stok-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !form.processing) onClose(); }}
    >
      <div className="stok-modal" role="dialog" aria-modal="true" aria-labelledby="stok-jenis-modal-title">
        <div className="stok-modal-head">
          <div>
            <span className="stok-modal-eyebrow"><i className="bi bi-cup-hot" aria-hidden="true"></i> Master Jenis Kuah</span>
            <h3 id="stok-jenis-modal-title" className="mb-0">Tambah Jenis Seblak / Kuah</h3>
          </div>
          <button type="button" className="stok-modal-close" aria-label="Tutup" onClick={onClose} disabled={form.processing}>
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <form id="form-tambah-jenis" className="stok-modal-body" onSubmit={onSubmit}>
          <div className="stok-modal-grid">
            <div className="stok-modal-field is-full">
              <label className="stok-modal-label" htmlFor="jenis-nama">Nama</label>
              <input
                id="jenis-nama"
                autoFocus
                className={`form-control${form.errors.nama ? ' is-invalid' : ''}`}
                placeholder="Mis. Nyemek"
                value={form.data.nama}
                onChange={(e) => form.setData('nama', e.target.value)}
                required
              />
              {form.errors.nama && <div className="stok-modal-error">{form.errors.nama}</div>}
            </div>
            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="jenis-kode">
                Kode / slug <span className="stok-modal-optional">(opsional, otomatis)</span>
              </label>
              <input
                id="jenis-kode"
                className={`form-control${form.errors.kode ? ' is-invalid' : ''}`}
                placeholder="Dibuat otomatis dari nama"
                value={form.data.kode}
                onChange={(e) => form.setData('kode', e.target.value)}
              />
              {form.errors.kode && <div className="stok-modal-error">{form.errors.kode}</div>}
              <div className="stok-modal-hint">Huruf kecil, angka, dan garis bawah saja.</div>
            </div>
            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="jenis-harga">Harga Tambahan</label>
              <div className="input-group">
                <span className="input-group-text">Rp</span>
                <input
                  id="jenis-harga"
                  type="number"
                  min="0"
                  className={`form-control${form.errors.harga_tambahan ? ' is-invalid' : ''}`}
                  placeholder="0"
                  value={form.data.harga_tambahan}
                  onChange={(e) => form.setData('harga_tambahan', e.target.value)}
                />
              </div>
              {form.errors.harga_tambahan && <div className="stok-modal-error">{form.errors.harga_tambahan}</div>}
            </div>
            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="jenis-urutan">Urutan (opsional)</label>
              <input
                id="jenis-urutan"
                type="number"
                min="0"
                className={`form-control${form.errors.urutan ? ' is-invalid' : ''}`}
                placeholder="Otomatis"
                value={form.data.urutan}
                onChange={(e) => form.setData('urutan', e.target.value)}
              />
              {form.errors.urutan && <div className="stok-modal-error">{form.errors.urutan}</div>}
            </div>
            <div className="stok-modal-field is-full">
              <label className="stok-modal-label" htmlFor="jenis-deskripsi">Deskripsi singkat</label>
              <input
                id="jenis-deskripsi"
                className={`form-control${form.errors.deskripsi_singkat ? ' is-invalid' : ''}`}
                placeholder="Mis. Kuah nyemek khas Seblak"
                value={form.data.deskripsi_singkat}
                onChange={(e) => form.setData('deskripsi_singkat', e.target.value)}
              />
              {form.errors.deskripsi_singkat && <div className="stok-modal-error">{form.errors.deskripsi_singkat}</div>}
            </div>
          </div>
          <div className="stok-modal-hint mt-2">Kode kosong akan dibuat otomatis. Hapus ditolak bila sudah dipakai transaksi; gunakan Nonaktifkan.</div>
        </form>

        <div className="stok-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={form.processing}>Batal</button>
          <button type="submit" form="form-tambah-jenis" className="btn btn-brand" disabled={form.processing}>
            {form.processing ? 'Menyimpan…' : 'Simpan Jenis Kuah'}
          </button>
        </div>
      </div>
    </div>
  );
}

function TambahLevelModal({ form, onClose, onSubmit }) {
  return (
    <div
      className="stok-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !form.processing) onClose(); }}
    >
      <div className="stok-modal" role="dialog" aria-modal="true" aria-labelledby="stok-level-modal-title">
        <div className="stok-modal-head">
          <div>
            <span className="stok-modal-eyebrow"><i className="bi bi-fire" aria-hidden="true"></i> Master Level Pedas</span>
            <h3 id="stok-level-modal-title" className="mb-0">Tambah Level Pedas</h3>
          </div>
          <button type="button" className="stok-modal-close" aria-label="Tutup" onClick={onClose} disabled={form.processing}>
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <form id="form-tambah-level" className="stok-modal-body" onSubmit={onSubmit}>
          <div className="stok-modal-grid">
            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="level-level">Level (angka unik)</label>
              <input
                id="level-level"
                autoFocus
                type="number"
                min="0"
                max="99"
                className={`form-control${form.errors.level ? ' is-invalid' : ''}`}
                placeholder="Mis. 6"
                value={form.data.level}
                onChange={(e) => form.setData('level', e.target.value)}
                required
              />
              {form.errors.level && <div className="stok-modal-error">{form.errors.level}</div>}
            </div>
            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="level-nama">Label</label>
              <input
                id="level-nama"
                className={`form-control${form.errors.nama_level ? ' is-invalid' : ''}`}
                placeholder="Mis. Lvl 6 - Pedas Galak"
                value={form.data.nama_level}
                onChange={(e) => form.setData('nama_level', e.target.value)}
                required
              />
              {form.errors.nama_level && <div className="stok-modal-error">{form.errors.nama_level}</div>}
            </div>
            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="level-surcharge">Harga Tambahan</label>
              <div className="input-group">
                <span className="input-group-text">Rp</span>
                <input
                  id="level-surcharge"
                  type="number"
                  min="0"
                  className={`form-control${form.errors.surcharge ? ' is-invalid' : ''}`}
                  placeholder="0"
                  value={form.data.surcharge}
                  onChange={(e) => form.setData('surcharge', e.target.value)}
                />
              </div>
              {form.errors.surcharge && <div className="stok-modal-error">{form.errors.surcharge}</div>}
            </div>
            <div className="stok-modal-field">
              <label className="stok-modal-label" htmlFor="level-urutan">Urutan (opsional)</label>
              <input
                id="level-urutan"
                type="number"
                min="0"
                className={`form-control${form.errors.urutan ? ' is-invalid' : ''}`}
                placeholder="Otomatis"
                value={form.data.urutan}
                onChange={(e) => form.setData('urutan', e.target.value)}
              />
              {form.errors.urutan && <div className="stok-modal-error">{form.errors.urutan}</div>}
            </div>
          </div>
          <div className="stok-modal-hint mt-2">Level harus unik. Hapus ditolak bila sudah dipakai transaksi; gunakan Nonaktifkan.</div>
        </form>

        <div className="stok-modal-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={form.processing}>Batal</button>
          <button type="submit" form="form-tambah-level" className="btn btn-brand" disabled={form.processing}>
            {form.processing ? 'Menyimpan…' : 'Simpan Level Pedas'}
          </button>
        </div>
      </div>
    </div>
  );
}

function MenuEditor({ editMenu, setEditMenu, kategori, saveMenu }) {
  return (
    <div className="stok-editor">
      <div className="fw-semibold small mb-2"><i className="bi bi-pencil-square me-1" aria-hidden="true"></i>Edit Menu</div>
      <label className="form-label small fw-semibold">Nama menu</label>
      <input className="form-control form-control-sm mb-2" value={editMenu.nama} onChange={(e) => setEditMenu({ ...editMenu, nama: e.target.value })} />
      <div className="row g-2 mb-2">
        <div className="col-6">
          <label className="form-label small fw-semibold">Kategori</label>
          <select className="form-select form-select-sm" value={editMenu.id_kategori} onChange={(e) => setEditMenu({ ...editMenu, id_kategori: +e.target.value })}>
            {(kategori || []).map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
          </select>
        </div>
        <div className="col-3">
          <label className="form-label small fw-semibold">Harga</label>
          <input type="number" className="form-control form-control-sm" value={editMenu.harga} onChange={(e) => setEditMenu({ ...editMenu, harga: e.target.value })} />
        </div>
        <div className="col-3">
          <label className="form-label small fw-semibold">Satuan</label>
          <input className="form-control form-control-sm" value={editMenu.satuan || ''} placeholder="porsi" onChange={(e) => setEditMenu({ ...editMenu, satuan: e.target.value })} />
        </div>
      </div>
      <div className="row g-2 mb-2">
        <div className="col-4">
          <label className="form-label small fw-semibold">Stok</label>
          <input type="number" min="0" step="1" className="form-control form-control-sm" placeholder="Tanpa batas" value={editMenu.stok ?? ''} onChange={(e) => setEditMenu({ ...editMenu, stok: e.target.value })} />
        </div>
        <div className="col-8 d-flex align-items-end">
          <div className="stok-editor-hint">0 = tidak tersedia. Kosongkan untuk tanpa batas.</div>
        </div>
      </div>
      <div className="d-flex gap-2">
        <button type="button" className="btn btn-sm btn-brand" onClick={saveMenu}>Simpan</button>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditMenu(null)}>Batal</button>
      </div>
    </div>
  );
}

function PhotoEditor({ photoMenu, setPhotoMenu, savePhoto }) {
  return (
    <div className="stok-editor">
      <div className="fw-semibold small mb-2"><i className="bi bi-camera me-1" aria-hidden="true"></i>Ubah Foto Menu</div>
      <div className="small text-secondary mb-2">{photoMenu.nama}</div>
      <label className="form-label small fw-semibold">Foto baru (JPG, PNG, WEBP, maks. 2 MB)</label>
      <input type="file" className="form-control form-control-sm mb-2" accept="image/jpeg,image/png,image/webp"
        onChange={(e) => { const file = e.target.files?.[0] || null; setPhotoMenu({ ...photoMenu, fotoFile: file, preview: file ? URL.createObjectURL(file) : null }); }} />
      <div className="d-flex gap-2">
        <button type="button" className="btn btn-sm btn-brand" onClick={savePhoto}>Simpan Foto</button>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setPhotoMenu(null)}>Batal</button>
      </div>
    </div>
  );
}

function ReorderKategoriModal({ list, onClose, onMove, onDragStart, onDragOver, onDrop, onDragEnd, onSave, saving }) {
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
                  onDragEnd={onDragEnd}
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

// Props `meja`, `kuah`, `katalogVersi` tetap dikirim controller untuk
// kompatibilitas kontrak Inertia; pengelolaan meja kini berada di /qr.
export default function Stok({ staf, kategori = [], jenisKuah = [], levelPedas = [] }) {
  // Peran pemilik sudah disatukan ke admin: seluruh staf memiliki akses penuh.
  const readOnly = false;
  const [tabAktif, setTabAktif] = useState(bacaTabDariUrl);
  const [editKat, setEditKat] = useState(null);
  const [editMenu, setEditMenu] = useState(null);
  const [photoMenu, setPhotoMenu] = useState(null);
  const [activeKat, setActiveKat] = useState('semua');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPreview, setMenuPreview] = useState(null);
  const [katOpen, setKatOpen] = useState(false);
  const [jenisOpen, setJenisOpen] = useState(false);
  const [levelOpen, setLevelOpen] = useState(false);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [reorderList, setReorderList] = useState([]);
  const [savingReorder, setSavingReorder] = useState(false);
  const [editJenis, setEditJenis] = useState(null);
  const [editLevel, setEditLevel] = useState(null);
  const dragIndexRef = useRef(null);
  const navRef = useRef(null);
  const tabRef = useRef(null);

  const kategoriAman = Array.isArray(kategori) ? kategori : [];
  const jenisKuahAman = Array.isArray(jenisKuah) ? jenisKuah : [];
  const levelPedasAman = Array.isArray(levelPedas) ? levelPedas : [];
  const totalMenu = useMemo(
    () => kategoriAman.reduce((jumlah, k) => jumlah + (k.items?.length || 0), 0),
    [kategoriAman],
  );
  const kategoriTampil = activeKat === 'semua'
    ? kategoriAman
    : kategoriAman.filter((k) => k.id === activeKat);
  const kategoriAktif = activeKat === 'semua' ? null : (kategoriTampil[0] || null);

  // Kategori yang dihapus tidak boleh menyisakan tab kosong.
  useEffect(() => {
    if (activeKat !== 'semua' && !kategoriAman.some((k) => k.id === activeKat)) {
      setActiveKat('semua');
    }
  }, [kategoriAman, activeKat]);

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

  const pilihTab = (id) => {
    if (!TAB_VALID.includes(id)) return;
    // Tutup editor dari tab lain agar tidak ada state basi saat berpindah.
    if (id !== 'kategori') {
      setEditKat(null);
      setEditMenu(null);
      setPhotoMenu(null);
    }
    if (id !== 'jenis-kuah') { setEditJenis(null); setJenisOpen(false); }
    if (id !== 'level-pedas') { setEditLevel(null); setLevelOpen(false); }
    setTabAktif(id);

    // Perbarui URL tanpa memicu request/ reload Inertia (anti blank screen).
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (id === 'kategori') url.searchParams.delete('tab');
      else url.searchParams.set('tab', id);
      url.hash = '';
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`);
    }
    tabRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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
  const menuForm = useForm({ id_kategori: kategoriAman[0]?.id || '', nama: '', harga_satuan: '', satuan: 'porsi', stok: '', foto: null });
  const jenisForm = useForm({ kode: '', nama: '', harga_tambahan: '0', urutan: '', aktif: true, deskripsi_singkat: '' });
  const levelForm = useForm({ level: '', nama_level: '', surcharge: '0', urutan: '', aktif: true });

  // Modal master: kunci gulir halaman dan dukung tombol Escape.
  const modalMasterTerbuka = jenisOpen || levelOpen;
  useEffect(() => {
    if (!modalMasterTerbuka) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && !jenisForm.processing && !levelForm.processing) {
        setJenisOpen(false);
        setLevelOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [modalMasterTerbuka, jenisForm.processing, levelForm.processing]);

  const bukaTambahJenis = () => {
    jenisForm.reset();
    jenisForm.clearErrors();
    setLevelOpen(false);
    setJenisOpen(true);
  };
  const tutupTambahJenis = () => {
    setJenisOpen(false);
    jenisForm.clearErrors();
  };
  const bukaTambahLevel = () => {
    levelForm.reset();
    levelForm.clearErrors();
    setJenisOpen(false);
    setLevelOpen(true);
  };
  const tutupTambahLevel = () => {
    setLevelOpen(false);
    levelForm.clearErrors();
  };

  const bukaTambahMenu = (idKategori) => {
    const target = idKategori ?? (activeKat !== 'semua' ? activeKat : kategoriAman[0]?.id);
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
        setKatOpen(false);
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
        if (kategoriAman.some((k) => k.id === targetKat)) {
          setActiveKat(targetKat);
        }
      },
    });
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
    router.post(`/stok/menu/${editMenu.id}`, payload, {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => { setEditMenu(null); beriTahuKatalogBerubah(); },
    });
  };

  const savePhotoMenu = () => {
    if (!photoMenu?.fotoFile) { alert('Pilih foto menu terlebih dahulu.'); return; }
    const payload = {
      _method: 'put',
      id_kategori: photoMenu.id_kategori,
      nama: photoMenu.nama,
      harga_satuan: photoMenu.harga,
      satuan: photoMenu.satuan || 'porsi',
      stok: photoMenu.stok ?? '',
      foto: photoMenu.fotoFile,
    };
    router.post(`/stok/menu/${photoMenu.id}`, payload, {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => { setPhotoMenu(null); beriTahuKatalogBerubah(); },
    });
  };

  const hapusFotoMenu = () => {
    if (!photoMenu?.foto) { setPhotoMenu(null); return; }
    if (!confirm(`Hapus foto menu "${photoMenu.nama}"? Data menu tetap aman.`)) return;
    router.delete(`/stok/menu/${photoMenu.id}/foto`, {
      preserveScroll: true,
      onSuccess: () => { setPhotoMenu(null); beriTahuKatalogBerubah(); },
    });
  };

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
    katForm.reset();
    katForm.clearErrors();
    setKatOpen(true);
  };

  const bukaAturUrutan = () => {
    setReorderList(kategoriAman.map((k) => ({ id: k.id, nama: k.nama, items: k.items || [] })));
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

  const submitJenis = (e) => {
    e.preventDefault();
    jenisForm.post('/stok/jenis-kuah', {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => {
        setJenisOpen(false);
        jenisForm.reset();
        jenisForm.clearErrors();
        beriTahuKatalogBerubah();
      },
    });
  };
  const saveJenis = () => {
    router.put(`/stok/jenis-kuah/${editJenis.id}`, {
      kode: editJenis.kode, nama: editJenis.nama, harga_tambahan: editJenis.harga_tambahan ?? 0,
      urutan: editJenis.urutan ?? 0, aktif: !!editJenis.aktif, deskripsi_singkat: editJenis.deskripsi_singkat || '',
    }, { preserveScroll: true, onSuccess: () => setEditJenis(null) });
  };
  const submitLevel = (e) => {
    e.preventDefault();
    levelForm.post('/stok/level-pedas', {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => {
        setLevelOpen(false);
        levelForm.reset();
        levelForm.clearErrors();
        beriTahuKatalogBerubah();
      },
    });
  };
  const saveLevel = () => {
    router.put(`/stok/level-pedas/${editLevel.level}`, {
      nama_level: editLevel.nama_level, surcharge: editLevel.surcharge ?? 0, urutan: editLevel.urutan ?? 0, aktif: !!editLevel.aktif,
    }, { preserveScroll: true, onSuccess: () => setEditLevel(null) });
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
        {!readOnly && tabAktif === 'kategori' && (
          <div className="stok-head-actions">
            <button type="button" className="btn btn-brand" onClick={() => bukaTambahMenu()} disabled={kategoriAman.length === 0}>
              <i className="bi bi-plus-lg" aria-hidden="true"></i> Tambah Menu
            </button>
            <button type="button" className="btn btn-outline-brand" onClick={bukaTambahKategori}>
              <i className="bi bi-folder-plus" aria-hidden="true"></i> Tambah Kategori
            </button>
            <button type="button" className="btn btn-outline-brand" onClick={bukaAturUrutan} disabled={kategoriAman.length < 2}>
              <i className="bi bi-arrow-down-up" aria-hidden="true"></i> Atur Urutan
            </button>
          </div>
        )}
        {!readOnly && tabAktif === 'jenis-kuah' && (
          <div className="stok-head-actions">
            <button type="button" className="btn btn-brand" onClick={bukaTambahJenis}>
              <i className="bi bi-plus-lg" aria-hidden="true"></i> Tambah Jenis Kuah
            </button>
          </div>
        )}
        {!readOnly && tabAktif === 'level-pedas' && (
          <div className="stok-head-actions">
            <button type="button" className="btn btn-brand" onClick={bukaTambahLevel}>
              <i className="bi bi-plus-lg" aria-hidden="true"></i> Tambah Level Pedas
            </button>
          </div>
        )}
      </div>

      <nav className="stok-tabs" ref={tabRef} aria-label="Navigasi bagian stok" role="tablist">
        {TAB_BAGIAN.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`stok-tab-${t.id}`}
            aria-controls={`stok-panel-${t.id}`}
            aria-selected={tabAktif === t.id}
            className={`stok-tab${tabAktif === t.id ? ' is-active' : ''}`}
            onClick={() => pilihTab(t.id)}
          >
            <i className={`bi ${t.icon}`} aria-hidden="true"></i>
            <span>{t.label}</span>
            <span className="stok-tab-count">
              {t.id === 'kategori' ? kategoriAman.length : t.id === 'jenis-kuah' ? jenisKuahAman.length : levelPedasAman.length}
            </span>
          </button>
        ))}
      </nav>

      {tabAktif === 'kategori' && (
      <div id="stok-panel-kategori" role="tabpanel" aria-labelledby="stok-tab-kategori">
      <section className="stok-cat-nav" ref={navRef} aria-label="Pilih kategori menu">
        <div className="stok-cat-head">
          <span className="stok-cat-title">
            <i className="bi bi-tags" aria-hidden="true"></i>Kategori Menu
          </span>
          <span className="stok-cat-note">
            {kategoriAktif
              ? `${kategoriAktif.items.length} menu`
              : `${kategoriAman.length} kategori • ${totalMenu} menu`}
          </span>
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
          {kategoriAman.map((k) => (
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

          {(k.items || []).length === 0 ? (
            <div className="stok-empty">Belum ada menu pada kategori ini.</div>
          ) : (
            <div className="row g-3">
              {(k.items || []).map((m) => {
                const src = photoMenu?.id === m.id && photoMenu.preview ? photoMenu.preview : (editMenu?.id === m.id && editMenu.preview ? editMenu.preview : m.foto);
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
                          <div className="d-flex gap-2 mt-3 flex-wrap">
                            <button type="button" className="btn btn-sm stok-btn-edit" onClick={() => { setPhotoMenu({ ...m, fotoFile: null, preview: null }); setEditMenu(null); }}>
                              <i className="bi bi-camera" aria-hidden="true"></i> Ubah Foto
                            </button>
                            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => { setEditMenu({ ...m, fotoFile: null, preview: null }); setPhotoMenu(null); }}>
                              <i className="bi bi-pencil-square" aria-hidden="true"></i> Edit Menu
                            </button>
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => { setPhotoMenu({ ...m, fotoFile: null, preview: null }); setEditMenu(null); }} disabled={!m.foto} title={m.foto ? 'Hapus foto menu' : 'Menu belum punya foto'}>
                              <i className="bi bi-image" aria-hidden="true"></i> Hapus Foto
                            </button>
                            <button type="button" className="btn btn-sm stok-btn-hapus" onClick={() => del(`/stok/menu/${m.id}`, 'Hapus menu ini?')}>
                              <i className="bi bi-trash" aria-hidden="true"></i> Hapus
                            </button>
                          </div>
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
      </div>
      )}

      {tabAktif === 'jenis-kuah' && (
      <div id="stok-panel-jenis-kuah" role="tabpanel" aria-labelledby="stok-tab-jenis-kuah">
      <section className="stok-section">
        <div className="stok-section-head">
          <h2 className="stok-section-title">Master Jenis Seblak / Kuah <span>• {jenisKuahAman.length} data</span></h2>
          <span className="stok-section-note">Aktif tampil di menu pelanggan</span>
        </div>
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead><tr><th>Nama</th><th>Kode</th><th>Harga Tambahan</th><th>Urutan</th><th>Status</th>{!readOnly && <th className="text-end">Aksi</th>}</tr></thead>
            <tbody>
              {jenisKuahAman.length === 0 ? <tr><td colSpan={readOnly ? 5 : 6} className="text-secondary">Belum ada data. Sistem memakai fallback bawaan.</td></tr> : jenisKuahAman.map((j) => (
                <tr key={j.id}>
                  {editJenis?.id === j.id ? (
                    <>
                      <td><input className="form-control form-control-sm" value={editJenis.nama} onChange={(e)=>setEditJenis({...editJenis,nama:e.target.value})} /><input className="form-control form-control-sm mt-1" placeholder="Deskripsi singkat" value={editJenis.deskripsi_singkat||''} onChange={(e)=>setEditJenis({...editJenis,deskripsi_singkat:e.target.value})} /></td>
                      <td><input className="form-control form-control-sm" value={editJenis.kode||''} onChange={(e)=>setEditJenis({...editJenis,kode:e.target.value})} /></td>
                      <td><input type="number" min="0" className="form-control form-control-sm" value={editJenis.harga_tambahan??0} onChange={(e)=>setEditJenis({...editJenis,harga_tambahan:e.target.value})} /></td>
                      <td><input type="number" min="0" className="form-control form-control-sm" style={{maxWidth:90}} value={editJenis.urutan??0} onChange={(e)=>setEditJenis({...editJenis,urutan:e.target.value})} /></td>
                      <td><div className="form-check"><input className="form-check-input" type="checkbox" checked={!!editJenis.aktif} onChange={(e)=>setEditJenis({...editJenis,aktif:e.target.checked})} id={`jenis-aktif-${j.id}`} /><label className="form-check-label small" htmlFor={`jenis-aktif-${j.id}`}>Aktif</label></div></td>
                      <td className="text-end"><div className="d-inline-flex gap-1"><button type="button" className="btn btn-sm btn-brand" onClick={saveJenis}>Simpan</button><button type="button" className="btn btn-sm btn-outline-secondary" onClick={()=>setEditJenis(null)}>Batal</button></div></td>
                    </>
                  ) : (
                    <>
                      <td><div className="fw-semibold">{j.nama}</div>{j.deskripsi_singkat && <div className="small text-secondary">{j.deskripsi_singkat}</div>}</td>
                      <td><code>{j.kode}</code></td>
                      <td>{rp(j.harga_tambahan)}</td>
                      <td>{j.urutan}</td>
                      <td><StatusBadge aktif={j.aktif} /></td>
                      {!readOnly && <td className="text-end"><div className="d-inline-flex gap-1 flex-wrap justify-content-end"><button type="button" className="btn btn-sm btn-outline-secondary" onClick={()=>setEditJenis({...j})}>Edit</button><button type="button" className="btn btn-sm btn-outline-warning" onClick={()=>router.post(`/stok/jenis-kuah/${j.id}/toggle`, {}, {preserveScroll:true})}>{j.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button><button type="button" className="btn btn-sm btn-outline-danger" onClick={()=>del(`/stok/jenis-kuah/${j.id}`, 'Hapus jenis seblak ini? Jika sudah dipakai transaksi, hapus akan ditolak.')}>Hapus</button></div></td>}
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </div>
      )}

      {tabAktif === 'level-pedas' && (
      <div id="stok-panel-level-pedas" role="tabpanel" aria-labelledby="stok-tab-level-pedas">
      <section className="stok-section">
        <div className="stok-section-head">
          <h2 className="stok-section-title">Master Level Pedas <span>• {levelPedasAman.length} data</span></h2>
          <span className="stok-section-note">Aktif tampil di menu pelanggan</span>
        </div>
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead><tr><th>Level</th><th>Label</th><th>Harga Tambahan</th><th>Urutan</th><th>Status</th>{!readOnly && <th className="text-end">Aksi</th>}</tr></thead>
            <tbody>
              {levelPedasAman.length === 0 ? <tr><td colSpan={readOnly ? 5 : 6} className="text-secondary">Belum ada data level pedas.</td></tr> : levelPedasAman.map((l) => (
                <tr key={l.level}>
                  {editLevel?.level === l.level ? (
                    <>
                      <td><span className="badge text-bg-light border">Lvl {l.level}</span></td>
                      <td><input className="form-control form-control-sm" value={editLevel.nama_level} onChange={(e)=>setEditLevel({...editLevel,nama_level:e.target.value})} /></td>
                      <td><input type="number" min="0" className="form-control form-control-sm" value={editLevel.surcharge??0} onChange={(e)=>setEditLevel({...editLevel,surcharge:e.target.value})} /></td>
                      <td><input type="number" min="0" className="form-control form-control-sm" style={{maxWidth:90}} value={editLevel.urutan??0} onChange={(e)=>setEditLevel({...editLevel,urutan:e.target.value})} /></td>
                      <td><div className="form-check"><input className="form-check-input" type="checkbox" checked={!!editLevel.aktif} onChange={(e)=>setEditLevel({...editLevel,aktif:e.target.checked})} id={`lvl-aktif-${l.level}`} /><label className="form-check-label small" htmlFor={`lvl-aktif-${l.level}`}>Aktif</label></div></td>
                      <td className="text-end"><div className="d-inline-flex gap-1"><button type="button" className="btn btn-sm btn-brand" onClick={saveLevel}>Simpan</button><button type="button" className="btn btn-sm btn-outline-secondary" onClick={()=>setEditLevel(null)}>Batal</button></div></td>
                    </>
                  ) : (
                    <>
                      <td><span className="badge text-bg-light border">Lvl {l.level}</span></td>
                      <td className="fw-semibold">{l.nama_level}</td>
                      <td>{rp(l.surcharge)}</td>
                      <td>{l.urutan}</td>
                      <td><StatusBadge aktif={l.aktif} /></td>
                      {!readOnly && <td className="text-end"><div className="d-inline-flex gap-1 flex-wrap justify-content-end"><button type="button" className="btn btn-sm btn-outline-secondary" onClick={()=>setEditLevel({...l})}>Edit</button><button type="button" className="btn btn-sm btn-outline-warning" onClick={()=>router.post(`/stok/level-pedas/${l.level}/toggle`, {}, {preserveScroll:true})}>{l.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button><button type="button" className="btn btn-sm btn-outline-danger" onClick={()=>del(`/stok/level-pedas/${l.level}`, 'Hapus level pedas ini? Jika sudah dipakai transaksi, hapus akan ditolak.')}>Hapus</button></div></td>}
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </div>
      )}

      {menuOpen && !readOnly && (
        <TambahMenuModal
          form={menuForm}
          kategori={kategoriAman}
          onClose={tutupTambahMenu}
          onSubmit={submitMenu}
          fotoPreview={menuPreview}
          onPilihFoto={pilihFotoMenu}
        />
      )}

      {jenisOpen && !readOnly && (
        <TambahJenisModal
          form={jenisForm}
          onClose={tutupTambahJenis}
          onSubmit={submitJenis}
        />
      )}

      {levelOpen && !readOnly && (
        <TambahLevelModal
          form={levelForm}
          onClose={tutupTambahLevel}
          onSubmit={submitLevel}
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
          onDragEnd={() => { dragIndexRef.current = null; }}
          onSave={simpanUrutan}
          saving={savingReorder}
        />
      )}

      {katOpen && !readOnly && (
        <div className="stok-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setKatOpen(false); }}>
          <div className="stok-modal" role="dialog" aria-modal="true" aria-labelledby="stok-kat-modal-title" style={{ maxWidth: 560 }}>
            <div className="stok-modal-head">
              <div>
                <span className="stok-modal-eyebrow"><i className="bi bi-folder-plus" aria-hidden="true"></i> Kategori Baru</span>
                <h3 id="stok-kat-modal-title" className="mb-0">Tambah Kategori</h3>
              </div>
              <button type="button" className="stok-modal-close" aria-label="Tutup" onClick={() => setKatOpen(false)}><i className="bi bi-x-lg" aria-hidden="true"></i></button>
            </div>
            <form className="stok-modal-body" onSubmit={submitKat}>
              <div className="stok-modal-grid">
                <div className="stok-modal-field is-full">
                  <label className="stok-modal-label" htmlFor="kat-nama">Nama Kategori</label>
                  <input id="kat-nama" className={`form-control${katForm.errors.nama ? ' is-invalid' : ''}`} value={katForm.data.nama} onChange={(e) => katForm.setData('nama', e.target.value)} required autoFocus />
                  {katForm.errors.nama && <div className="stok-modal-error">{katForm.errors.nama}</div>}
                </div>
                <div className="stok-modal-field">
                  <label className="stok-modal-label" htmlFor="kat-urutan">Urutan (opsional)</label>
                  <input id="kat-urutan" type="number" min="0" className={`form-control${katForm.errors.urutan ? ' is-invalid' : ''}`} value={katForm.data.urutan} onChange={(e) => katForm.setData('urutan', e.target.value)} placeholder="Otomatis" />
                  {katForm.errors.urutan && <div className="stok-modal-error">{katForm.errors.urutan}</div>}
                  <div className="stok-modal-hint">Kosongkan untuk menempatkan di urutan terakhir.</div>
                </div>
              </div>
              <div className="d-flex gap-2 justify-content-end mt-3">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setKatOpen(false)} disabled={katForm.processing}>Batal</button>
                <button type="submit" className="btn btn-brand" disabled={katForm.processing}>{katForm.processing ? 'Menyimpan...' : 'Simpan Kategori'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {photoMenu && !readOnly && (
        <div className="stok-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setPhotoMenu(null); }}>
          <div className="stok-modal" role="dialog" aria-modal="true" aria-labelledby="stok-photo-modal-title" style={{ maxWidth: 560 }}>
            <div className="stok-modal-head">
              <div>
                <span className="stok-modal-eyebrow"><i className="bi bi-camera" aria-hidden="true"></i> Foto Menu</span>
                <h3 id="stok-photo-modal-title" className="mb-0">Ubah Foto</h3>
                <div className="small text-secondary mt-1">{photoMenu.nama}</div>
              </div>
              <button type="button" className="stok-modal-close" aria-label="Tutup" onClick={() => setPhotoMenu(null)}><i className="bi bi-x-lg" aria-hidden="true"></i></button>
            </div>
            <div className="stok-modal-body">
              <div className="stok-modal-field is-full">
                <label className="stok-modal-label" htmlFor="photo-menu-file">Pilih foto baru (JPG, PNG, WEBP, maks. 2 MB)</label>
                <input id="photo-menu-file" type="file" className="form-control" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const file = e.target.files?.[0] || null; setPhotoMenu({ ...photoMenu, fotoFile: file, preview: file ? URL.createObjectURL(file) : null }); }} />
                <div className="stok-modal-hint">Form ini khusus ubah foto. Nama/kategori/harga/satuan/stok diubah lewat Edit Menu.</div>
              </div>
              {photoMenu.preview && <div className="mt-3"><img src={photoMenu.preview} alt="Pratinjau foto" style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 12, objectFit: 'cover' }} /></div>}
              {!photoMenu.foto && !photoMenu.preview && <div className="small text-secondary mt-2">Belum ada foto. Placeholder akan dipakai di menu.</div>}
            </div>
            <div className="stok-modal-foot" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div>
                {photoMenu.foto && <button type="button" className="btn btn-outline-danger" onClick={hapusFotoMenu}>Hapus Foto</button>}
              </div>
              <div className="d-flex gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setPhotoMenu(null)}>Batal</button>
                <button type="button" className="btn btn-brand" onClick={savePhotoMenu}>Simpan Foto</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editMenu && !readOnly && (
        <div className="stok-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditMenu(null); }}>
          <div className="stok-modal" role="dialog" aria-modal="true" aria-labelledby="stok-edit-menu-title" style={{ maxWidth: 720 }}>
            <div className="stok-modal-head">
              <div>
                <span className="stok-modal-eyebrow"><i className="bi bi-pencil-square" aria-hidden="true"></i> Data Menu</span>
                <h3 id="stok-edit-menu-title" className="mb-0">Edit Menu</h3>
              </div>
              <button type="button" className="stok-modal-close" aria-label="Tutup" onClick={() => setEditMenu(null)}><i className="bi bi-x-lg" aria-hidden="true"></i></button>
            </div>
            <div className="stok-modal-body">
              <div className="stok-modal-grid">
                <div className="stok-modal-field is-full">
                  <label className="stok-modal-label">Nama Menu</label>
                  <input className="form-control" value={editMenu.nama} onChange={(e) => setEditMenu({ ...editMenu, nama: e.target.value })} />
                </div>
                <div className="stok-modal-field">
                  <label className="stok-modal-label">Kategori</label>
                  <select className="form-select" value={editMenu.id_kategori} onChange={(e) => setEditMenu({ ...editMenu, id_kategori: +e.target.value })}>
                    {kategoriAman.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
                  </select>
                </div>
                <div className="stok-modal-field">
                  <label className="stok-modal-label">Harga</label>
                  <div className="input-group"><span className="input-group-text">Rp</span><input type="number" min="0" className="form-control" value={editMenu.harga} onChange={(e) => setEditMenu({ ...editMenu, harga: e.target.value })} /></div>
                </div>
                <div className="stok-modal-field">
                  <label className="stok-modal-label">Satuan</label>
                  <input className="form-control" value={editMenu.satuan || ''} onChange={(e) => setEditMenu({ ...editMenu, satuan: e.target.value })} placeholder="porsi" />
                </div>
                <div className="stok-modal-field">
                  <label className="stok-modal-label">Stok</label>
                  <input type="number" min="0" step="1" className="form-control" value={editMenu.stok ?? ''} onChange={(e) => setEditMenu({ ...editMenu, stok: e.target.value })} placeholder="Tanpa batas" />
                  <div className="stok-modal-hint">0 = tidak tersedia. Kosongkan untuk tanpa batas.</div>
                </div>
              </div>
            </div>
            <div className="stok-modal-foot">
              <button type="button" className="btn btn-outline-secondary" onClick={() => setEditMenu(null)}>Batal</button>
              <button type="button" className="btn btn-brand" onClick={saveMenu}>Simpan</button>
            </div>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
