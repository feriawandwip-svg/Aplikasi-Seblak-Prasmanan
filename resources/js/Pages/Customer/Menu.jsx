import { Head, Link, router } from '@inertiajs/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import CustomerProfileForm from '../../Components/CustomerProfileForm';
import ToppingName from '../../Components/ToppingName';
import { fotoMenuSrc } from '../../config/fotoMenu';
import { KATALOG_KEY } from '../../config/katalog';
import { LEVEL_LABELS, levelLabel, modeLabel } from '../../labels';
import { reportClientEvent } from '../../telemetry';

const CART_KEY = 'seblak_cart';
const KATALOG_REFRESH_MS = 8000;
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const clampQty = (value) => Math.min(99, Math.max(1, parseInt(value, 10) || 1));

// Label tab mengikuti nama kategori master agar 6 kategori tampil konsisten.
const tabLabel = (kategori) => kategori.nama;

const SPICE_COLORS = [
  'var(--sp-level-0)',
  'var(--sp-level-1)',
  'var(--sp-level-2)',
  'var(--sp-level-3)',
  'var(--sp-level-4)',
  'var(--sp-level-5)',
];
const SPICE_SHORTS = ['Adem', 'Hangat', 'Manja', 'Galak', 'Bencana', 'Kiamat'];
const SPICE_LEVELS = LEVEL_LABELS.map((label, i) => ({
  label,
  short: SPICE_SHORTS[i] || `L${i}`,
  color: SPICE_COLORS[i] || 'var(--sp-level-5)',
}));

// Nilai `id` dikirim langsung sebagai `jenis_seblak` ke backend; `kuah`
// tetap menjadi nilai lama yang kini ditampilkan sebagai "Kuah Biasa".
const JENIS_SEBLAK = [
  { id: 'nyemek', nama: 'Nyemek', desc: 'Kuah kental, bumbu meresap', icon: 'bi-fire' },
  { id: 'kuah', nama: 'Kuah Biasa', desc: 'Kuah pas, hangat nikmat', icon: 'bi-cup-hot' },
  { id: 'kuah_banyak', nama: 'Kuah Banyak', desc: 'Kuah melimpah', icon: 'bi-bowl-hot' },
];

const jenisInfo = (id) => JENIS_SEBLAK.find((j) => j.id === id) || JENIS_SEBLAK[0];
const levelInfo = (level) => SPICE_LEVELS[level] || { label: levelLabel(level), short: `L${level}`, color: 'var(--sp-level-5)' };

/** Satu orang dengan racikan dan keranjangnya sendiri. */
const orangBaru = (nama = '') => ({
  nama: nama || '',
  level: 0,
  jenis: 'kuah',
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

function LevelGrid({ levels, value, onChange, levelOptions = [] }) {
  return (
    <div className="menu-level-grid" role="group" aria-label="Pilih tingkat pedas">
      {levels.map((lvl) => {
        const info = (levelOptions || []).find((l) => Number(l.level) === Number(lvl)) || levelInfo(lvl);
        const aktif = Number(value) === Number(lvl);
        const label = info.label || info.nama_level || levelLabel(lvl);
        const color = info.color || SPICE_COLORS[Number(lvl)] || 'var(--sp-level-5)';
        return (
          <button
            key={lvl}
            type="button"
            className={`menu-level-card${aktif ? ' is-selected' : ''}`}
            onClick={() => onChange(Number(lvl))}
            aria-pressed={aktif}
            aria-label={`Lvl ${lvl} - ${label}`}
            title={`Lvl ${lvl} - ${label}${Number(info.surcharge) > 0 ? ` (+${rp(info.surcharge)})` : ''}`}
            data-level={lvl}
          >
            <span className="menu-level-dot" style={{ '--spice-color': color }} />
            <span className="menu-level-name">Lvl {lvl} - {label}{Number(info.surcharge) > 0 ? ` (+${rp(info.surcharge)})` : ''}</span>
            <span className="menu-level-check"><i className="bi bi-check-lg"></i></span>
          </button>
        );
      })}
    </div>
  );
}

function CategoryNav({ kategori }) {
  const [active, setActive] = useState('all');
  const [offset, setOffset] = useState(160);
  const scrollRef = useRef(null);
  const navRef = useRef(null);
  const autoScrollMutedRef = useRef(false);

  // Pusatkan tab aktif; dipakai saat klik maupun saat scroll-spy mengubah tab.
  const centerPill = useCallback((id) => {
    const el = scrollRef.current;
    if (!el) return;
    const pill = Array.from(el.querySelectorAll('.menu-cat-pill'))
      .find((node) => node.dataset.kategoriTab === String(id));
    pill?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, []);

  // Indikator tepi halus: tampil hanya bila masih ada tab di kiri/kanan.
  const updateFades = useCallback(() => {
    const el = scrollRef.current;
    const nav = navRef.current;
    if (!el || !nav) return;
    const sisa = el.scrollWidth - el.clientWidth;
    nav.classList.toggle('has-fade-left', el.scrollLeft > 4);
    nav.classList.toggle('has-fade-right', sisa > 4 && el.scrollLeft < sisa - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const onScroll = () => updateFades();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    updateFades();
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [kategori, updateFades]);

  // Ukur tinggi navbar + compact bar + bar kategori secara langsung agar posisi
  // scroll dan scroll-margin-top selalu cocok pada HP maupun desktop.
  useEffect(() => {
    const navbar = document.querySelector('.navbar-app');
    const compact = document.getElementById('menu-sticky-bar');
    let raf = 0;
    const update = () => {
      raf = 0;
      const top = Math.round(navbar?.getBoundingClientRect().height) || 56;
      const sticky = Math.round(compact?.getBoundingClientRect().height) || 0;
      const nav = Math.round(navRef.current?.getBoundingClientRect().height) || 48;
      document.documentElement.style.setProperty('--menu-cat-top', `${top}px`);
      document.documentElement.style.setProperty('--menu-cat-nav-height', `${nav}px`);
      setOffset(top + sticky + nav);
    };
    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('resize', schedule);
    window.addEventListener('seblak:sticky-ukur', schedule);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('seblak:sticky-ukur', schedule);
    };
  }, []);

  // Tentukan tab aktif dari posisi tiap seksi terhadap garis di bawah bar sticky.
  // Lebih stabil daripada IntersectionObserver untuk seksi pendek seperti Sayuran.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const garis = offset + 24;
      const sections = kategori.map((k) => [
        String(k.id),
        document.getElementById(`kategori-${k.id}`),
      ]);
      const diAtas = sections.filter(([, el]) => el && el.getBoundingClientRect().top <= garis);
      const berikut = diAtas.length ? diAtas[diAtas.length - 1][0] : 'all';
      setActive((prev) => (prev === berikut ? prev : berikut));
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [kategori, offset]);

  useEffect(() => {
    // Jangan tarik posisi bar kembali saat pengguna baru saja selesai menggeser.
    if (autoScrollMutedRef.current) return;
    centerPill(active);
  }, [active, centerPill]);

  // Drag-to-scroll dengan kursor mouse/pen. Geser jari tetap memakai scroll
  // native (touch-action: pan-x) agar mulus di HP. Selisih > 6px menandai drag
  // sehingga click tombol kategori ditekan saat mouse dilepas.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;

    const THRESHOLD = 6;
    let pointerId = null;
    let startX = 0;
    let startScroll = 0;
    let dragging = false;
    let suppressClick = false;
    let suppressTimer = 0;
    let muteTimer = 0;

    const stopTracking = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    const onPointerMove = (e) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      if (!dragging) {
        if (Math.abs(dx) <= THRESHOLD) return;
        dragging = true;
        suppressClick = true;
        el.classList.add('is-dragging');
        // scroll-behavior: smooth membuat perubahan scrollLeft per frame jadi lambat.
        el.style.scrollBehavior = 'auto';
      }
      el.scrollLeft = startScroll - dx;
    };

    const onPointerUp = (e) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      stopTracking();
      pointerId = null;
      if (dragging) {
        el.classList.remove('is-dragging');
        el.style.removeProperty('scroll-behavior');
        autoScrollMutedRef.current = true;
        window.clearTimeout(muteTimer);
        muteTimer = window.setTimeout(() => { autoScrollMutedRef.current = false; }, 600);
        window.clearTimeout(suppressTimer);
        suppressTimer = window.setTimeout(() => { suppressClick = false; }, 120);
      }
      dragging = false;
    };

    const onPointerDown = (e) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (e.button !== 0) return;
      window.clearTimeout(suppressTimer);
      window.clearTimeout(muteTimer);
      autoScrollMutedRef.current = false;
      suppressClick = false;
      dragging = false;
      pointerId = e.pointerId;
      startX = e.clientX;
      startScroll = el.scrollLeft;
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    };

    const onMouseLeave = () => {
      if (pointerId !== null) onPointerUp({ pointerId });
    };

    const onClickCapture = (e) => {
      if (!suppressClick) return;
      e.preventDefault();
      e.stopPropagation();
      suppressClick = false;
      window.clearTimeout(suppressTimer);
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('mouseleave', onMouseLeave);
    el.addEventListener('click', onClickCapture, true);

    return () => {
      stopTracking();
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('mouseleave', onMouseLeave);
      el.removeEventListener('click', onClickCapture, true);
      window.clearTimeout(suppressTimer);
      window.clearTimeout(muteTimer);
      el.classList.remove('is-dragging');
      el.style.removeProperty('scroll-behavior');
    };
  }, []);

  const go = (id) => {
    const target = id === 'all'
      ? document.getElementById('menu-kategori-mulai')
      : document.getElementById(`kategori-${id}`);
    if (!target) return;

    setActive(String(id));
    centerPill(id);
    const top = target.getBoundingClientRect().top + window.scrollY - offset - 16;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  };

  return (
    <nav className="menu-cat-nav" id="menu-kategori-nav" aria-label="Navigasi kategori menu" ref={navRef}>
      <div className="menu-cat-scroll" ref={scrollRef}>
        <button
          type="button"
          data-kategori-tab="all"
          className={`menu-cat-pill${active === 'all' ? ' active' : ''}`}
          onClick={() => go('all')}
        >
          Semua
        </button>
        {kategori.map((k) => (
          <button
            type="button"
            key={k.id}
            data-kategori-tab={String(k.id)}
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
  kategori, menuFlat, katalogVersi, levelMap, levelNamaMap = {}, jenisKuahList = [], levelList = [], editData, editInvalid,
}) {
  const jenisList = useMemo(() => {
    const src = Array.isArray(jenisKuahList) && jenisKuahList.length ? jenisKuahList : JENIS_SEBLAK.map((j) => ({ kode: j.id, nama: j.nama, deskripsi_singkat: j.desc, harga_tambahan: 0 }));
    return src.map((j) => ({ id: j.kode || j.id, nama: j.nama, desc: j.deskripsi_singkat || j.desc || '', harga_tambahan: Number(j.harga_tambahan || 0), icon: ({ nyemek: 'bi-fire', kuah: 'bi-cup-hot', kuah_banyak: 'bi-bowl-hot' }[j.kode || j.id] || 'bi-bowl-hot') }));
  }, [jenisKuahList]);
  const levelOptions = useMemo(() => {
    const src = Array.isArray(levelList) && levelList.length ? levelList : Object.keys(levelMap || {}).map((k) => ({ level: Number(k), nama_level: levelNamaMap[k] || levelLabel(Number(k)), surcharge: Number((levelMap || {})[k] || 0) }));
    const base = src.length ? src : SPICE_LEVELS.map((s,i)=>({level:i,nama_level:s.label,surcharge:0}));
    return base.map((l) => ({ level: Number(l.level), label: l.nama_level || levelLabel(Number(l.level)), short: `L${Number(l.level)}`, color: SPICE_COLORS[Number(l.level)] || 'var(--sp-level-5)', surcharge: Number(l.surcharge || 0) })).sort((a,b)=>a.level-b.level);
  }, [levelList, levelMap, levelNamaMap]);
  // Katalog hidup dari /api/menu (sumber sama dengan /stok) agar perubahan
  // harga/nama/stok/foto/kategori langsung tampil tanpa reload halaman.
  const [katalog, setKatalog] = useState({ kategori: kategori || [], menuFlat: menuFlat || {}, versi: katalogVersi || '' });
  const versiRef = useRef(katalogVersi || '');
  const pollGagalRef = useRef(false);
  const { kategori: kategoriLive, menuFlat: menuFlatLive } = katalog;

  useEffect(() => {
    versiRef.current = katalogVersi || '';
    setKatalog({ kategori: kategori || [], menuFlat: menuFlat || {}, versi: katalogVersi || '' });
  }, [kategori, menuFlat, katalogVersi]);

  const muatKatalog = useCallback(async () => {
    const sebelumnyaGagal = pollGagalRef.current;
    try {
      const res = await fetch('/api/menu', {
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Sbl-Poll': '1',
          'X-Sbl-Versi': versiRef.current || '',
          'X-Sbl-Retry': sebelumnyaGagal ? '1' : '0',
        },
        cache: 'no-store',
      });
      if (!res.ok) {
        pollGagalRef.current = true;
        reportClientEvent({ event: 'poll_fail', surface: 'menu_katalog', status: res.status });
        return;
      }
      const data = await res.json();
      if (!Array.isArray(data.kategori) || !data.menuFlat) return;
      if (sebelumnyaGagal) {
        pollGagalRef.current = false;
        reportClientEvent({ event: 'poll_retry', surface: 'menu_katalog', status: res.status });
      }
      if (data.versi && versiRef.current && data.versi === versiRef.current) return;
      versiRef.current = data.versi || '';
      setKatalog({ kategori: data.kategori, menuFlat: data.menuFlat, versi: data.versi || '' });
    } catch {
      // Tetap pakai katalog terakhir bila koneksi sementara terputus.
      pollGagalRef.current = true;
      reportClientEvent({ event: 'poll_fail', surface: 'menu_katalog', status: 0 });
    }
  }, []);

  useEffect(() => {
    muatKatalog();
    const timer = window.setInterval(muatKatalog, KATALOG_REFRESH_MS);
    const onAktif = () => {
      if (document.visibilityState === 'visible') muatKatalog();
    };
    const onKatalogBerubah = () => muatKatalog();
    const onStorage = (e) => {
      if (e.key === KATALOG_KEY) muatKatalog();
    };

    window.addEventListener('focus', onAktif);
    document.addEventListener('visibilitychange', onAktif);
    window.addEventListener('seblak:katalog', onKatalogBerubah);
    window.addEventListener('storage', onStorage);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onAktif);
      document.removeEventListener('visibilitychange', onAktif);
      window.removeEventListener('seblak:katalog', onKatalogBerubah);
      window.removeEventListener('storage', onStorage);
    };
  }, [muatKatalog]);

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
  const [racikanOpen, setRacikanOpen] = useState(true);
  const stickyBarRef = useRef(null);
  const racikanPanelRef = useRef(null);

  // Tinggi compact bar dipakai oleh bar kategori & scroll-margin-top lewat CSS var.
  // Diukur dari DOM (bukan angka tetap) agar tidak ada lompatan saat baris orang
  // kedua muncul atau teks membungkus di layar sempit.
  useEffect(() => {
    const el = stickyBarRef.current;
    if (!el) return undefined;
    const update = () => {
      document.documentElement.style.setProperty('--menu-sticky-height', `${Math.round(el.getBoundingClientRect().height)}px`);
      window.dispatchEvent(new Event('seblak:sticky-ukur'));
    };

    update();
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(update);
      observer.observe(el);
    } else {
      window.addEventListener('resize', update);
    }

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  // Muat keranjang sekali saat halaman dibuka. Data pelanggan dari sesi
  // menjadi acuan jumlah orang; racikan lama dipetakan berdasarkan urutan.
  useEffect(() => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(CART_KEY) || 'null'); } catch { saved = null; }

    const namaAwal = (orang?.length ? orang : [nama || '']);

    if (editData?.orang?.length) {
      setPeople(editData.orang.map((p) => ({
        nama: p.nama || '',
        level: Number(p.level) || 0,
        jenis: p.jenisSeblak || ((Array.isArray(jenisKuahList) && jenisKuahList[0]?.kode) ? jenisKuahList[0].kode : 'kuah'),
        catatan: p.catatan || '',
        items: normalItems(p.items, menuFlatLive, p.itemCatatan),
      })));
      setEditKode(editData.kode);
      setEditCatatan(editData.catatan || '');
      setHydrated(true);
      return;
    }

    const savedOrang = !needsProfile && Array.isArray(saved?.orang) ? saved.orang : null;
    const savedTunggal = !needsProfile && saved && !Array.isArray(saved.orang) ? saved : null;

    const jenisDefaultLocal = (Array.isArray(jenisKuahList) && jenisKuahList[0]?.kode) ? jenisKuahList[0].kode : 'kuah';
    const hasil = namaAwal.map((nm, i) => {
      const sp = savedOrang?.[i];
      if (sp) {
        return {
          nama: nm || sp.nama || '',
          level: Number(sp.level) || 0,
          jenis: sp.jenis || jenisDefaultLocal,
          catatan: sp.catatan || '',
          items: normalItems(sp.items, menuFlatLive),
        };
      }
      if (i === 0 && savedTunggal) {
        return {
          nama: nm || '',
          level: Number(savedTunggal.level) || 0,
          jenis: savedTunggal.jenis || jenisDefaultLocal,
          catatan: '',
          items: normalItems(savedTunggal.items, menuFlatLive),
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
      return orang.map((nm, i) => ({ ...(prev[i] || orangBaru(nm, jenisDefault, levelOptions[0]?.level ?? 0)), nama: nm }));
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

  // Samakan keranjang dengan katalog terbaru: nama/harga/porsi mengikuti /stok,
  // dan item yang stoknya habis atau dinonaktifkan otomatis dikeluarkan.
  useEffect(() => {
    if (!hydrated) return;
    setPeople((prev) => prev.map((p) => {
      const items = { ...(p.items || {}) };
      let berubah = false;
      Object.keys(items).forEach((id) => {
        const baru = menuFlatLive[id];
        const lama = items[id];
        if (!baru || baru.habis) {
          delete items[id];
          berubah = true;
          return;
        }
        if (lama.nama !== baru.nama || Number(lama.harga) !== Number(baru.harga) || lama.satuan !== baru.satuan) {
          items[id] = { ...lama, nama: baru.nama, harga: Number(baru.harga), satuan: baru.satuan };
          berubah = true;
        }
      });
      return berubah ? { ...p, items } : p;
    }));
  }, [menuFlatLive, hydrated]);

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
  const jenisDefault = jenisList[0]?.id || 'kuah';
  const aktifJenis = jenisList.find((j)=>j.id===current.jenis) || jenisList[0] || {id:'kuah',nama:'Kuah Biasa',desc:'',icon:'bi-cup-hot',harga_tambahan:0};
  const aktifLevel = levelOptions.find((l)=>Number(l.level)===Number(current.level)) || {level:Number(current.level)||0,label:levelLabel(Number(current.level)||0),short:`L${Number(current.level)||0}`,color:'var(--sp-level-5)',surcharge:Number((levelMap||{})[current.level]||0)};
  const daftarLevel = levelOptions.map((l)=>l.level);

  const totalsPerOrang = useMemo(() => people.map((p) => {
    let sub = 0;
    let count = 0;
    Object.values(p.items || {}).forEach((it) => { sub += it.harga * it.qty; count += it.qty; });
    const sur = Number((levelMap || {})[p.level] || 0);
    return { sub, count, sur, total: sub + sur };
  }), [people, levelMap]);

  const totals = useMemo(() => totalsPerOrang.reduce((acc, t) => ({
    sub: acc.sub + t.sub,
    count: acc.count + t.count,
    sur: acc.sur + t.sur,
    total: acc.total + t.total,
  }), { sub: 0, count: 0, sur: 0, total: 0 }), [totalsPerOrang]);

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

  const bukaRacikan = () => {
    setRacikanOpen(true);
    window.requestAnimationFrame(() => {
      racikanPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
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
    const belum = people.findIndex((p, i) => totalsPerOrang[i].count === 0);
    if (belum !== -1) {
      const p = people[belum];
      setCartError(`${p.nama || `Orang ${belum + 1}`} belum memilih bahan.`);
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
              {modeLabel(tipe, meja, Boolean(qr || scanLocked))}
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

      {/* Sticky compact bar: menggantikan blok "Pesanan untuk" + ringkasan Racikan
          agar tetap terlihat saat pelanggan scroll memilih topping. */}
      <div className="menu-sticky-bar" id="menu-sticky-bar" ref={stickyBarRef}>
        <div className="menu-sticky-main">
          <div className="menu-sticky-person">
            <span className="menu-avatar">{(current.nama || '?').charAt(0).toUpperCase()}</span>
            <div className="menu-sticky-person-text">
              <div className="menu-sticky-name">
                <span className="text-truncate">{current.nama || `Orang ${active + 1}`}</span>
                {people.length > 1 && <span className="menu-person-count">{people.length} orang</span>}
              </div>
              <div className="menu-sticky-sub" aria-live="polite">
                {totalsPerOrang[active]?.count || 0} item · {rp(totalsPerOrang[active]?.total || 0)}
              </div>
            </div>
          </div>

          <div className="menu-sticky-racikan" aria-live="polite">
            <span className="menu-sticky-spice" style={{ background: aktifLevel.color }} />
            <span className="text-truncate">{aktifJenis.nama}</span>
            <span className="menu-live-dot" />
            <span className="text-truncate">Lvl {current.level} - {aktifLevel.label}</span>
          </div>

          <div className="menu-sticky-actions">
            <button type="button" className="menu-sticky-btn" onClick={bukaRacikan} aria-controls="menu-racikan-panel" aria-expanded={racikanOpen}>
              <i className="bi bi-sliders2"></i><span>Ubah Racikan</span>
            </button>
            <button type="button" className="menu-sticky-btn is-cart" onClick={bukaKeranjang}>
              <i className="bi bi-basket2"></i><span>Keranjang</span>
              {totals.count > 0 && <span className="menu-sticky-cart-count">{totals.count}</span>}
            </button>
          </div>
        </div>

        {people.length >= 2 && (
          <div className="menu-sticky-people" role="tablist" aria-label="Pilih orang yang sedang meracik">
            {people.map((p, i) => (
              <button
                type="button"
                key={i}
                role="tab"
                aria-selected={active === i}
                className={`menu-sticky-person-pill${active === i ? ' is-active' : ''}${totalsPerOrang[i]?.count ? '' : ' is-empty'}`}
                onClick={() => setActive(i)}
              >
                <span className="menu-avatar">{((p.nama || '?').charAt(0)).toUpperCase()}</span>
                <span className="menu-sticky-pill-name text-truncate">{p.nama || `Orang ${i + 1}`}</span>
                <small>{totalsPerOrang[i]?.count || 0} item · {rp(totalsPerOrang[i]?.total || 0)}</small>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={`card card-soft menu-options-card mb-3${racikanOpen ? '' : ' is-collapsed'}`} id="menu-racikan-panel" ref={racikanPanelRef}>
        <div className="card-body">
          <div className="menu-racikan-head">
            <div>
              <h5 className="fw-bold mb-0">Racikan {current.nama || `Orang ${active + 1}`}</h5>
              <div className="small text-secondary">Pilih jenis seblak dan tingkat pedas untuk orang ini.</div>
            </div>
            <button
              type="button"
              className="menu-racikan-toggle"
              onClick={() => setRacikanOpen((v) => !v)}
              aria-expanded={racikanOpen}
              aria-controls="menu-racikan-isi"
            >
              <i className={`bi ${racikanOpen ? 'bi-chevron-up' : 'bi-chevron-down'}`}></i>
              {racikanOpen ? 'Lipat' : 'Buka Racikan'}
            </button>
          </div>

          {racikanOpen && (
            <div id="menu-racikan-isi">
              <div className="menu-option-block">
                <div className="menu-option-head">
                  <div className="menu-option-title"><i className="bi bi-bowl-hot"></i> Jenis Seblak</div>
                  <div className="menu-option-hint">Pilih tekstur kuah</div>
                </div>
                <div className="menu-jenis-grid">
                  {jenisList.map((j) => (
                    <button
                      key={j.id}
                      type="button"
                      className={`menu-type-card${current.jenis === j.id ? ' is-selected' : ''}`}
                      onClick={() => { ubahOrang(active, { jenis: j.id }); setCartError(''); }}
                      aria-pressed={current.jenis === j.id}
                      data-jenis={j.id}
                    >
                      <span className="menu-type-icon"><i className={`bi ${j.icon}`}></i></span>
                      <span className="menu-type-body">
                        <span className="menu-type-name">{j.nama}</span>
                        <span className="menu-type-desc">{j.desc}{Number(j.harga_tambahan)>0 ? ` (+${rp(j.harga_tambahan)})` : ''}</span>
                      </span>
                      <span className="menu-type-check"><i className="bi bi-check-lg"></i></span>
                    </button>
                  ))}
                </div>
              </div>

              <hr className="menu-sep" />

              <div className="menu-level-block">
                <div className="menu-level-head">
                  <div className="menu-level-title">
                    Tingkat Pedas: Lvl {current.level} - <span>{aktifLevel.label}</span>
                  </div>
                  <span className="spice-pill" data-level={current.level} style={{ background: aktifLevel.color }}>
                    <i className="bi bi-fire"></i>{aktifLevel.label}
                  </span>
                </div>
                <LevelGrid levels={daftarLevel} value={current.level} levelOptions={levelOptions} onChange={(lvl) => ubahOrang(active, { level: lvl })} />
              </div>
            </div>
          )}
        </div>
      </div>

      <CategoryNav kategori={kategoriLive} />
      <div id="menu-kategori-mulai" className="menu-cat-anchor" aria-hidden="true" />

      {kategoriLive.map((k) => (
        <section className="menu-cat-section mb-4" id={`kategori-${k.id}`} data-kategori-id={k.id} key={k.id}>
          <div className="menu-section-head">
            <div className="d-flex align-items-center gap-2">
              <span className="menu-section-bar" />
              <h5 className="fw-bold text-brand mb-0">{k.nama}</h5>
            </div>
            <span className="menu-count-chip">{k.items.length} pilihan</span>
          </div>
          {k.items.length === 0 ? (
            <div className="menu-empty-kategori">Belum ada topping tersedia di kategori ini.</div>
          ) : (
          <div className="row g-3">
            {k.items.map((m) => (
              <div className="col-12 col-sm-6 col-lg-4" key={m.id}>
                <div className={`card menu-card menu-item-card border-0 h-100 ${m.habis ? 'opacity-75' : ''}`} data-menu-id={m.id}>
                  <MenuPhoto item={m} />
                  <div className="card-body p-3">
                    <div className="menu-item-top">
                      <div className="fw-semibold text-break"><ToppingName nama={m.nama} /></div>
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
          )}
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
                  <span className="badge text-bg-light border text-secondary">
                    {totalsPerOrang[active]?.count || 0} item dipilih
                  </span>
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-semibold mb-1" htmlFor="cart-jenis">Jenis Seblak</label>
                  <select
                    id="cart-jenis"
                    className="form-select form-select-sm"
                    value={current.jenis}
                    onChange={(e) => ubahOrang(active, { jenis: e.target.value })}
                  >
                    {jenisList.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
                  </select>
                </div>

                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <div className="form-label small fw-semibold mb-0">
                    Tingkat Pedas: Lvl {current.level} - <span className="text-secondary">{aktifLevel.label}</span>
                  </div>
                  <span className="spice-pill" data-level={current.level} style={{ background: aktifLevel.color }}>
                    <i className="bi bi-fire"></i>{aktifLevel.label}
                  </span>
                </div>
                <LevelGrid levels={daftarLevel} value={current.level} levelOptions={levelOptions} onChange={(lvl) => ubahOrang(active, { level: lvl })} />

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
                const pLevel = levelOptions.find((l)=>Number(l.level)===Number(p.level)) || {label: levelLabel(p.level), short:`L${p.level}`, color:'var(--sp-level-5)'};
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
                      <span>{(jenisList.find((j)=>j.id===p.jenis)||aktifJenis||{nama:p.jenis||'-'}).nama}</span>
                      <span>Lvl {p.level} - {pLevel.label}</span>
                    </div>

                    {itemList.length === 0 ? (
                      <div className="small text-secondary fst-italic">Belum ada bahan untuk orang ini.</div>
                    ) : itemList.map((it) => {
                      const kunci = `${index}:${it.id}`;
                      return (
                        <div className="cart-item" key={it.id}>
                          <div className="d-flex justify-content-between gap-2">
                            <div className="cart-item-info">
                              <div className="fw-semibold text-break"><ToppingName nama={it.nama} /></div>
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
                              <i className="bi bi-pencil-square me-1"></i>{editItemKey === kunci ? 'Tutup' : 'Ubah item'}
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
                                placeholder="Contoh: tanpa sawi, dipotong kecil"
                                onChange={(e) => catatanItem(index, it.id, e.target.value)}
                              />
                              <div className="small text-secondary mt-1">
                                Jenis seblak &amp; level pedas berlaku untuk racikan {p.nama || `Orang ${index + 1}`} dan dapat diubah di bagian Racikan.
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
