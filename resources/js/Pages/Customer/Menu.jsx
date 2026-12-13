import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { fotoMenuSrc } from '../../config/fotoMenu';

const CART_KEY = 'seblak_cart';
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const clampQty = (value) => Math.min(99, Math.max(1, parseInt(value, 10) || 1));

// Label tab yang lebih ringkas dari nama kategori master.
const TAB_LABEL = { FRZ: 'Frozen Food & Olahan Daging' };
const tabLabel = (kategori) => TAB_LABEL[kategori.kode] || kategori.nama;

const SPICE_LEVELS = [
  { label: 'Adem Ayem', short: 'Adem', color: '#f9a8d4' },
  { label: 'Hangat', short: 'Hangat', color: '#fca5a5' },
  { label: 'Hangat Manja', short: 'Manja', color: '#fb923c' },
  { label: 'Pedas Galak', short: 'Galak', color: '#f97316' },
  { label: 'Bencana', short: 'Bencana', color: '#dc2626' },
  { label: 'Pedas Kiamat', short: 'Kiamat', color: '#450a0a' },
];

// Nilai `id` hanya dipakai untuk state tampilan & localStorage. Payload ke
// backend tetap memakai `level` numerik dan `kuah_id` yang sudah ada.
const JENIS_SEBLAK = [
  { id: 'nyemek', nama: 'Nyemek', desc: 'Kuah mengental, bumbu meresap', icon: 'bi-fire' },
  { id: 'kuah', nama: 'Kuah', desc: 'Kuah melimpah, gurih hangat', icon: 'bi-cup-hot' },
];

const RASA = [
  { id: 'manis', nama: 'Manis', icon: 'bi-heart' },
  { id: 'asin', nama: 'Asin', icon: 'bi-droplet' },
  { id: 'gurih', nama: 'Gurih', icon: 'bi-stars' },
  { id: 'pedas-manis', nama: 'Pedas Manis', icon: 'bi-fire' },
  { id: 'gurih-manis', nama: 'Gurih Manis', icon: 'bi-emoji-smile' },
  { id: 'asin-manis', nama: 'Asin Manis', icon: 'bi-sun' },
];

const KUAH_ICONS = ['bi-cup-hot', 'bi-thermometer-sun', 'bi-bowl-hot', 'bi-fire'];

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
          title={`Level ${l} — ${s.label}`}
          data-level={l}
        >
          <span className="spice-dot" style={{ '--spice-color': s.color }} />
          <span className="spice-step-label">L{l}</span>
          <span className="spice-step-name">{s.short}</span>
        </button>
      ))}
    </div>
  );
}

function CategoryNav({ kategori }) {
  const [active, setActive] = useState('all');
  const [navHeight, setNavHeight] = useState(56);
  const scrollRef = useRef(null);

  useEffect(() => {
    const navbar = document.querySelector('.navbar-app');

    if (!navbar) return undefined;

    const update = () => {
      const height = Math.round(navbar.getBoundingClientRect().height) || 56;
      setNavHeight(height);
      document.documentElement.style.setProperty('--menu-cat-top', `${height}px`);
    };

    update();
    window.addEventListener('resize', update);

    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    const sections = kategori
      .map((k) => document.getElementById(`kategori-${k.id}`))
      .filter(Boolean);

    if (!sections.length || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];

      if (visible) setActive(visible.target.dataset.kategoriId);
    }, {
      rootMargin: `-${navHeight + 80}px 0px -55% 0px`,
      threshold: 0,
    });

    sections.forEach((section) => observer.observe(section));

    return () => observer.disconnect();
  }, [kategori, navHeight]);

  useEffect(() => {
    const pill = scrollRef.current?.querySelector('.menu-cat-pill.active');
    pill?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [active]);

  const go = (id) => {
    setActive(String(id));
    const target = id === 'all'
      ? document.getElementById('menu-kategori-mulai')
      : document.getElementById(`kategori-${id}`);

    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <nav className="menu-cat-nav" id="menu-kategori-nav" aria-label="Navigasi kategori menu">
      <div className="menu-cat-scroll" ref={scrollRef}>
        <button
          type="button"
          className={`menu-cat-pill${active === 'all' ? ' active' : ''}`}
          onClick={() => go('all')}
        >
          Semua
        </button>
        {kategori.map((k) => (
          <button
            type="button"
            key={k.id}
            className={`menu-cat-pill${active === String(k.id) ? ' active' : ''}`}
            onClick={() => go(k.id)}
          >
            {tabLabel(k)}
          </button>
        ))}
      </div>
    </nav>
  );
}

function MenuPhoto({ item }) {
  const src = fotoMenuSrc(item);
  const [failed, setFailed] = useState(false);

  useEffect(() => { setFailed(false); }, [src]);

  // Slot foto: tanpa `src`, kartu memakai placeholder netral yang siap diisi
  // lewat upload Stok/Menu atau peta manual di `resources/js/config/fotoMenu.js`.
  return (
    <div className="menu-photo" data-foto-slot={item.id}>
      {src && !failed ? (
        <img
          src={src}
          alt={item.nama}
          className="menu-photo-img"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="menu-photo-placeholder" role="img" aria-label={`Foto ${item.nama} belum tersedia`}>
          <i className="bi bi-image"></i>
          <span>Foto menu</span>
        </div>
      )}
      {item.habis && <span className="badge menu-photo-habis">Habis</span>}
    </div>
  );
}

export default function Menu({ nama, tipe, meja, kategori, kuahList, menuFlat, levelMap, editData, editInvalid }) {
  const [kuahId, setKuahId] = useState(null);
  const [level, setLevel] = useState(0);
  const [jenis, setJenis] = useState('kuah');
  const [rasa, setRasa] = useState('gurih');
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

    if (saved) {
      setJenis(saved.jenis || 'kuah');
      setRasa(saved.rasa || 'gurih');
    }

    if (editData) {
      setEditKode(editData.kode);
      setEditCatatan(editData.catatan || '');
      setKuahId(editData.kuahId ?? null);
      setLevel(editData.level ?? 0);
      setJenis(editData.jenisSeblak || saved?.jenis || 'kuah');
      setRasa(editData.rasa || saved?.rasa || 'gurih');

      const init = {};
      Object.entries(editData.items || {}).forEach(([id, qty]) => {
        const m = menuFlat[id];
        if (m && !m.habis) {
          init[id] = {
            id: +id,
            nama: m.nama,
            harga: +m.harga,
            satuan: m.satuan || 'item',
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
          satuan: it.satuan || m?.satuan || 'item',
          qty: clampQty(it.qty),
          catatan: it.catatan || '',
        };
      });
      setItems(init);
    }

    setHydrated(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const kuah = kuahList.find(k => k.id === kuahId);
  const levelInfo = SPICE_LEVELS[level] || SPICE_LEVELS[0];
  const jenisInfo = JENIS_SEBLAK.find(j => j.id === jenis) || JENIS_SEBLAK[0];
  const rasaInfo = RASA.find(r => r.id === rasa) || RASA[0];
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
      level, jenis, rasa, editKode, editCatatan,
    }));
  }, [hydrated, items, kuahId, kuah, level, jenis, rasa, editKode, editCatatan]);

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
        satuan: m.satuan || 'item',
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
      <div className="menu-head d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
        <div className="menu-head-main">
          <span className="menu-eyebrow"><i className="bi bi-stars"></i> Racik seblak favoritmu</span>
          <h2 className="fw-bold mb-1">{editData ? 'Ubah Pesanan' : 'Pilih Bahan Seblak'}</h2>
          <div className="menu-customer-line d-flex flex-wrap align-items-center gap-2">
            <span className="menu-customer-chip">
              <span className="menu-avatar">{(nama || '?').charAt(0).toUpperCase()}</span>
              <span className="text-truncate">{nama}</span>
            </span>
            <span className="menu-mode-chip">
              <i className={`bi ${tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'}`}></i>
              {tipe === 'takeaway' ? 'Bawa Pulang' : `Meja ${meja}`}
            </span>
            {editData && (
              <span className="menu-mode-chip is-edit">
                <i className="bi bi-pencil-square"></i>{editData.kode}
              </span>
            )}
          </div>
        </div>
        <Link href={editData ? `/sukses/${editData.kode}` : '/'} className="btn btn-outline-brand btn-sm menu-edit-btn">
          <i className={`bi ${editData ? 'bi-x-lg' : 'bi-pencil-square'} me-1`}></i>
          {editData ? 'Batal' : 'Ubah Data'}
        </Link>
      </div>

      {editInvalid && <div className="alert alert-warning">Pesanan tidak dapat diubah (mungkin sudah diproses kasir).</div>}
      {editData && <div className="alert alert-info">Mengubah pesanan <strong>{editData.kode}</strong>. Simpan perubahan saat checkout.</div>}

      <div className="card card-soft menu-options-card mb-3">
        <div className="card-body">
          <div className="menu-options-head">
            <div>
              <h5 className="fw-bold mb-0">Jenis Kuah</h5>
              <div className="small text-secondary">Pilih kuah, tekstur, dan rasa racikanmu.</div>
            </div>
            <span className="menu-live-summary" aria-live="polite">
              <i className="bi bi-sliders2"></i>
              <span>{jenisInfo.nama}</span>
              <span className="menu-live-dot" />
              <span>{rasaInfo.nama}</span>
              <span className="menu-live-dot" />
              <span>L{level}</span>
            </span>
          </div>

          <div className="row g-2 mt-1">
            {kuahList.map((k, idx) => (
              <div className="col-6 col-md-3" key={k.id}>
                <button
                  type="button"
                  className={`menu-sauce-card${kuahId === k.id ? ' is-selected' : ''}`}
                  onClick={() => setKuahId(k.id)}
                  aria-pressed={kuahId === k.id}
                  data-kuah-id={k.id}
                >
                  <span className="menu-sauce-icon"><i className={`bi ${KUAH_ICONS[idx % KUAH_ICONS.length]}`}></i></span>
                  <span className="menu-sauce-body">
                    <span className="menu-sauce-name">{k.nama}</span>
                    <span className="menu-sauce-price">{k.harga > 0 ? rp(k.harga) : 'Gratis'}</span>
                  </span>
                  <span className="menu-sauce-check"><i className="bi bi-check-lg"></i></span>
                </button>
              </div>
            ))}
          </div>

          <hr className="menu-sep" />

          <div className="menu-option-block">
            <div className="menu-option-head">
              <div className="menu-option-title"><i className="bi bi-bowl-hot"></i> Jenis Seblak</div>
              <div className="menu-option-hint">Tekstur kuah</div>
            </div>
            <div className="row g-2">
              {JENIS_SEBLAK.map(j => (
                <div className="col-6" key={j.id}>
                  <button
                    type="button"
                    className={`menu-type-card${jenis === j.id ? ' is-selected' : ''}`}
                    onClick={() => setJenis(j.id)}
                    aria-pressed={jenis === j.id}
                    data-jenis={j.id}
                  >
                    <span className="menu-type-icon"><i className={`bi ${j.icon}`}></i></span>
                    <span className="menu-type-body">
                      <span className="menu-type-name">{j.nama}</span>
                      <span className="menu-type-desc">{j.desc}</span>
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="menu-option-block mt-3">
            <div className="menu-option-head">
              <div className="menu-option-title"><i className="bi bi-stars"></i> Rasa</div>
              <div className="menu-option-hint">Pilih satu rasa utama</div>
            </div>
            <div className="menu-rasa-grid" role="group" aria-label="Pilih rasa seblak">
              {RASA.map(r => (
                <button
                  type="button"
                  key={r.id}
                  className={`menu-rasa-chip${rasa === r.id ? ' is-selected' : ''}`}
                  onClick={() => setRasa(r.id)}
                  aria-pressed={rasa === r.id}
                  data-rasa={r.id}
                >
                  <i className={`bi ${r.icon}`}></i>{r.nama}
                </button>
              ))}
            </div>
          </div>

          <hr className="menu-sep" />

          <div className="menu-level-block">
            <div className="menu-level-head">
              <label className="menu-level-title" htmlFor="menu-level">
                Tingkat Pedas: Level {level} <span>({levelInfo.label})</span>
              </label>
              <span className="spice-pill" data-level={level} style={{ background: levelInfo.color, color: level >= 4 ? '#fff' : '#450a0a' }}>
                <i className="bi bi-fire"></i>{levelInfo.label}
              </span>
            </div>
            <input
              id="menu-level"
              type="range"
              className="form-range spice-range"
              min="0"
              max="5"
              step="1"
              value={level}
              onChange={e => setLevel(+e.target.value)}
              aria-valuetext={`Level ${level} ${levelInfo.label}`}
            />
            <SpiceScale level={level} onChange={setLevel} />
          </div>
        </div>
      </div>

      <CategoryNav kategori={kategori} />
      <div id="menu-kategori-mulai" className="menu-cat-anchor" aria-hidden="true" />

      {kategori.map(k => (
        <section className="menu-cat-section mb-4" id={`kategori-${k.id}`} data-kategori-id={k.id} key={k.id}>
          <div className="menu-section-head">
            <div className="d-flex align-items-center gap-2">
              <span className="menu-section-bar" />
              <h5 className="fw-bold text-brand mb-0">{k.nama}</h5>
            </div>
            <span className="menu-count-chip">{k.items.length} pilihan</span>
          </div>
          <div className="row g-3">
            {k.items.map(m => (
              <div className="col-12 col-sm-6 col-lg-4" key={m.id}>
                <div className={`card menu-card menu-item-card border-0 h-100 ${m.habis ? 'opacity-75' : ''}`} data-menu-id={m.id}>
                  <MenuPhoto item={m} />
                  <div className="card-body p-3">
                    <div className="menu-item-top">
                      <div className="fw-semibold text-break">{m.nama}</div>
                      <span className={`menu-stock${m.habis ? ' is-off' : ' is-on'}`}>
                        <i className={`bi ${m.habis ? 'bi-x-circle' : 'bi-check-circle-fill'}`}></i>
                        {m.habis ? 'Habis' : 'Tersedia'}
                      </span>
                    </div>
                    <div className="text-brand fw-bold mt-1 menu-price">{rp(m.harga)}</div>
                    <div className="d-flex justify-content-between align-items-center gap-2 mt-auto pt-3">
                      <small className="text-secondary">per {m.satuan || 'item'}</small>
                      {!m.habis ? (
                        <div className="input-group input-group-sm menu-qty">
                          <button className="btn btn-outline-danger" type="button" onClick={() => sub(m.id)} aria-label={`Kurangi ${m.nama}`}>−</button>
                          <span className="input-group-text bg-white justify-content-center" style={{ minWidth: 40 }}>{items[m.id]?.qty || 0}</span>
                          <button className="btn btn-brand" type="button" onClick={() => add(m)} aria-label={`Tambah ${m.nama}`}>+</button>
                        </div>
                      ) : <span className="small text-danger fw-semibold">Tidak tersedia</span>}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className="menu-page-end" />
      <div className="fixed-bottom cart-bottom-bar py-2">
        <div className="container d-flex gap-2 align-items-center">
          <button type="button" className="cart-summary flex-grow-1" onClick={openCart} aria-label="Buka detail keranjang">
            <div className="small cart-bar-label"><i className="bi bi-basket2 me-1"></i>Keranjang <strong className="text-white">{totals.count}</strong> item</div>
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
                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="cart-jenis">Jenis Seblak</label>
                    <select
                      id="cart-jenis"
                      className="form-select form-select-sm"
                      value={jenis}
                      onChange={e => setJenis(e.target.value)}
                    >
                      {JENIS_SEBLAK.map(j => <option key={j.id} value={j.id}>{j.nama}</option>)}
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="cart-rasa">Rasa</label>
                    <select
                      id="cart-rasa"
                      className="form-select form-select-sm"
                      value={rasa}
                      onChange={e => setRasa(e.target.value)}
                    >
                      {RASA.map(r => <option key={r.id} value={r.id}>{r.nama}</option>)}
                    </select>
                  </div>
                </div>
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
                    Tingkat Pedas: Level {level} <span className="text-secondary">({levelInfo.label})</span>
                  </label>
                  <span className="spice-pill" data-level={level} style={{ background: levelInfo.color, color: level >= 4 ? '#fff' : '#450a0a' }}>
                    <i className="bi bi-fire"></i>{levelInfo.label}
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
                      <div className="small text-secondary">{rp(it.harga)} / {it.satuan || 'item'}</div>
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
