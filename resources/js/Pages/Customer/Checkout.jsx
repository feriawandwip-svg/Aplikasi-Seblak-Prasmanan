import { Head, Link } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';

const CART_KEY = 'seblak_cart';
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const JENIS_LABEL = { nyemek: 'Nyemek', kuah: 'Kuah' };
const RASA_LABEL = {
  manis: 'Manis', asin: 'Asin', gurih: 'Gurih',
  'pedas-manis': 'Pedas Manis', 'gurih-manis': 'Gurih Manis', 'asin-manis': 'Asin Manis',
};

export default function Checkout({ nama, tipe, meja, levelMap }) {
  const [cart, setCart] = useState(null);
  const [catatan, setCatatan] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CART_KEY) || 'null');
      setCart(c);
      if (c?.editCatatan) setCatatan(c.editCatatan);
    } catch { setCart(null); }
  }, []);

  const totals = useMemo(() => {
    if (!cart) return { sub: 0, sur: 0, total: 0 };
    let sub = 0; Object.values(cart.items || {}).forEach(it => sub += it.harga * it.qty);
    const sur = Number((levelMap || {})[cart.level] || 0);
    return { sub, sur, total: sub + (+cart.kuahHarga || 0) + sur };
  }, [cart, levelMap]);

  const submit = async () => {
    if (!cart || !cart.kuahId || !Object.keys(cart.items || {}).length) { setErr('Keranjang belum lengkap.'); return; }
    setLoading(true); setErr('');
    const payload = {
      items: Object.keys(cart.items).map(id => ({
        id: +id,
        qty: +cart.items[id].qty,
        catatan: cart.items[id].catatan || undefined,
      })),
      kuah_id: cart.kuahId, level: cart.level, catatan,
      jenis_seblak: cart.jenis || undefined,
      rasa: cart.rasa || undefined,
    };
    if (cart.editKode) payload.edit_kode = cart.editKode;
    try {
      const res = await fetch('/pesan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok) { localStorage.removeItem(CART_KEY); window.location.href = `/sukses/${encodeURIComponent(data.kode)}`; }
      else { setErr(data.message || 'Gagal mengirim pesanan.'); }
    } catch { setErr('Terjadi kesalahan koneksi.'); }
    setLoading(false);
  };

  const editKode = cart?.editKode;

  return (
    <AppLayout>
      <Head title="Konfirmasi Pesanan" />
      <div className="row justify-content-center"><div className="col-lg-7">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="fw-bold mb-0">{editKode ? 'Ubah Pesanan' : 'Konfirmasi Pesanan'}</h2>
          <Link href="/menu" className="btn btn-outline-secondary btn-sm">← Kembali</Link>
        </div>
        <div className="card card-soft mb-3"><div className="card-body">
          <div className="text-secondary mb-2">{nama} · {tipe === 'takeaway' ? 'Bawa Pulang' : `Meja ${meja}`}</div>
          {!cart ? <p className="text-secondary mb-0">Keranjang kosong.</p> : (
            <>
              <ul className="list-group list-group-flush mb-2">
                {Object.values(cart.items || {}).map(it => (
                  <li key={it.id} className="list-group-item d-flex justify-content-between px-0">
                    <span>
                      {it.nama} <small className="text-secondary">× {it.qty}</small>
                      {it.catatan && <div className="small text-brand"><i className="bi bi-chat-left-text me-1"></i>{it.catatan}</div>}
                    </span>
                    <strong>{rp(it.harga * it.qty)}</strong>
                  </li>
                ))}
              </ul>
              <div className="d-flex justify-content-between"><span>Kuah {cart.kuahNama}</span><span>{cart.kuahHarga > 0 ? rp(cart.kuahHarga) : 'Gratis'}</span></div>
              <div className="d-flex justify-content-between"><span>Jenis Seblak</span><span>{JENIS_LABEL[cart.jenis] || 'Belum dipilih'}</span></div>
              <div className="d-flex justify-content-between"><span>Rasa</span><span>{RASA_LABEL[cart.rasa] || 'Belum dipilih'}</span></div>
              <div className="d-flex justify-content-between"><span>Level Pedas</span><span>Level {cart.level}</span></div>
              {totals.sur > 0 && <div className="d-flex justify-content-between"><span>Biaya Tambahan Level {cart.level}</span><span>{rp(totals.sur)}</span></div>}
              <hr />
              <div className="d-flex justify-content-between fs-5"><span>Total</span><strong className="text-brand">{rp(totals.total)}</strong></div>
            </>
          )}
        </div></div>
        <div className="card card-soft"><div className="card-body">
          <div className="mb-3">
            <label className="form-label fw-semibold">Catatan (opsional)</label>
            <input className="form-control" value={catatan} onChange={e => setCatatan(e.target.value)} maxLength={255} placeholder="Contoh: jangan pakai bawang" />
          </div>
          <div className="alert alert-warning py-2">Pembayaran dilakukan <strong>tunai di kasir</strong> setelah pesanan dibuat.</div>
          {err && <div className="alert alert-danger">{err}</div>}
          <button className="btn btn-brand btn-lg w-100" disabled={loading || !cart} onClick={submit}>{loading ? 'Mengirim…' : (editKode ? 'Simpan Perubahan' : 'Pesan Sekarang')}</button>
        </div></div>
      </div></div>
    </AppLayout>
  );
}
