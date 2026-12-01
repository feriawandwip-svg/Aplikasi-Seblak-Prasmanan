import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';

export default function Qr({ meja, mejaList, url }) {
  const ref = useRef(null);
  useEffect(() => {
    const img = ref.current;
    if (!img) return;
    const src = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(url)}`;
    img.src = src;
  }, [url]);

  return (
    <StaffLayout title="QR Meja">
      <Head title="QR Meja" />
      <div className="card card-soft print-area"><div className="card-body text-center p-4">
        <div className="mb-3 no-print">
          <label className="form-label fw-semibold">Pilih Meja</label>
          <div className="d-flex flex-wrap justify-content-center gap-2">
            {mejaList.map(m => (
              <Link key={m} href={`/qr?meja=${m}`} className={`btn btn-sm ${m===meja?'btn-brand':'btn-outline-secondary'}`}>Meja {m}</Link>
            ))}
          </div>
        </div>
        <div className="bg-white d-inline-block p-3 rounded border mb-3">
          <img ref={ref} alt={`QR Meja ${meja}`} width="280" height="280" />
        </div>
        <h4 className="fw-bold">Meja {meja}</h4>
        <p className="text-secondary small mb-3">{url}</p>
        <button className="btn btn-brand no-print" onClick={() => window.print()}>Cetak QR</button>
      </div></div>
    </StaffLayout>
  );
}
