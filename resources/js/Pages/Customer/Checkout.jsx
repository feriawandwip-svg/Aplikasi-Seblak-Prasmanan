import { Head, Link } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';

const CART_KEY = 'seblak_cart';
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const mejaTeks = (meja) => (meja ? String(meja).padStart(2, '0') : '-');
const JENIS_LABEL = { nyemek: 'Nyemek', kuah: 'Kuah' };
const RASA_LABEL = {
  manis: 'Manis', asin: 'Asin', gurih: 'Gurih',
  'pedas-manis': 'Pedas Manis', 'gurih-manis': 'Gurih Manis', 'asin-manis': 'Asin Manis',
};
const LEVEL_LABEL = ['Adem Ayem', 'Hangat', 'Hangat Manja', 'Pedas Galak', 'Bencana', 'Pedas Kiamat'];

/** Ubah isi keranjang (format baru maupun lama) menjadi daftar orang. */
function bacaOrang(cart, nama) {
  if (!cart) return [];
  const sumber = Array.isArray(cart.orang) && cart.orang.length
    ? cart.orang
    : [{
      nama: nama || 'Pemesan',
      kuahId: cart.kuahId ?? null,
      level: cart.level ?? 0,
      jenis: cart.jenis || 'kuah',
      rasa: cart.rasa || 'gurih',
      catatan: '',
      items: cart.items || {},
    }];

  return sumber.map((p) => ({
    nama: p.nama || '',
    kuahId: p.kuahId ?? null,
    level: Number(p.level) || 0,
    jenis: p.jenis || 'kuah',
    rasa: p.rasa || 'gurih',
    catatan: p.catatan || '',
    items: p.items || {},
  }));
}

export default function Checkout({ nama, panggilan, lockedTipe, tipe, meja, levelMap, kuahList = [] }) {
  const [cart, setCart] = useState(null);
  const [orang, setOrang] = useState([]);
  const [catatan, setCatatan] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CART_KEY) || 'null');
      setCart(c);
      setOrang(bacaOrang(c, nama));
      if (c?.editCatatan) setCatatan(c.editCatatan);
    } catch {
      setCart(null);
      setOrang([]);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const baris = useMemo(() => orang.map((p) => {
    let sub = 0;
    let count = 0;
    Object.values(p.items || {}).forEach((it) => { sub += it.harga * it.qty; count += it.qty; });
    const kuah = kuahList.find((k) => k.id === p.kuahId);
    const sur = Number((levelMap || {})[p.level] || 0);
    const kuahHarga = kuah ? +kuah.harga : 0;
    return {
      ...p,
      kuahNama: kuah?.nama || null,
      kuahHarga,
      sub,
      count,
      sur,
      total: sub + kuahHarga + sur,
    };
  }), [orang, kuahList, levelMap]);

  const grand = useMemo(() => baris.reduce((acc, b) => ({
    sub: acc.sub + b.sub,
    count: acc.count + b.count,
    kuahHarga: acc.kuahHarga + b.kuahHarga,
    sur: acc.sur + b.sur,
    total: acc.total + b.total,
  }), { sub: 0, count: 0, kuahHarga: 0, sur: 0, total: 0 }), [baris]);

  const submit = async () => {
    if (!cart || !baris.length) { setErr('Keranjang belum lengkap.'); return; }

    const belum = baris.findIndex((p) => p.count === 0 || !p.kuahId || !p.nama.trim());
    if (belum !== -1) {
      setErr(`Racikan ${baris[belum].nama || `Orang ${belum + 1}`} belum lengkap (nama, bahan, dan kuah wajib diisi).`);
      return;
    }

    setLoading(true);
    setErr('');
    const payload = {
      orang: baris.map((p) => ({
        nama: p.nama.trim(),
        kuah_id: p.kuahId,
        level: p.level,
        jenis_seblak: p.jenis || undefined,
        rasa: p.rasa || undefined,
        catatan: p.catatan || undefined,
        items: Object.values(p.items).map((it) => ({
          id: +it.id,
          qty: +it.qty,
          catatan: it.catatan || undefined,
        })),
      })),
      catatan,
    };
    if (cart.editKode) payload.edit_kode = cart.editKode;

    try {
      const res = await fetch('/pesan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok) {
        localStorage.removeItem(CART_KEY);
        window.location.href = `/sukses/${encodeURIComponent(data.kode)}`;
      } else {
        setErr(data.message || 'Gagal mengirim pesanan.');
      }
    } catch {
      setErr('Terjadi kesalahan koneksi.');
    }
    setLoading(false);
  };

  const editKode = cart?.editKode;
  const labelPesanan = lockedTipe === 'takeaway'
    ? 'Bawa Pulang (QR Kasir)'
    : lockedTipe === 'dine-in'
      ? `Makan di Tempat • Meja ${mejaTeks(meja)} (QR Meja)`
      : (tipe === 'takeaway' ? 'Bawa Pulang' : (meja ? `Makan di Tempat • Meja ${mejaTeks(meja)}` : 'Scan QR Meja'));

  return (
    <AppLayout>
      <Head title="Konfirmasi Pesanan" />
      <div className="row justify-content-center"><div className="col-lg-8">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="fw-bold mb-0">{editKode ? 'Ubah Pesanan' : 'Konfirmasi Pesanan'}</h2>
          <Link href="/menu" className="btn btn-outline-secondary btn-sm">← Kembali</Link>
        </div>
        <div className="card card-soft mb-3"><div className="card-body">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="text-secondary">
              <span className="badge text-bg-light border me-2"><i className="bi bi-person me-1"></i>Nama panggilan: {panggilan || nama}</span>
              <i className={`bi ${tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'} me-1`}></i>
              {labelPesanan}
            </div>
            <span className="badge text-bg-light border">{baris.length} orang · {grand.count} item</span>
          </div>

          {!cart ? <p className="text-secondary mb-0">Keranjang kosong.</p> : baris.length === 0 ? (
            <p className="text-secondary mb-0">Keranjang kosong.</p>
          ) : (
            <>
              {baris.map((p, index) => (
                <div className="checkout-person" key={index}>
                  <div className="checkout-person-head">
                    <strong>{index + 1}. {p.nama || `Orang ${index + 1}`}</strong>
                    <span>{rp(p.total)}</span>
                  </div>
                  <div className="checkout-person-recipe">
                    <span className="badge text-bg-light border">{JENIS_LABEL[p.jenis] || 'Jenis belum dipilih'}</span>
                    <span className="badge text-bg-light border">Kuah {p.kuahNama || 'belum dipilih'}</span>
                    <span className="badge text-bg-light border">{RASA_LABEL[p.rasa] || 'Rasa belum dipilih'}</span>
                    <span className="badge text-bg-light border">L{p.level} · {LEVEL_LABEL[p.level] || `Level ${p.level}`}</span>
                  </div>
                  <ul className="list-group list-group-flush mb-2">
                    {Object.values(p.items || {}).map((it) => (
                      <li key={it.id} className="list-group-item d-flex justify-content-between px-0">
                        <span>
                          {it.nama} <small className="text-secondary">× {it.qty}</small>
                          {it.catatan && <div className="small text-brand"><i className="bi bi-chat-left-text me-1"></i>{it.catatan}</div>}
                        </span>
                        <strong>{rp(it.harga * it.qty)}</strong>
                      </li>
                    ))}
                  </ul>
                  {p.catatan && <div className="small text-secondary mb-1"><i className="bi bi-chat-left-text me-1"></i>Catatan racikan: {p.catatan}</div>}
                  <div className="checkout-person-sum">
                    <span>Subtotal {rp(p.sub)}</span>
                    <span>Kuah {p.kuahHarga > 0 ? rp(p.kuahHarga) : 'Gratis'}</span>
                    {p.sur > 0 && <span>Level {rp(p.sur)}</span>}
                  </div>
                </div>
              ))}

              <hr />
              <div className="d-flex justify-content-between"><span>Subtotal semua item</span><span>{rp(grand.sub)}</span></div>
              <div className="d-flex justify-content-between"><span>Total kuah</span><span>{grand.kuahHarga > 0 ? rp(grand.kuahHarga) : 'Gratis'}</span></div>
              {grand.sur > 0 && <div className="d-flex justify-content-between"><span>Biaya tambahan level</span><span>{rp(grand.sur)}</span></div>}
              <div className="d-flex justify-content-between fs-5 mt-2"><span>Total keseluruhan</span><strong className="text-brand">{rp(grand.total)}</strong></div>
            </>
          )}
        </div></div>
        <div className="card card-soft"><div className="card-body">
          <div className="mb-3">
            <label className="form-label fw-semibold">Catatan (opsional)</label>
            <input className="form-control" value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={255} placeholder="Contoh: jangan pakai bawang" />
          </div>
          <div className="alert alert-warning py-2">Pembayaran dilakukan <strong>tunai di kasir</strong> setelah pesanan dibuat.</div>
          {err && <div className="alert alert-danger">{err}</div>}
          <button className="btn btn-brand btn-lg w-100" disabled={loading || !cart || baris.length === 0} onClick={submit}>
            {loading ? 'Mengirim…' : (editKode ? 'Simpan Perubahan' : 'Pesan Sekarang')}
          </button>
        </div></div>
      </div></div>
    </AppLayout>
  );
}
