import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';

const CART_KEY = 'seblak_cart';
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const clampQty = (value) => Math.min(99, Math.max(1, parseInt(value, 10) || 1));

const SPICE_LEVELS = [
  { label: 'Tidak Pedas', color: '#f9a8d4' },
  { label: 'Sedikit Pedas', color: '#fca5a5' },
  { label: 'Sedang', color: '#f87171' },
  { label: 'Pedas', color: '#ef4444' },
  { label: 'Sangat Pedas', color: '#b91c1c' },
  { label: 'Maut', color: '#450a0a' },
];

function SpiceScale({ level, onChange }) {
  return (
    <div className="spice-scale" role="group" aria-label="Pilih tingkat pedas">
      {SPICE_LEVELS.map((s, l) => (
        <button
          key={l}
          type="button"
          className={`spice-step${level === l ? ' active' : ''}`}
          onClick={() => onChange(l)}
          aria-pressed={level === l}
          aria-label={`Level ${l} — ${s.label}`}
          title={s.label}
        >
          <span className="spice-dot" style={{ '--spice-color': s.color }} />
          <span className="spice-step-label">L{l}</span>
        </button>
      ))}
    </div>
  );
}

export default function Menu({ nama, tipe, meja, kategori, kuahList, menuFlat, levelMap, levelNamaMap, editData, editInvalid }) {
  const [kuahId, setKuahId] = useState(null);
  const [level, setLevel] = useState(0);
  const [items, setItems] = useState({});
  const [editKode, setEditKode] = useState(null);
  const [editCatatan, setEditCatatan] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [editItemId, setEditItemId] = useState(null);
  const [cartError, setCartError] = useState('');

  useEffect(() => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(CART_KEY) || 'null'); } catch {}

    if (editData) {
      setEditKode(editData.kode);
      setEditCatatan(editData.catatan || '');
      setKuahId(editData.kuahId ?? null);
      setLevel(editData.level ?? 0);

      const init = {};
      Object.entries(editData.items || {}).forEach(([id, qty]) => {
        const m = menuFlat[id];
        if (m && !m.habis) {
          init[id] = {
            id: +id,
            nama: m.nama,
            harga: +m.harga,
            qty: clampQty(qty),
            catatan: editData.itemCatatan?.[id] || '',
          };
        }
      });
      setItems(init);
    } else if (saved && !saved.editKode) {
      setKuahId(saved.kuahId ?? null);
      setLevel(saved.level ?? 0);

      const init = {};
      Object.entries(saved.items || {}).forEach(([id, it]) => {
        if (!it || typeof it !== 'object') return;
        const m = menuFlat[id];
        init[id] = {
          id: +id,
          nama: it.nama || m?.nama || '',
          harga: Number(it.harga ?? m?.harga ?? 0),
          qty: clampQty(it.qty),
          catatan: it.catatan || '',
        };
      });
      setItems(init);
    }

    setHydrated(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const kuah = kuahList.find(k => k.id === kuahId);
  const totals = useMemo(() => {
    let sub = 0, count = 0;
    Object.values(items).forEach(it => { sub += it.harga * it.qty; count += it.qty; });
    const sur = Number((levelMap || {})[level] || 0);
    const kuahHarga = kuah ? +kuah.harga : 0;
    return { sub, count, sur, kuahHarga, total: sub + kuahHarga + sur };
  }, [items, kuah, level, levelMap]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(CART_KEY, JSON.stringify({
      items, kuahId, kuahNama: kuah?.nama || '', kuahHarga: kuah ? +kuah.harga : 0,
      level, editKode, editCatatan,
    }));
  }, [hydrated, items, kuahId, kuah, level, editKode, editCatatan]);

  // Tutup editor item otomatis bila item dihapus dari keranjang.
  useEffect(() => {
    if (editItemId !== null && !items[editItemId]) setEditItemId(null);
  }, [items, editItemId]);

  useEffect(() => {
    if (!cartOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setCartOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [cartOpen]);

  const add = (m) => {
    if (m.habis) return;
    setCartError('');
    setItems(prev => ({
      ...prev,
      [m.id]: {
        id: m.id,
        nama: m.nama,
        harga: +m.harga,
        qty: Math.min(99, (prev[m.id]?.qty || 0) + 1),
        catatan: prev[m.id]?.catatan || '',
      },
    }));
  };

  const sub = (id) => setItems(prev => {
    const it = prev[id];
    if (!it) return prev;
    const next = { ...prev };
    if (it.qty <= 1) delete next[id]; else next[id] = { ...it, qty: it.qty - 1 };
    return next;
  });

  const removeItem = (id) => setItems(prev => {
    const next = { ...prev };
    delete next[id];
    return next;
  });

  const setItemNote = (id, catatan) => setItems(prev => {
    if (!prev[id]) return prev;
    return { ...prev, [id]: { ...prev[id], catatan } };
  });

  const openCart = () => {
    setEditItemId(null);
    setCartOpen(true);
  };

  const checkout = () => {
    if (!totals.count) {
      setCartError('Keranjang masih kosong. Pilih minimal satu bahan.');
      setCartOpen(true);
      return;
    }
    if (!kuahId) {
      setCartError('Pilih jenis kuah terlebih dahulu.');
      setCartOpen(true);
      return;
    }
    setCartError('');
    router.visit('/checkout');
  };

  const cartItems = useMemo(
    () => Object.values(items).sort((a, b) => a.id - b.id),
    [items],
  );

  return (
    <AppLayout>
      <Head title={editData ? 'Ubah Pesanan' : 'Pilih Menu'} />
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h2 className="fw-bold mb-0">{editData ? 'Ubah Pesanan' : 'Pilih Bahan Seblak'}</h2>
          <div className="text-secondary">{nama} · {tipe === 'takeaway' ? 'Bawa Pulang' : `Meja ${meja}`}{editData ? ` · ${editData.kode}` : ''}</div>
        </div>
        <Link href={editData ? `/sukses/${editData.kode}` : '/'} className="btn btn-outline-secondary btn-sm">{editData ? 'Batal' : 'Ubah Data'}</Link>
      </div>

      {editInvalid && <div className="alert alert-warning">Pesanan tidak dapat diubah (mungkin sudah diproses kasir).</div>}
      {editData && <div className="alert alert-info">Mengubah pesanan <strong>{editData.kode}</strong>. Simpan perubahan saat checkout.</div>}

      <div className="card card-soft mb-3"><div className="card-body">
        <h5 className="fw-semibold mb-3">Jenis Kuah</h5>
        <div className="row g-2">
          {kuahList.map(k => (
            <div className="col-6 col-md-4" key={k.id}>
              <button type="button" className={`btn w-100 text-start border ${kuahId===k.id?'btn-brand':'btn-light'}`} onClick={() => setKuahId(k.id)}>
                <div className="fw-semibold">{k.nama}</div>
                <small className={kuahId===k.id?'text-white-50':'text-secondary'}>{k.harga > 0 ? rp(k.harga) : 'Gratis'}</small>
              </button>
            </div>
          ))}
        </div>
        <hr />
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <label className="form-label fw-semibold mb-0">Tingkat Pedas: Level {level} {levelNamaMap?.[level] ? `(${levelNamaMap[level]})` : ''}</label>
          <span className="spice-pill" style={{ background: SPICE_LEVELS[level].color, color: level >= 4 ? '#fff' : '#450a0a' }}>
            <i className="bi bi-fire"></i>{SPICE_LEVELS[level].label}
          </span>
        </div>
        <input type="range" className="form-range spice-range" min="0" max="5" step="1" value={level} onChange={e => setLevel(+e.target.value)} />
        <SpiceScale level={level} onChange={setLevel} />
      </div></div>

      {kategori.map(k => (
        <div className="mb-4" key={k.id}>
          <h5 className="fw-bold text-brand mb-2">{k.nama}</h5>
          <div className="row g-2">
            {k.items.map(m => (
              <div className="col-12 col-md-6" key={m.id}>
                <div className={`card menu-card border-0 h-100 ${m.habis ? 'opacity-75' : ''}`}>
                  <div className="card-body d-flex justify-content-between align-items-center gap-2 py-2">
                    <div>
                      <div className="fw-semibold">{m.nama} {m.habis && <span className="badge text-bg-danger ms-1">Habis</span>}</div>
                      <div className="text-secondary small">{rp(m.harga)}</div>
                    </div>
                    {!m.habis ? (
                      <div className="input-group input-group-sm" style={{ width: 120 }}>
                        <button className="btn btn-outline-danger" type="button" onClick={() => sub(m.id)} aria-label={`Kurangi ${m.nama}`}>−</button>
                        <span className="input-group-text bg-white justify-content-center" style={{ minWidth: 40 }}>{items[m.id]?.qty || 0}</span>
                        <button className="btn btn-brand" type="button" onClick={() => add(m)} aria-label={`Tambah ${m.nama}`}>+</button>
                      </div>
                    ) : <span className="small text-danger fw-semibold">Tidak tersedia</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      <div style={{ height: 100 }} />
      <div className="fixed-bottom cart-bottom-bar py-2">
        <div className="container d-flex gap-2 align-items-center">
          <button type="button" className="cart-summary flex-grow-1" onClick={openCart} aria-label="Buka detail keranjang">
            <div className="small cart-bar-label">Keranjang <strong className="text-white">{totals.count}</strong> item</div>
            <div className="fw-bold fs-5">{rp(totals.total)}</div>
          </button>
          <button type="button" className="btn btn-outline-light d-inline-flex align-items-center gap-1" onClick={openCart}>
            <i className="bi bi-cart3"></i>
            <span className="d-none d-sm-inline">Keranjang</span>
          </button>
          <button type="button" className="btn btn-light btn-lg fw-bold text-brand" onClick={checkout}>Lanjut Pesan</button>
        </div>
      </div>

      {cartOpen && (
        <>
          <div className="cart-backdrop" onClick={() => setCartOpen(false)} />
          <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Detail keranjang pesanan">
            <div className="cart-drawer-header d-flex justify-content-between align-items-center">
              <div>
                <h5 className="fw-bold mb-0">Keranjang Pesanan</h5>
                <div className="small text-secondary">{totals.count} item · {rp(totals.total)}</div>
              </div>
              <button type="button" className="btn btn-sm btn-light border" onClick={() => setCartOpen(false)} aria-label="Tutup keranjang">
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            <div className="cart-drawer-body">
              <div className="cart-option-box mb-3">
                <h6 className="fw-bold mb-2">Opsi Pesanan</h6>
                <label className="form-label small fw-semibold mb-1" htmlFor="cart-kuah">Jenis Kuah</label>
                <select
                  id="cart-kuah"
                  className="form-select form-select-sm mb-3"
                  value={kuahId ?? ''}
                  onChange={e => { setKuahId(e.target.value ? +e.target.value : null); setCartError(''); }}
                >
                  <option value="">Pilih kuah…</option>
                  {kuahList.map(k => (
                    <option key={k.id} value={k.id}>{k.nama} {k.harga > 0 ? `(+${rp(k.harga)})` : '(Gratis)'}</option>
                  ))}
                </select>

                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <label className="form-label small fw-semibold mb-0" htmlFor="cart-level">
                    Tingkat Pedas: Level {level}{levelNamaMap?.[level] ? ` (${levelNamaMap[level]})` : ''}
                  </label>
                  <span className="spice-pill" style={{ background: SPICE_LEVELS[level].color, color: level >= 4 ? '#fff' : '#450a0a' }}>
                    <i className="bi bi-fire"></i>{SPICE_LEVELS[level].label}
                  </span>
                </div>
                <input id="cart-level" type="range" className="form-range spice-range" min="0" max="5" step="1" value={level} onChange={e => setLevel(+e.target.value)} />
                <SpiceScale level={level} onChange={setLevel} />

                <label className="form-label small fw-semibold mb-1" htmlFor="cart-note">Catatan Pesanan</label>
                <input
                  id="cart-note"
                  className="form-control form-control-sm"
                  value={editCatatan}
                  maxLength={255}
                  placeholder="Contoh: jangan pakai bawang"
                  onChange={e => setEditCatatan(e.target.value)}
                />
              </div>

              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="fw-bold mb-0">Item Pesanan</h6>
                <span className="badge text-bg-light border text-secondary">{cartItems.length} jenis</span>
              </div>

              {cartItems.length === 0 ? (
                <div className="text-center text-secondary py-5">
                  <i className="bi bi-cart-x display-6 d-block mb-2"></i>
                  <div className="fw-semibold text-dark">Keranjang masih kosong</div>
                  <div className="small">Tambahkan bahan seblak dari daftar menu.</div>
                  <button type="button" className="btn btn-outline-secondary btn-sm mt-3" onClick={() => setCartOpen(false)}>Pilih Menu</button>
                </div>
              ) : cartItems.map(it => (
                <div className="cart-item" key={it.id}>
                  <div className="d-flex justify-content-between gap-2">
                    <div className="cart-item-info">
                      <div className="fw-semibold text-break">{it.nama}</div>
                      <div className="small text-secondary">{rp(it.harga)} / item</div>
                      {it.catatan && (
                        <div className="small text-brand mt-1"><i className="bi bi-chat-left-text me-1"></i>{it.catatan}</div>
                      )}
                    </div>
                    <div className="text-end">
                      <div className="input-group input-group-sm justify-content-end" style={{ width: 118 }}>
                        <button className="btn btn-outline-danger" type="button" onClick={() => sub(it.id)} aria-label={`Kurangi ${it.nama}`}>−</button>
                        <span className="input-group-text bg-white justify-content-center" style={{ minWidth: 36 }}>{it.qty}</span>
                        <button className="btn btn-brand" type="button" onClick={() => add(it)} aria-label={`Tambah ${it.nama}`}>+</button>
                      </div>
                      <div className="fw-bold mt-1">{rp(it.harga * it.qty)}</div>
                    </div>
                  </div>

                  <div className="d-flex justify-content-between align-items-center mt-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-secondary p-0 text-decoration-none"
                      onClick={() => setEditItemId(editItemId === it.id ? null : it.id)}
                    >
                      <i className="bi bi-pencil-square me-1"></i>{editItemId === it.id ? 'Tutup' : 'Edit item'}
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeItem(it.id)}>
                      <i className="bi bi-trash me-1"></i>Hapus
                    </button>
                  </div>

                  {editItemId === it.id && (
                    <div className="mt-2 pt-2 border-top">
                      <label className="form-label small fw-semibold mb-1" htmlFor={`item-note-${it.id}`}>Catatan item (opsional)</label>
                      <input
                        id={`item-note-${it.id}`}
                        className="form-control form-control-sm"
                        value={it.catatan || ''}
                        maxLength={100}
                        placeholder="Contoh: tanpa sawi, kuah dipisah"
                        onChange={e => setItemNote(it.id, e.target.value)}
                      />
                      <div className="small text-secondary mt-1">
                        Kuah &amp; level pedas berlaku untuk seluruh pesanan dan dapat diubah di bagian Opsi Pesanan.
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="cart-drawer-footer">
              {cartError && <div className="alert alert-warning py-2 small mb-2">{cartError}</div>}
              <div className="d-flex justify-content-between small text-secondary"><span>Subtotal item</span><span>{rp(totals.sub)}</span></div>
              {kuah && (
                <div className="d-flex justify-content-between small text-secondary">
                  <span>Kuah {kuah.nama}</span>
                  <span>{totals.kuahHarga > 0 ? rp(totals.kuahHarga) : 'Gratis'}</span>
                </div>
              )}
              {totals.sur > 0 && (
                <div className="d-flex justify-content-between small text-secondary">
                  <span>Biaya Tambahan Level {level}</span>
                  <span>{rp(totals.sur)}</span>
                </div>
              )}
              <div className="d-flex justify-content-between fs-5 mt-2 mb-3">
                <span className="fw-semibold">Total</span>
                <strong className="text-brand">{rp(totals.total)}</strong>
              </div>
              <button type="button" className="btn btn-brand btn-lg w-100" onClick={checkout} disabled={!totals.count}>
                Lanjut ke Konfirmasi <i className="bi bi-arrow-right ms-1"></i>
              </button>
              <div className="small text-secondary text-center mt-2">Pembayaran tunai dilakukan di kasir.</div>
            </div>
          </aside>
        </>
      )}
    </AppLayout>
  );
}
