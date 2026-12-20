import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import CustomerProfileForm from '../../Components/CustomerProfileForm';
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

const jenisInfo = (id) => JENIS_SEBLAK.find((j) => j.id === id) || JENIS_SEBLAK[0];
const rasaInfo = (id) => RASA.find((r) => r.id === id) || RASA[0];
const levelInfo = (level) => SPICE_LEVELS[level] || SPICE_LEVELS[0];

/** Satu orang dengan racikan dan keranjangnya sendiri. */
const orangBaru = (nama = '') => ({
  nama: nama || '',
  kuahId: null,
  level: 0,
  jenis: 'kuah',
  rasa: 'gurih',
  catatan: '',
  items: {},
});

/** Normalisasi item dari localStorage maupun data edit pesanan lama. */
function normalItems(raw, menuFlat, catatanMap) {
  const hasil = {};
  Object.entries(raw || {}).forEach(([id, nilai]) => {
    const menu = menuFlat?.[id];
    if (nilai && typeof nilai === 'object') {
      hasil[id] = {
        id: +id,
        nama: nilai.nama || menu?.nama || '',
        harga: Number(nilai.harga ?? menu?.harga ?? 0),
        satuan: nilai.satuan || menu?.satuan || 'item',
        qty: clampQty(nilai.qty),
        catatan: nilai.catatan || catatanMap?.[id] || '',
      };
      return;
    }
    if (!menu || menu.habis) return;
    hasil[id] = {
      id: +id,
      nama: menu.nama,
      harga: +menu.harga,
      satuan: menu.satuan || 'item',
      qty: clampQty(nilai),
      catatan: catatanMap?.[id] || '',
    };
  });
  return hasil;
}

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

export default function Menu({
  nama, panggilan, orang, needsProfile, qr, scanLocked, scanSumber, mejaList, tipe, meja,
  kategori, kuahList, menuFlat, levelMap, editData, editInvalid,
}) {
  const [people, setPeople] = useState(() => (
    (orang?.length ? orang : [nama || '']).map((nm) => orangBaru(nm))
  ));
  const [active, setActive] = useState(0);
  const [editKode, setEditKode] = useState(null);
  const [editCatatan, setEditCatatan] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [profileOpen, setProfileOpen] = useState(Boolean(needsProfile));
  const [cartOpen, setCartOpen] = useState(false);
  const [editItemKey, setEditItemKey] = useState(null);
  const [cartError, setCartError] = useState('');

  // Muat keranjang sekali saat halaman dibuka. Data pelanggan dari sesi
  // menjadi acuan jumlah orang; racikan lama dipetakan berdasarkan urutan.
  useEffect(() => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(CART_KEY) || 'null'); } catch { saved = null; }

    const namaAwal = (orang?.length ? orang : [nama || '']);

    if (editData?.orang?.length) {
      setPeople(editData.orang.map((p) => ({
        nama: p.nama || '',
        kuahId: p.kuahId ?? null,
        level: Number(p.level) || 0,
        jenis: p.jenisSeblak || 'kuah',
        rasa: p.rasa || 'gurih',
        catatan: p.catatan || '',
        items: normalItems(p.items, menuFlat, p.itemCatatan),
      })));
      setEditKode(editData.kode);
      setEditCatatan(editData.catatan || '');
      setHydrated(true);
      return;
    }

    const savedOrang = !needsProfile && Array.isArray(saved?.orang) ? saved.orang : null;
    const savedTunggal = !needsProfile && saved && !Array.isArray(saved.orang) ? saved : null;

    const hasil = namaAwal.map((nm, i) => {
      const sp = savedOrang?.[i];
      if (sp) {
        return {
          nama: nm || sp.nama || '',
          kuahId: sp.kuahId ?? null,
          level: Number(sp.level) || 0,
          jenis: sp.jenis || 'kuah',
          rasa: sp.rasa || 'gurih',
          catatan: sp.catatan || '',
          items: normalItems(sp.items, menuFlat),
        };
      }
      if (i === 0 && savedTunggal) {
        return {
          nama: nm || '',
          kuahId: savedTunggal.kuahId ?? null,
          level: Number(savedTunggal.level) || 0,
          jenis: savedTunggal.jenis || 'kuah',
          rasa: savedTunggal.rasa || 'gurih',
          catatan: '',
          items: normalItems(savedTunggal.items, menuFlat),
        };
      }
      return orangBaru(nm);
    });

    setPeople(hasil);
    setActive(Math.max(0, Math.min(Number(saved?.active) || 0, hasil.length - 1)));
    if (!needsProfile && (savedOrang || savedTunggal)?.editKode) setEditKode(saved.editKode);
    if (!needsProfile && saved?.editCatatan) setEditCatatan(saved.editCatatan);
    setHydrated(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Samakan nama orang dengan data sesi setelah pelanggan menyimpan form.
  const orangKey = JSON.stringify(orang || []);
  useEffect(() => {
    if (!hydrated || editData || !orang?.length) return;
    setPeople((prev) => {
      const sama = prev.length === orang.length && prev.every((p, i) => p.nama === orang[i]);
      if (sama) return prev;
      return orang.map((nm, i) => ({ ...(prev[i] || orangBaru(nm)), nama: nm }));
    });
    setActive((a) => Math.min(a, Math.max(0, orang.length - 1)));
  }, [orangKey, hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  // Simpan keranjang multi-orang ke localStorage.
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(CART_KEY, JSON.stringify({
      version: 2, orang: people, editKode, editCatatan, active,
    }));
  }, [hydrated, people, editKode, editCatatan, active]);

  // Tutup editor item otomatis bila item dihapus dari keranjang.
  useEffect(() => {
    if (!editItemKey) return;
    const [idx, id] = editItemKey.split(':');
    if (!people[+idx]?.items?.[id]) setEditItemKey(null);
  }, [people, editItemKey]);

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

  const current = people[active] || people[0] || orangBaru();
  const kuah = kuahList.find((k) => k.id === current.kuahId);
  const aktifJenis = jenisInfo(current.jenis);
  const aktifRasa = rasaInfo(current.rasa);
  const aktifLevel = levelInfo(current.level);

  const totalsPerOrang = useMemo(() => people.map((p) => {
    let sub = 0;
    let count = 0;
    Object.values(p.items || {}).forEach((it) => { sub += it.harga * it.qty; count += it.qty; });
    const pKuah = kuahList.find((k) => k.id === p.kuahId);
    const sur = Number((levelMap || {})[p.level] || 0);
    const kuahHarga = pKuah ? +pKuah.harga : 0;
    return { sub, count, sur, kuahHarga, total: sub + kuahHarga + sur };
  }), [people, kuahList, levelMap]);

  const totals = useMemo(() => totalsPerOrang.reduce((acc, t) => ({
    sub: acc.sub + t.sub,
    count: acc.count + t.count,
    sur: acc.sur + t.sur,
    kuahHarga: acc.kuahHarga + t.kuahHarga,
    total: acc.total + t.total,
  }), { sub: 0, count: 0, sur: 0, kuahHarga: 0, total: 0 }), [totalsPerOrang]);

  const ubahOrang = (index, patch) => {
    setPeople((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const tambahItem = (index, m) => {
    if (m.habis) return;
    setCartError('');
    setPeople((prev) => prev.map((p, i) => {
      if (i !== index) return p;
      return {
        ...p,
        items: {
          ...p.items,
          [m.id]: {
            id: m.id,
            nama: m.nama,
            harga: +m.harga,
            satuan: m.satuan || 'item',
            qty: Math.min(99, (p.items[m.id]?.qty || 0) + 1),
            catatan: p.items[m.id]?.catatan || '',
          },
        },
      };
    }));
  };

  const ubahQty = (index, id, delta) => {
    setPeople((prev) => prev.map((p, i) => {
      if (i !== index) return p;
      const it = p.items[id];
      if (!it) return p;
      const items = { ...p.items };
      const qty = it.qty + delta;
      if (qty <= 0) delete items[id];
      else items[id] = { ...it, qty: Math.min(99, qty) };
      return { ...p, items };
    }));
  };

  const hapusItem = (index, id) => {
    setPeople((prev) => prev.map((p, i) => {
      if (i !== index) return p;
      const items = { ...p.items };
      delete items[id];
      return { ...p, items };
    }));
  };

  const catatanItem = (index, id, catatan) => {
    setPeople((prev) => prev.map((p, i) => {
      if (i !== index || !p.items[id]) return p;
      return { ...p, items: { ...p.items, [id]: { ...p.items[id], catatan } } };
    }));
  };

  const bukaKeranjang = () => {
    setEditItemKey(null);
    setCartOpen(true);
  };

  const checkout = () => {
    if (!people.length || !totals.count) {
      setCartError('Keranjang masih kosong. Pilih minimal satu bahan.');
      setCartOpen(true);
      return;
    }
    if (people.some((p) => !p.nama.trim())) {
      setCartError('Lengkapi nama semua orang terlebih dahulu.');
      setProfileOpen(true);
      return;
    }
    const belum = people.findIndex((p, i) => totalsPerOrang[i].count === 0 || !p.kuahId);
    if (belum !== -1) {
      const p = people[belum];
      const alasan = totalsPerOrang[belum].count === 0 ? 'belum memilih bahan' : 'belum memilih kuah';
      setCartError(`${p.nama || `Orang ${belum + 1}`} ${alasan}.`);
      setActive(belum);
      setCartOpen(true);
      return;
    }
    setCartError('');
    router.visit('/checkout');
  };

  const tutupProfil = () => {
    setProfileOpen(false);
    setCartError('');
  };

  const tampilNama = people.length > 1
    ? `${people[0]?.nama || 'Pemesan'} +${people.length - 1}`
    : (people[0]?.nama || nama || 'Pemesan');

  return (
    <AppLayout>
      <Head title={editData ? 'Ubah Pesanan' : 'Pilih Menu'} />
      <div className="menu-head d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
        <div className="menu-head-main">
          <span className="menu-eyebrow"><i className="bi bi-stars"></i> Racik seblak favoritmu</span>
          <h2 className="fw-bold mb-1">{editData ? 'Ubah Pesanan' : 'Pilih Bahan Seblak'}</h2>
          <div className="menu-customer-line d-flex flex-wrap align-items-center gap-2">
            <span className="menu-customer-chip">
              <span className="menu-avatar">{(tampilNama || '?').charAt(0).toUpperCase()}</span>
              <span className="text-truncate">{tampilNama}</span>
              {people.length > 1 && <span className="menu-person-count">{people.length} orang</span>}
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
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline-brand btn-sm menu-edit-btn" onClick={() => { setProfileOpen(true); setCartError(''); }}>
            <i className="bi bi-people me-1"></i>Ubah Data / Orang
          </button>
          {editData && (
            <Link href={`/sukses/${editData.kode}`} className="btn btn-outline-secondary btn-sm menu-edit-btn">
              <i className="bi bi-x-lg me-1"></i>Batal
            </Link>
          )}
        </div>
      </div>

      {editInvalid && <div className="alert alert-warning">Pesanan tidak dapat diubah (mungkin sudah diproses kasir).</div>}
      {editData && <div className="alert alert-info">Mengubah pesanan <strong>{editData.kode}</strong>. Simpan perubahan saat checkout.</div>}

      {people.length > 0 && (
        <div className="person-switcher mb-3">
          <div className="person-switcher-label">
            <i className="bi bi-people-fill"></i> Pesanan untuk:
          </div>
          <div className="person-tabs" role="tablist" aria-label="Pilih orang yang sedang meracik">
            {people.map((p, i) => (
              <button
                type="button"
                key={i}
                role="tab"
                aria-selected={active === i}
                className={`person-tab${active === i ? ' is-active' : ''}${totalsPerOrang[i]?.count ? '' : ' is-empty'}`}
                onClick={() => setActive(i)}
              >
                <span className="person-tab-name">
                  <span className="menu-avatar">{((p.nama || '?').charAt(0)).toUpperCase()}</span>
                  {p.nama || `Orang ${i + 1}`}
                </span>
                <span className="person-tab-meta">
                  {totalsPerOrang[i]?.count || 0} item · {rp(totalsPerOrang[i]?.total || 0)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="card card-soft menu-options-card mb-3">
        <div className="card-body">
          <div className="menu-options-head">
            <div>
              <h5 className="fw-bold mb-0">Racikan {current.nama || `Orang ${active + 1}`}</h5>
              <div className="small text-secondary">Pilih kuah, tekstur, dan rasa racikan orang ini.</div>
            </div>
            <span className="menu-live-summary" aria-live="polite">
              <i className="bi bi-sliders2"></i>
              <span>{aktifJenis.nama}</span>
              <span className="menu-live-dot" />
              <span>{aktifRasa.nama}</span>
              <span className="menu-live-dot" />
              <span>L{current.level}</span>
            </span>
          </div>

          <div className="row g-2 mt-1">
            {kuahList.map((k, idx) => (
              <div className="col-6 col-md-3" key={k.id}>
                <button
                  type="button"
                  className={`menu-sauce-card${current.kuahId === k.id ? ' is-selected' : ''}`}
                  onClick={() => { ubahOrang(active, { kuahId: k.id }); setCartError(''); }}
                  aria-pressed={current.kuahId === k.id}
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
              {JENIS_SEBLAK.map((j) => (
                <div className="col-6" key={j.id}>
                  <button
                    type="button"
                    className={`menu-type-card${current.jenis === j.id ? ' is-selected' : ''}`}
                    onClick={() => ubahOrang(active, { jenis: j.id })}
                    aria-pressed={current.jenis === j.id}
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
              {RASA.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  className={`menu-rasa-chip${current.rasa === r.id ? ' is-selected' : ''}`}
                  onClick={() => ubahOrang(active, { rasa: r.id })}
                  aria-pressed={current.rasa === r.id}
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
                Tingkat Pedas: Level {current.level} <span>({aktifLevel.label})</span>
              </label>
              <span className="spice-pill" data-level={current.level} style={{ background: aktifLevel.color, color: current.level >= 4 ? '#fff' : '#450a0a' }}>
                <i className="bi bi-fire"></i>{aktifLevel.label}
              </span>
            </div>
            <input
              id="menu-level"
              type="range"
              className="form-range spice-range"
              min="0"
              max="5"
              step="1"
              value={current.level}
              onChange={(e) => ubahOrang(active, { level: +e.target.value })}
              aria-valuetext={`Level ${current.level} ${aktifLevel.label}`}
            />
            <SpiceScale level={current.level} onChange={(lvl) => ubahOrang(active, { level: lvl })} />
          </div>
        </div>
      </div>

      <CategoryNav kategori={kategori} />
      <div id="menu-kategori-mulai" className="menu-cat-anchor" aria-hidden="true" />

      {kategori.map((k) => (
        <section className="menu-cat-section mb-4" id={`kategori-${k.id}`} data-kategori-id={k.id} key={k.id}>
          <div className="menu-section-head">
            <div className="d-flex align-items-center gap-2">
              <span className="menu-section-bar" />
              <h5 className="fw-bold text-brand mb-0">{k.nama}</h5>
            </div>
            <span className="menu-count-chip">{k.items.length} pilihan</span>
          </div>
          <div className="row g-3">
            {k.items.map((m) => (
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
                          <button className="btn btn-outline-danger" type="button" onClick={() => ubahQty(active, m.id, -1)} aria-label={`Kurangi ${m.nama}`}>−</button>
                          <span className="input-group-text bg-white justify-content-center" style={{ minWidth: 40 }}>{current.items?.[m.id]?.qty || 0}</span>
                          <button className="btn btn-brand" type="button" onClick={() => tambahItem(active, m)} aria-label={`Tambah ${m.nama}`}>+</button>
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
          <button type="button" className="cart-summary flex-grow-1" onClick={bukaKeranjang} aria-label="Buka detail keranjang">
            <div className="small cart-bar-label">
              <i className="bi bi-basket2 me-1"></i>Keranjang <strong className="text-white">{totals.count}</strong> item
              {people.length > 1 && <span className="cart-bar-person"> · {people.length} orang</span>}
            </div>
            <div className="fw-bold fs-5">{rp(totals.total)}</div>
          </button>
          <button type="button" className="btn btn-outline-light d-inline-flex align-items-center gap-1" onClick={bukaKeranjang}>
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
                <div className="small text-secondary">
                  {totals.count} item · {people.length} orang · {rp(totals.total)}
                </div>
              </div>
              <button type="button" className="btn btn-sm btn-light border" onClick={() => setCartOpen(false)} aria-label="Tutup keranjang">
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            <div className="cart-drawer-body">
              <div className="cart-option-box mb-3">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                  <h6 className="fw-bold mb-0">Racikan {current.nama || `Orang ${active + 1}`}</h6>
                  <span className={`badge text-bg-light border ${current.kuahId ? 'text-success' : 'text-danger'}`}>
                    {current.kuahId ? 'Kuah dipilih' : 'Kuah belum dipilih'}
                  </span>
                </div>
                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="cart-jenis">Jenis Seblak</label>
                    <select
                      id="cart-jenis"
                      className="form-select form-select-sm"
                      value={current.jenis}
                      onChange={(e) => ubahOrang(active, { jenis: e.target.value })}
                    >
                      {JENIS_SEBLAK.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-semibold mb-1" htmlFor="cart-rasa">Rasa</label>
                    <select
                      id="cart-rasa"
                      className="form-select form-select-sm"
                      value={current.rasa}
                      onChange={(e) => ubahOrang(active, { rasa: e.target.value })}
                    >
                      {RASA.map((r) => <option key={r.id} value={r.id}>{r.nama}</option>)}
                    </select>
                  </div>
                </div>
                <label className="form-label small fw-semibold mb-1" htmlFor="cart-kuah">Jenis Kuah</label>
                <select
                  id="cart-kuah"
                  className="form-select form-select-sm mb-3"
                  value={current.kuahId ?? ''}
                  onChange={(e) => { ubahOrang(active, { kuahId: e.target.value ? +e.target.value : null }); setCartError(''); }}
                >
                  <option value="">Pilih kuah…</option>
                  {kuahList.map((k) => (
                    <option key={k.id} value={k.id}>{k.nama} {k.harga > 0 ? `(+${rp(k.harga)})` : '(Gratis)'}</option>
                  ))}
                </select>

                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <label className="form-label small fw-semibold mb-0" htmlFor="cart-level">
                    Tingkat Pedas: Level {current.level} <span className="text-secondary">({aktifLevel.label})</span>
                  </label>
                  <span className="spice-pill" data-level={current.level} style={{ background: aktifLevel.color, color: current.level >= 4 ? '#fff' : '#450a0a' }}>
                    <i className="bi bi-fire"></i>{aktifLevel.label}
                  </span>
                </div>
                <input id="cart-level" type="range" className="form-range spice-range" min="0" max="5" step="1" value={current.level} onChange={(e) => ubahOrang(active, { level: +e.target.value })} />
                <SpiceScale level={current.level} onChange={(lvl) => ubahOrang(active, { level: lvl })} />

                <label className="form-label small fw-semibold mb-1" htmlFor="cart-note">Catatan Pesanan</label>
                <input
                  id="cart-note"
                  className="form-control form-control-sm"
                  value={editCatatan}
                  maxLength={255}
                  placeholder="Contoh: jangan pakai bawang"
                  onChange={(e) => setEditCatatan(e.target.value)}
                />
              </div>

              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="fw-bold mb-0">Rincian per Orang</h6>
                <span className="badge text-bg-light border text-secondary">{people.length} orang · {totals.count} item</span>
              </div>

              {totals.count === 0 ? (
                <div className="text-center text-secondary py-5">
                  <i className="bi bi-cart-x display-6 d-block mb-2"></i>
                  <div className="fw-semibold text-dark">Keranjang masih kosong</div>
                  <div className="small">Tambahkan bahan seblak dari daftar menu.</div>
                  <button type="button" className="btn btn-outline-secondary btn-sm mt-3" onClick={() => setCartOpen(false)}>Pilih Menu</button>
                </div>
              ) : people.map((p, index) => {
                const t = totalsPerOrang[index];
                const pKuah = kuahList.find((k) => k.id === p.kuahId);
                const pLevel = levelInfo(p.level);
                const itemList = Object.values(p.items || {}).sort((a, b) => a.id - b.id);
                return (
                  <div className={`cart-person-group${index === active ? ' is-active' : ''}`} key={index}>
                    <div className="cart-person-head">
                      <button type="button" className="cart-person-name" onClick={() => setActive(index)}>
                        <span className="menu-avatar">{((p.nama || '?').charAt(0)).toUpperCase()}</span>
                        <span>
                          {p.nama || `Orang ${index + 1}`}
                          <small>Racikan {index + 1}</small>
                        </span>
                      </button>
                      <span className="cart-person-total">{rp(t.total)}</span>
                    </div>
                    <div className="cart-person-meta">
                      <span>{jenisInfo(p.jenis).nama}</span>
                      <span>{pKuah?.nama || 'Kuah belum dipilih'}</span>
                      <span>{rasaInfo(p.rasa).nama}</span>
                      <span>L{p.level} · {pLevel.short}</span>
                    </div>

                    {itemList.length === 0 ? (
                      <div className="small text-secondary fst-italic">Belum ada bahan untuk orang ini.</div>
                    ) : itemList.map((it) => {
                      const kunci = `${index}:${it.id}`;
                      return (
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
                                <button className="btn btn-outline-danger" type="button" onClick={() => ubahQty(index, it.id, -1)} aria-label={`Kurangi ${it.nama}`}>−</button>
                                <span className="input-group-text bg-white justify-content-center" style={{ minWidth: 36 }}>{it.qty}</span>
                                <button className="btn btn-brand" type="button" onClick={() => tambahItem(index, { ...it, habis: false })} aria-label={`Tambah ${it.nama}`}>+</button>
                              </div>
                              <div className="fw-bold mt-1">{rp(it.harga * it.qty)}</div>
                            </div>
                          </div>

                          <div className="d-flex justify-content-between align-items-center mt-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-link text-secondary p-0 text-decoration-none"
                              onClick={() => setEditItemKey(editItemKey === kunci ? null : kunci)}
                            >
                              <i className="bi bi-pencil-square me-1"></i>{editItemKey === kunci ? 'Tutup' : 'Edit item'}
                            </button>
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => hapusItem(index, it.id)}>
                              <i className="bi bi-trash me-1"></i>Hapus
                            </button>
                          </div>

                          {editItemKey === kunci && (
                            <div className="mt-2 pt-2 border-top">
                              <label className="form-label small fw-semibold mb-1" htmlFor={`item-note-${kunci}`}>Catatan item (opsional)</label>
                              <input
                                id={`item-note-${kunci}`}
                                className="form-control form-control-sm"
                                value={it.catatan || ''}
                                maxLength={100}
                                placeholder="Contoh: tanpa sawi, kuah dipisah"
                                onChange={(e) => catatanItem(index, it.id, e.target.value)}
                              />
                              <div className="small text-secondary mt-1">
                                Kuah &amp; level pedas berlaku untuk racikan {p.nama || `Orang ${index + 1}`} dan dapat diubah di bagian Racikan.
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <div className="cart-person-sub">
                      <span>Subtotal {t.count} item</span>
                      <strong>{rp(t.sub)}</strong>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="cart-drawer-footer">
              {cartError && <div className="alert alert-warning py-2 small mb-2">{cartError}</div>}
              <div className="d-flex justify-content-between small text-secondary"><span>Subtotal item ({totals.count})</span><span>{rp(totals.sub)}</span></div>
              {totals.kuahHarga > 0 && (
                <div className="d-flex justify-content-between small text-secondary"><span>Total kuah</span><span>{rp(totals.kuahHarga)}</span></div>
              )}
              {totals.sur > 0 && (
                <div className="d-flex justify-content-between small text-secondary"><span>Biaya tambahan level</span><span>{rp(totals.sur)}</span></div>
              )}
              <div className="d-flex justify-content-between fs-5 mt-2 mb-3">
                <span className="fw-semibold">Total keseluruhan</span>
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

      {profileOpen && (
        <>
          <div className="profile-backdrop" onClick={needsProfile ? undefined : tutupProfil} />
          <div className="profile-modal-wrap">
            <div className="card card-soft profile-modal-card">
              <div className="card-body p-4">
                <CustomerProfileForm
                  mejaList={mejaList}
                  initial={{ panggilan: panggilan || nama, nama: people[0]?.nama || nama, orang: people.map((p) => p.nama), tipe, meja }}
                  scan={{ qr, locked: scanLocked, sumber: scanSumber, tipe, meja }}
                  submitLabel="Simpan & Pilih Menu"
                  onCancel={needsProfile ? null : tutupProfil}
                  onSaved={tutupProfil}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </AppLayout>
  );
}
