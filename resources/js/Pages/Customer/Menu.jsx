import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';

const CART_KEY = 'seblak_cart';
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

export default function Menu({ nama, tipe, meja, kategori, kuahList, menuFlat, levelMap, levelNamaMap, editData, editInvalid }) {
  const [kuahId, setKuahId] = useState(null);
  const [level, setLevel] = useState(0);
  const [items, setItems] = useState({});
  const [editKode, setEditKode] = useState(null);
  const [editCatatan, setEditCatatan] = useState('');

  useEffect(() => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(CART_KEY) || 'null'); } catch {}
    if (editData) {
      setEditKode(editData.kode);
      setEditCatatan(editData.catatan || '');
      setKuahId(editData.kuahId);
      setLevel(editData.level);
      const init = {};
      Object.entries(editData.items || {}).forEach(([id, qty]) => {
        const m = menuFlat[id];
        if (m && !m.habis) init[id] = { id: +id, nama: m.nama, harga: +m.harga, qty: +qty };
      });
      setItems(init);
    } else if (saved && !saved.editKode) {
      setKuahId(saved.kuahId || null);
      setLevel(saved.level || 0);
      setItems(saved.items || {});
    }
  }, []); // eslint-disable-line

  const kuah = kuahList.find(k => k.id === kuahId);
  const totals = useMemo(() => {
    let sub = 0, count = 0;
    Object.values(items).forEach(it => { sub += it.harga * it.qty; count += it.qty; });
    const sur = Number((levelMap || {})[level] || 0);
    const kuahHarga = kuah ? +kuah.harga : 0;
    return { sub, count, sur, kuahHarga, total: sub + kuahHarga + sur };
  }, [items, kuah, level, levelMap]);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify({
      items, kuahId, kuahNama: kuah?.nama || '', kuahHarga: kuah ? +kuah.harga : 0,
      level, editKode, editCatatan,
    }));
  }, [items, kuahId, kuah, level, editKode, editCatatan]);

  const add = (m) => { if (m.habis) return; setItems(prev => ({ ...prev, [m.id]: { id: m.id, nama: m.nama, harga: +m.harga, qty: (prev[m.id]?.qty || 0) + 1 } })); };
  const sub = (id) => setItems(prev => { const it = prev[id]; if (!it) return prev; const n = { ...prev }; if (it.qty <= 1) delete n[id]; else n[id] = { ...it, qty: it.qty - 1 }; return n; });
  const checkout = () => {
    if (!kuahId) return alert('Pilih jenis kuah terlebih dahulu.');
    if (!totals.count) return alert('Pilih minimal satu bahan.');
    router.visit('/checkout');
  };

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
        <label className="form-label fw-semibold">Tingkat Pedas: Level {level} {levelNamaMap?.[level] ? `(${levelNamaMap[level]})` : ''}</label>
        <input type="range" className="form-range" min="0" max="5" step="1" value={level} onChange={e => setLevel(+e.target.value)} />
        <div className="d-flex justify-content-between small text-secondary"><span>Level 0</span><span>Level 5</span></div>
      </div></div>

      {kategori.map(k => (
        <div className="mb-4" key={k.id}>
          <h5 className="fw-bold text-brand mb-2">{k.nama}</h5>
          <div className="row g-2">
            {k.items.map(m => (
              <div className="col-12 col-md-6" key={m.id}>
                <div className={`card border-0 shadow-sm h-100 ${m.habis ? 'opacity-75' : ''}`}>
                  <div className="card-body d-flex justify-content-between align-items-center gap-2 py-2">
                    <div>
                      <div className="fw-semibold">{m.nama} {m.habis && <span className="badge text-bg-danger ms-1">Habis</span>}</div>
                      <div className="text-secondary small">{rp(m.harga)}</div>
                    </div>
                    {!m.habis ? (
                      <div className="input-group input-group-sm" style={{ width: 120 }}>
                        <button className="btn btn-outline-secondary" type="button" onClick={() => sub(m.id)}>−</button>
                        <span className="input-group-text bg-white justify-content-center" style={{ minWidth: 40 }}>{items[m.id]?.qty || 0}</span>
                        <button className="btn btn-brand" type="button" onClick={() => add(m)}>+</button>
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
      <div className="fixed-bottom bg-white border-top py-2" style={{ backdropFilter: 'blur(6px)', background: 'rgba(255,255,255,.95)' }}>
        <div className="container d-flex gap-2 align-items-center">
          <div className="flex-grow-1">
            <div className="small text-secondary">Keranjang <strong>{totals.count}</strong> item</div>
            <div className="fw-bold text-brand">{rp(totals.total)}</div>
          </div>
          <button className="btn btn-brand btn-lg" onClick={checkout}>Lanjut Pesan</button>
        </div>
      </div>
    </AppLayout>
  );
}
