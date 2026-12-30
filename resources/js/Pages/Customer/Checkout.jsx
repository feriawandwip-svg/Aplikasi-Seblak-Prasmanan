import { Head, Link } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import ToppingName from '../../Components/ToppingName';
import { jenisSeblakLabel, levelLabel, modeLabel } from '../../labels';
import { kodeAman, reportClientEvent } from '../../telemetry';

const CART_KEY = 'seblak_cart';
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');

/** Ubah isi keranjang (format baru maupun lama) menjadi daftar orang. */
function bacaOrang(cart, nama) {
  if (!cart) return [];
  const sumber = Array.isArray(cart.orang) && cart.orang.length
    ? cart.orang
    : [{
      nama: nama || 'Pemesan',
      level: cart.level ?? 0,
      jenis: cart.jenis || 'kuah',
      catatan: '',
      items: cart.items || {},
    }];

  return sumber.map((p) => ({
    nama: p.nama || '',
    level: Number(p.level) || 0,
    jenis: p.jenis || 'kuah',
    catatan: p.catatan || '',
    items: p.items || {},
  }));
}

const JENIS_FALLBACK = [
  { kode: 'nyemek', nama: 'Nyemek', harga_tambahan: 0 },
  { kode: 'kuah', nama: 'Kuah Biasa', harga_tambahan: 0 },
  { kode: 'kuah_banyak', nama: 'Kuah Banyak', harga_tambahan: 0 },
];

export default function Checkout({
  nama,
  panggilan,
  qr,
  lockedTipe,
  tipe,
  meja,
  menuFlat,
  levelMap = {},
  levelList = [],
  jenisKuahList = [],
  kuahList = [],
  katalogVersi,
  qrisAktif = null,
}) {
  const [cart, setCart] = useState(null);
  const [orang, setOrang] = useState([]);
  const [catatan, setCatatan] = useState('');
  const [metodeBayar, setMetodeBayar] = useState('tunai');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);


  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CART_KEY) || 'null');
      setCart(c);
      // Samakan nama/harga/porsi dengan katalog terbaru dari /stok dan buang
      // item yang sudah habis agar konfirmasi pesanan tidak menampilkan data basi.
      setOrang(bacaOrang(c, nama).map((p) => {
        const items = {};
        Object.entries(p.items || {}).forEach(([id, it]) => {
          const baru = menuFlat?.[id];
          if (!baru || baru.habis) return;
          items[id] = {
            ...it,
            nama: baru.nama,
            harga: Number(baru.harga),
            satuan: baru.satuan,
          };
        });
        return { ...p, items };
      }));
      if (c?.editCatatan) setCatatan(c.editCatatan);
    } catch {
      setCart(null);
      setOrang([]);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const levelOptions = useMemo(() => {
    const peta = levelMap || {};
    const src = Array.isArray(levelList) && levelList.length
      ? levelList
      : Object.keys(peta).map((k) => ({ level: Number(k), nama_level: levelLabel(Number(k)), surcharge: Number(peta[k] || 0) }));
    return src.map((l) => ({ level: Number(l.level), nama_level: l.nama_level || levelLabel(Number(l.level)), surcharge: Number(l.surcharge || 0) }));
  }, [levelList, levelMap]);
  const jenisOptions = useMemo(() => {
    const src = Array.isArray(jenisKuahList) && jenisKuahList.length ? jenisKuahList : JENIS_FALLBACK;
    return src.map((j) => ({
      kode: j.kode || j.id,
      nama: j.nama || jenisSeblakLabel(j.kode),
      harga_tambahan: Number(j.harga_tambahan || 0),
    }));
  }, [jenisKuahList]);
  const namaJenis = (kode) => (jenisOptions.find((j)=>j.kode===kode)?.nama) || jenisSeblakLabel(kode);
  const namaLevel = (lvl) => (levelOptions.find((l)=>Number(l.level)===Number(lvl))?.nama_level) || levelLabel(lvl);

  const baris = useMemo(() => orang.map((p) => {
    let sub = 0;
    let count = 0;
    Object.values(p.items || {}).forEach((it) => { sub += it.harga * it.qty; count += it.qty; });
    const sur = Number((levelMap || {})[p.level] || 0);
    const jenisHarga = Number((jenisOptions.find((j)=>j.kode===p.jenis)?.harga_tambahan) || 0);
    return {
      ...p,
      sub,
      count,
      sur,
      jenisHarga,
      total: sub + sur + jenisHarga,
    };
  }), [orang, levelMap, jenisOptions]);

  const grand = useMemo(() => baris.reduce((acc, b) => ({
    sub: acc.sub + b.sub,
    count: acc.count + b.count,
    sur: acc.sur + b.sur,
    total: acc.total + b.total,
  }), { sub: 0, count: 0, sur: 0, total: 0 }), [baris]);

  const qrisTersedia = Boolean(qrisAktif?.foto);

  const submit = async () => {
    if (!cart || !baris.length) { setErr('Keranjang belum lengkap.'); return; }

    const belum = baris.findIndex((p) => p.count === 0 || !p.nama.trim());
    if (belum !== -1) {
      setErr(`Racikan ${baris[belum].nama || `Orang ${belum + 1}`} belum lengkap (nama dan bahan wajib diisi).`);
      return;
    }

    if (metodeBayar === 'qris' && !qrisTersedia) {
      setErr('Pembayaran QRIS belum tersedia. Silakan pilih Bayar di Kasir atau hubungi kasir.');
      return;
    }

    setLoading(true);
    setErr('');
    const payload = {
      orang: baris.map((p) => ({
        nama: p.nama.trim(),
        level: p.level,
        jenis_seblak: p.jenis || undefined,
        catatan: p.catatan || undefined,
        items: Object.values(p.items).map((it) => ({
          id: +it.id,
          qty: +it.qty,
          catatan: it.catatan || undefined,
        })),
      })),
      catatan,
      metode_bayar: metodeBayar,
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
        window.location.href = data.redirect_url || `/sukses/${encodeURIComponent(data.kode)}`;
      } else {
        reportClientEvent({
          event: res.status === 409 ? 'checkout_conflict' : 'checkout_fail',
          surface: 'checkout',
          status: res.status,
          kode: kodeAman(data.kode),
        });
        setErr(data.message || 'Gagal mengirim pesanan.');
      }
    } catch {
      reportClientEvent({ event: 'checkout_fail', surface: 'checkout', status: 0, kode: 'network' });
      setErr('Terjadi kesalahan koneksi.');
    }
    setLoading(false);
  };

  const editKode = cart?.editKode;
  const labelPesanan = lockedTipe === 'takeaway'
    ? 'Bawa Pulang (QR Kasir)'
    : lockedTipe === 'dine-in'
      ? `Makan di Tempat • ${modeLabel(tipe, meja, true)} (QR Meja)`
      : (tipe === 'takeaway' ? 'Bawa Pulang' : (meja ? `Makan di Tempat • ${modeLabel(tipe, meja, Boolean(qr))}` : 'Pindai QR Meja'));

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
                    <span className="badge text-bg-light border">{namaJenis(p.jenis)}</span>
                    <span className="badge text-bg-light border">Lvl {p.level} - {namaLevel(p.level)}</span>
                  </div>
                  <ul className="list-group list-group-flush mb-2">
                    {Object.values(p.items || {}).map((it) => (
                      <li key={it.id} className="list-group-item d-flex justify-content-between px-0">
                        <span>
                          <ToppingName nama={it.nama} /> <small className="text-secondary">× {it.qty}</small>
                          {it.catatan && <div className="small text-brand"><i className="bi bi-chat-left-text me-1"></i>{it.catatan}</div>}
                        </span>
                        <strong>{rp(it.harga * it.qty)}</strong>
                      </li>
                    ))}
                  </ul>
                  {p.catatan && <div className="small text-secondary mb-1"><i className="bi bi-chat-left-text me-1"></i>Catatan racikan: {p.catatan}</div>}
                  <div className="checkout-person-sum">
                    <span>Subtotal {rp(p.sub)}</span>
                    {p.jenisHarga > 0 && <span>Jenis seblak {rp(p.jenisHarga)}</span>}
                    {p.sur > 0 && <span>Level {rp(p.sur)}</span>}
                  </div>
                </div>
              ))}

              <hr />
              <div className="d-flex justify-content-between"><span>Subtotal semua item</span><span>{rp(grand.sub)}</span></div>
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

          <fieldset className="mb-3">
            <legend className="form-label fw-semibold fs-6 mb-2">Pilih Metode Pembayaran</legend>
            <div className="checkout-pay-options">
              <label className={`checkout-pay-option${metodeBayar === 'tunai' ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="metode_bayar"
                  value="tunai"
                  checked={metodeBayar === 'tunai'}
                  onChange={() => { setMetodeBayar('tunai'); setErr(''); }}
                />
                <span className="checkout-pay-icon"><i className="bi bi-cash-coin" aria-hidden="true"></i></span>
                <span className="checkout-pay-copy">
                  <strong>Bayar di Kasir</strong>
                  <small>Bayar tunai di kasir setelah pesanan dibuat dan dibawa ke kasir.</small>
                </span>
              </label>
              <label className={`checkout-pay-option${metodeBayar === 'qris' ? ' is-selected' : ''}${!qrisTersedia ? ' is-disabled' : ''}`}>
                <input
                  type="radio"
                  name="metode_bayar"
                  value="qris"
                  checked={metodeBayar === 'qris'}
                  disabled={!qrisTersedia}
                  onChange={() => { setMetodeBayar('qris'); setErr(''); }}
                />
                <span className="checkout-pay-icon"><i className="bi bi-qr-code" aria-hidden="true"></i></span>
                <span className="checkout-pay-copy">
                  <strong>QRIS</strong>
                  <small>
                    {qrisTersedia
                      ? 'Pindai gambar QRIS lalu tunggu verifikasi kasir sebelum pesanan diproses.'
                      : 'Pembayaran QRIS belum tersedia saat ini.'}
                  </small>
                </span>
              </label>
            </div>
          </fieldset>

          {metodeBayar === 'tunai' && (
            <div className="alert alert-warning py-2">
              Pembayaran dilakukan <strong>tunai di kasir</strong> setelah pesanan dibuat. Status pesanan menunggu konfirmasi kasir.
            </div>
          )}

          {metodeBayar === 'qris' && qrisTersedia && (
            <div className="alert alert-info py-2" aria-live="polite">
              <div className="fw-semibold mb-1"><i className="bi bi-qr-code-scan me-1" aria-hidden="true"></i>Pembayaran QRIS</div>
              <div className="small">
                Gambar QRIS akan ditampilkan pada halaman berikutnya setelah Anda menekan <strong>Buat Pesanan</strong>.
                Pesanan akan dibuat dengan status <strong>menunggu verifikasi kasir</strong> dan belum diproses sebelum kasir mengonfirmasi pembayaran.
              </div>
            </div>
          )}

          {err && <div className="alert alert-danger" role="alert">{err}</div>}
          <button className="btn btn-brand btn-lg w-100" disabled={loading || !cart || baris.length === 0} onClick={submit}>
            {loading ? 'Memproses pesanan…' : (editKode ? 'Simpan Perubahan' : 'Buat Pesanan')}
          </button>
        </div></div>
      </div></div>

    </AppLayout>
  );
}
