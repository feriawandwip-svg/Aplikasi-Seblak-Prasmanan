import { Head, router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { labelMetodeBayar, labelStatusPembayaran, labelStatusPesanan, labelTipePesanan } from '../../labels';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const fmt = (v) => {
  if (!v) return '-';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

export default function Qris({ pesanan, qrisAktif = null, statusUrl, cancelUrl, cashUrl = null, successUrl }) {
  const [status, setStatus] = useState(pesanan.status_pembayaran);
  const [statusPesanan, setStatusPesanan] = useState(pesanan.status_pesanan);
  const [updatedAt, setUpdatedAt] = useState(pesanan.diperbarui_pada);
  const [checking, setChecking] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [zoom, setZoom] = useState(false);
  const timerRef = useRef(null);
  const inFlightRef = useRef(false);

  const waiting = status === 'pending';

  const cekStatus = async (manual = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (manual) { setChecking(true); setErr(''); }
    try {
      const res = await fetch(statusUrl, { headers: { 'Accept': 'application/json' } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (manual) setErr(data.message || 'Gagal memeriksa status pembayaran.');
        return;
      }
      setStatus(data.status_pembayaran);
      setStatusPesanan(data.status_pesanan);
      setUpdatedAt(data.updated_at);
      if (data.status_pembayaran === 'lunas') {
        setMsg('Pembayaran telah diverifikasi kasir. Mengarahkan ke halaman konfirmasi...');
        window.location.href = data.redirect_url || successUrl;
      } else if (data.status_pembayaran === 'batal') {
        setMsg('Pesanan ini telah dibatalkan.');
      } else if (manual) {
        setMsg('Status masih menunggu verifikasi kasir.');
      }
    } catch {
      if (manual) setErr('Terjadi kesalahan koneksi saat memeriksa status.');
    } finally {
      inFlightRef.current = false;
      if (manual) setChecking(false);
    }
  };

  useEffect(() => {
    const stop = () => { if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; } };
    const start = () => {
      stop();
      if (!waiting || document.hidden) return;
      timerRef.current = setInterval(() => { void cekStatus(false); }, 4000);
    };
    const onVis = () => {
      if (document.hidden) stop();
      else { void cekStatus(false); start(); }
    };
    if (waiting) { void cekStatus(false); start(); }
    document.addEventListener('visibilitychange', onVis);
    return () => { stop(); document.removeEventListener('visibilitychange', onVis); };
  }, [waiting, statusUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!zoom) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setZoom(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);

  const batalkan = async () => {
    if (!confirm('Batalkan pesanan QRIS ini? Stok topping akan dikembalikan.')) return;
    setCanceling(true); setErr(''); setMsg('');
    try {
      const res = await fetch(cancelUrl, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '' },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setStatus('batal');
        setStatusPesanan('batal');
        setMsg(data.message || 'Pesanan QRIS dibatalkan.');
        window.location.href = data.redirect_url || '/menu';
        return;
      }
      if (data.redirect_url && data.status_pembayaran === 'lunas') {
        window.location.href = data.redirect_url;
        return;
      }
      setErr(data.message || 'Gagal membatalkan pesanan.');
    } catch {
      setErr('Terjadi kesalahan koneksi saat membatalkan pesanan.');
    } finally {
      setCanceling(false);
    }
  };

  const [changing, setChanging] = useState(false);
  const ubahKeTunai = async () => {
    if (!cashUrl) return;
    if (!confirm('Ubah metode pembayaran menjadi Bayar di Kasir? Pesanan tetap menunggu verifikasi kasir.')) return;
    setChanging(true); setErr(''); setMsg('');
    try {
      const res = await fetch(cashUrl, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '' },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setMsg(data.message || 'Metode pembayaran diubah ke Bayar di Kasir.');
        window.location.href = data.redirect_url || successUrl;
        return;
      }
      if (data.redirect_url) { window.location.href = data.redirect_url; return; }
      setErr(data.message || 'Gagal mengubah metode pembayaran.');
    } catch {
      setErr('Terjadi kesalahan koneksi saat mengubah metode pembayaran.');
    } finally {
      setChanging(false);
    }
  };

  const badgeClass = status === 'lunas' ? 'text-bg-success' : status === 'batal' ? 'text-bg-secondary' : 'text-bg-warning';

  return (
    <AppLayout>
      <Head title={`Pembayaran QRIS ${pesanan.kode}`} />
      <div className="row justify-content-center"><div className="col-lg-8">
        <div className="card card-soft mb-3"><div className="card-body p-4 p-md-5">
          <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap mb-3">
            <div>
              <span className="checkout-qris-kicker"><i className="bi bi-qr-code-scan" aria-hidden="true"></i> Pembayaran QRIS</span>
              <h2 className="fw-bold mb-1">Pindai QR untuk Membayar</h2>
              <p className="text-secondary mb-0">Pesanan dibuat. Silakan selesaikan pembayaran QRIS, lalu tunggu verifikasi kasir.</p>
            </div>
            <span className={`badge rounded-pill px-3 py-2 ${badgeClass}`}>{labelStatusPembayaran(status)}</span>
          </div>

          <div className="bg-light rounded-4 p-3 mb-3">
            <div className="d-flex justify-content-between gap-2 flex-wrap">
              <div>
                <div className="small text-secondary">Kode Pesanan</div>
                <div className="fs-4 fw-bold text-brand">{pesanan.kode}</div>
                <div className="small text-secondary mt-1">Nama panggilan: {pesanan.nama_pelanggan} • {labelTipePesanan(pesanan)} • {pesanan.jumlah_orang || 1} orang</div>
              </div>
              <div className="text-md-end">
                <div className="small text-secondary">Total Tagihan</div>
                <div className="fs-3 fw-bold">{rp(pesanan.tot_harga)}</div>
                <div className="small text-secondary">Metode: {labelMetodeBayar(pesanan.metode_bayar)}</div>
              </div>
            </div>
          </div>

          {qrisAktif?.foto ? (
            <div className="checkout-qris-card" aria-live="polite">
              <div className="checkout-qris-head">
                <div>
                  <span className="checkout-qris-kicker"><i className="bi bi-shop" aria-hidden="true"></i> Merchant</span>
                  <h5 className="mb-0">{qrisAktif.merchant_label}</h5>
                </div>
                <span className="checkout-qris-total">{rp(pesanan.tot_harga)}</span>
              </div>
              <div className="checkout-qris-body">
                <button type="button" className="checkout-qris-image" onClick={() => setZoom(true)} aria-label="Perbesar gambar QRIS">
                  <img src={qrisAktif.foto} alt={`Gambar QRIS ${qrisAktif.merchant_label}`} />
                </button>
                <div className="checkout-qris-info">
                  <div className="checkout-qris-bill"><span>Total tagihan</span><strong>{rp(pesanan.tot_harga)}</strong></div>
                  <ol className="checkout-qris-steps">
                    <li>Buka aplikasi bank atau dompet digital yang mendukung QRIS.</li>
                    <li>Pindai gambar QRIS di samping.</li>
                    <li>Pastikan merchant <strong>{qrisAktif.merchant_label}</strong> dan nominal <strong>{rp(pesanan.tot_harga)}</strong> sesuai.</li>
                    <li>Selesaikan pembayaran, lalu tunggu kasir memverifikasi.</li>
                  </ol>
                  {qrisAktif.catatan && <p className="checkout-qris-note"><i className="bi bi-info-circle me-1" aria-hidden="true"></i>{qrisAktif.catatan}</p>}
                  <div className="d-flex gap-2 flex-wrap">
                    <button type="button" className="btn btn-sm btn-outline-brand" onClick={() => setZoom(true)}>
                      <i className="bi bi-zoom-in me-1" aria-hidden="true"></i>Perbesar Gambar
                    </button>
                    <a className="btn btn-sm btn-outline-secondary" href={qrisAktif.foto} download={`qris-${qrisAktif.merchant_label || 'kasir'}-${pesanan.kode}`}>
                      <i className="bi bi-download me-1" aria-hidden="true"></i>Unduh Gambar
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="alert alert-warning">
              Gambar QRIS sedang tidak tersedia. Tunjukkan kode pesanan <strong>{pesanan.kode}</strong> ke kasir untuk bantuan pembayaran.
            </div>
          )}

          <div className={`alert py-2 mt-3 mb-2 ${status === 'lunas' ? 'alert-success' : status === 'batal' ? 'alert-secondary' : 'alert-info'}`} aria-live="polite">
            {status === 'lunas' ? (
              <><i className="bi bi-check-circle-fill me-1" aria-hidden="true"></i>Pembayaran <strong>lunas</strong> dan sudah diverifikasi kasir.</>
            ) : status === 'batal' ? (
              <><i className="bi bi-x-circle me-1" aria-hidden="true"></i>Pesanan ini <strong>dibatalkan</strong>.</>
            ) : (
              <><i className="bi bi-hourglass-split me-1" aria-hidden="true"></i>Status pembayaran: <strong>Menunggu verifikasi kasir</strong>. Pesanan belum diproses sebelum kasir mengonfirmasi pembayaran.</>
            )}
          </div>

          <div className="small text-secondary mb-3">
            Status pesanan: <strong>{labelStatusPesanan(statusPesanan)}</strong> • Terakhir diperbarui: {fmt(updatedAt)}
            {waiting && <span className="ms-1">(otomatis memeriksa setiap 4 detik)</span>}
          </div>

          {msg && <div className="alert alert-success py-2" role="status">{msg}</div>}
          {err && <div className="alert alert-danger py-2" role="alert">{err}</div>}

          <div className="d-grid gap-2 d-sm-flex">
            {waiting && (
              <button type="button" className="btn btn-brand" onClick={() => void cekStatus(true)} disabled={checking}>
                <i className={`bi ${checking ? 'bi-arrow-repeat sb-spin' : 'bi-arrow-clockwise'} me-1`} aria-hidden="true"></i>
                {checking ? 'Memeriksa...' : 'Cek Status Sekarang'}
              </button>
            )}
            {waiting && cashUrl && (
              <button type="button" className="btn btn-outline-secondary" onClick={ubahKeTunai} disabled={changing || canceling}>
                <i className="bi bi-cash-coin me-1" aria-hidden="true"></i>{changing ? 'Mengubah...' : 'Ubah ke Bayar di Kasir'}
              </button>
            )}
            {waiting && (
              <button type="button" className="btn btn-outline-danger" onClick={batalkan} disabled={canceling || changing}>
                <i className="bi bi-x-circle me-1" aria-hidden="true"></i>{canceling ? 'Membatalkan...' : 'Batalkan Pesanan QRIS'}
              </button>
            )}
            {status === 'lunas' && (
              <a className="btn btn-brand" href={successUrl}>Lihat Konfirmasi Pesanan</a>
            )}
            {status === 'batal' && (
              <button type="button" className="btn btn-brand" onClick={() => router.visit('/menu')}>Kembali ke Menu</button>
            )}
          </div>
        </div></div>
      </div></div>

      {zoom && qrisAktif?.foto && (
        <div className="checkout-qris-modal" role="dialog" aria-modal="true" aria-label={`Gambar QRIS ${qrisAktif.merchant_label}`} onMouseDown={(e) => { if (e.target === e.currentTarget) setZoom(false); }}>
          <div className="checkout-qris-modal-card">
            <div className="d-flex justify-content-between align-items-start gap-3 mb-2">
              <div>
                <div className="small text-secondary">Pindai QRIS</div>
                <h5 className="mb-0">{qrisAktif.merchant_label}</h5>
                <div className="fw-bold text-brand">{rp(pesanan.tot_harga)}</div>
              </div>
              <button type="button" className="btn-close" aria-label="Tutup gambar QRIS" onClick={() => setZoom(false)}></button>
            </div>
            <img className="checkout-qris-modal-img" src={qrisAktif.foto} alt={`Gambar QRIS ${qrisAktif.merchant_label}`} />
            <a className="btn btn-brand w-100 mt-3" href={qrisAktif.foto} download={`qris-${qrisAktif.merchant_label || 'kasir'}-${pesanan.kode}`}>
              <i className="bi bi-download me-1" aria-hidden="true"></i>Unduh Gambar QRIS
            </a>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
