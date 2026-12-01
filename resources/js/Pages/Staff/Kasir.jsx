import { Head, router } from '@inertiajs/react';
import { useEffect } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';
import { labelStatusPembayaran, labelStatusPesanan, labelTipePesanan } from '../../labels';

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const statusBadge = (s) => ({ pending: 'warning', lunas: 'success', batal: 'secondary' }[s] || 'secondary');

function printStruk(o) {
  const items = (o.details || []).map(d => `<tr><td>${d.nama_barang} x${d.qty}${d.catatan ? `<div style="color:#b23c17;font-size:11px">${d.catatan}</div>` : ''}</td><td style="text-align:right">${rp(d.subtotal)}</td></tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Struk ${o.kode}</title>
  <style>body{font-family:Arial,sans-serif;padding:16px;color:#111} .wrap{max-width:320px;margin:0 auto} h2{margin:0;text-align:center} .muted{color:#666;font-size:12px;text-align:center} table{width:100%;border-collapse:collapse;margin:12px 0;font-size:13px} td{padding:4px 0;border-bottom:1px dashed #ddd} .tot td{font-weight:bold;border-bottom:none} .center{text-align:center;font-size:12px;color:#666;margin-top:12px}</style>
  </head><body><div class="wrap">
    <h2>Seblak Prasmanan</h2><div class="muted">Struk Pembayaran</div><hr/>
    <div style="font-size:13px">
      <div><strong>Kode:</strong> ${o.kode}</div>
      <div><strong>Nama:</strong> ${o.nama_pelanggan}</div>
      <div><strong>Tipe:</strong> ${labelTipePesanan(o)}</div>
      <div><strong>Kuah:</strong> ${o.kuah?.nama || '-'} / Level ${o.level}</div>
      <div><strong>Waktu:</strong> ${new Date(o.dibuat_pada).toLocaleString('id-ID')}</div>
      <div><strong>Status:</strong> ${labelStatusPembayaran(o.status_pembayaran)} / ${labelStatusPesanan(o.status_pesanan)}</div>
    </div>
    <table>${items}
      <tr><td>Kuah</td><td style="text-align:right">${Number(o.harga_kuah)>0?rp(o.harga_kuah):'Gratis'}</td></tr>
      ${Number(o.surcharge_level)>0?`<tr><td>Biaya Tambahan Level ${o.level}</td><td style="text-align:right">${rp(o.surcharge_level)}</td></tr>`:''}
      <tr class="tot"><td>Total</td><td style="text-align:right">${rp(o.tot_harga)}</td></tr>
    </table>
    ${o.catatan ? `<div style="font-size:12px">Catatan: ${o.catatan}</div>` : ''}
    <div class="center">Terima kasih!</div>
  </div><script>window.onload=()=>{window.print();}</script></body></html>`;
  const w = window.open('', '_blank', 'width=420,height=640');
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

function OrderCard({ o, staf, showActions }) {
  const readOnly = staf?.role === 'pemilik';
  return (
    <div className="card card-soft mb-3 border-start border-4 border-danger"><div className="card-body">
      <div className="d-flex justify-content-between"><div><strong className="text-brand">{o.kode}</strong> <span className={`badge text-bg-${statusBadge(o.status_pembayaran)}`}>{labelStatusPembayaran(o.status_pembayaran)}</span> <span className="badge text-bg-info">{labelStatusPesanan(o.status_pesanan)}</span></div><strong>{rp(o.tot_harga)}</strong></div>
      <div className="small text-secondary mb-2">{o.nama_pelanggan} · {labelTipePesanan(o)} · {o.kuah?.nama || '-'} · Level {o.level} · {new Date(o.dibuat_pada).toLocaleString('id-ID')}</div>
      {o.catatan && <div className="alert alert-warning py-1 px-2 small mb-2">Catatan: {o.catatan}</div>}
      <div className="small mb-2">
        {(o.details||[]).map(d => (
          <span key={d.id} className="me-3 d-inline-block">
            {d.nama_barang} <strong>×{d.qty}</strong>
            {d.catatan && <span className="text-brand"> ({d.catatan})</span>}
          </span>
        ))}
      </div>
      <div className="d-flex gap-2 flex-wrap">
        {showActions && !readOnly && (
          <>
            <button className="btn btn-brand btn-sm" onClick={() => router.post(`/kasir/pesanan/${o.id}/lunas`, {}, { preserveScroll: true })}>Konfirmasi Lunas & Setujui</button>
            <button className="btn btn-outline-danger btn-sm" onClick={() => { if(confirm('Batalkan pesanan ini?')) router.post(`/kasir/pesanan/${o.id}/batal`, {}, { preserveScroll: true }); }}>Batalkan</button>
          </>
        )}
        <button className="btn btn-outline-secondary btn-sm" onClick={() => printStruk(o)}><i className="bi bi-printer me-1"></i>Struk</button>
      </div>
    </div></div>
  );
}

export default function Kasir({ staf, pending, lunas, batal, kpi, terlaris }) {
  useEffect(() => { const t = setInterval(() => router.reload({ only: ['pending','lunas','batal','kpi','terlaris'] }), 8000); return () => clearInterval(t); }, []);
  return (
    <StaffLayout title="Dasbor Kasir">
      <Head title="Kasir" />
      <div className="text-secondary mb-3">{staf?.nama} · {staf?.role} {staf?.role==='pemilik'?'(baca saja)':''} · muat ulang otomatis 8 detik</div>
      <div className="row g-3 mb-4">
        {[['Omzet Hari Ini', rp(kpi.omzet), `${kpi.lunas} pesanan lunas`], ['Antrean Dapur', kpi.antrean, 'antre dikerjakan'], ['Menunggu Bayar', kpi.pending, 'pesanan menunggu']].map(([l,v,c]) => (
          <div className="col-md-4" key={l}><div className="card card-soft h-100"><div className="card-body"><div className="text-secondary small">{l}</div><div className="fs-4 fw-bold text-brand">{v}</div><div className="small text-secondary">{c}</div></div></div></div>
        ))}
      </div>
      <div className="card card-soft mb-4"><div className="card-body">
        <h5 className="fw-semibold mb-3">Menu Terlaris Hari Ini</h5>
        {terlaris.length === 0 ? <div className="text-secondary">Belum ada transaksi hari ini.</div> : terlaris.map((t,i) => (
          <div key={i} className="d-flex justify-content-between border-bottom py-2"><span><span className="badge text-bg-danger me-2">{i+1}</span>{t.nama_barang} <span className="text-secondary">× {t.total}</span></span><strong>{rp(t.omzet)}</strong></div>
        ))}
      </div></div>

      <h4 className="fw-bold">Menunggu Pembayaran ({pending.length})</h4>
      {pending.length === 0 ? <div className="card card-soft mb-4"><div className="card-body text-secondary">Tidak ada pesanan menunggu pembayaran.</div></div> : pending.map(o => <OrderCard key={o.id} o={o} staf={staf} showActions />)}

      <h4 className="fw-bold mt-4">Sudah Lunas ({lunas.length})</h4>
      {lunas.length === 0 ? <div className="text-secondary mb-4">Belum ada pembayaran tercatat.</div> : lunas.map(o => (
        <div key={o.id} className="card card-soft mb-2"><div className="card-body py-3 d-flex justify-content-between align-items-center gap-2"><div><strong>{o.kode}</strong> <span className="badge text-bg-success">{labelStatusPembayaran(o.status_pembayaran)}</span> <span className="badge text-bg-info">{labelStatusPesanan(o.status_pesanan)}</span><div className="small text-secondary">{o.nama_pelanggan} · {labelTipePesanan(o)}</div></div><div className="d-flex align-items-center gap-2"><strong>{rp(o.tot_harga)}</strong><button className="btn btn-outline-secondary btn-sm" onClick={() => printStruk(o)}>Struk</button></div></div></div>
      ))}

      <h4 className="fw-bold mt-4">Dibatalkan ({batal.length})</h4>
      {batal.length === 0 ? <div className="text-secondary">Tidak ada pesanan dibatalkan.</div> : batal.map(o => (
        <div key={o.id} className="card card-soft mb-2"><div className="card-body py-3 d-flex justify-content-between text-secondary"><div><strong>{o.kode}</strong> <span className="badge text-bg-secondary">Batal</span><div className="small">{o.nama_pelanggan}</div></div><strong>{rp(o.tot_harga)}</strong></div></div>
      ))}
    </StaffLayout>
  );
}
