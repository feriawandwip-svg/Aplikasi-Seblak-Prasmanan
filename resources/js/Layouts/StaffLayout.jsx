import { Link, router, usePage } from '@inertiajs/react';

export default function StaffLayout({ children, title }) {
  const { auth, flash, errors } = usePage().props;
  const staf = auth?.staff;
  const logout = (e) => { e.preventDefault(); if (confirm('Yakin keluar?')) router.post('/logout'); };
  return (
    <div>
      <nav className="navbar navbar-expand-lg navbar-dark navbar-spicy">
        <div className="container">
          <Link className="navbar-brand fw-bold d-inline-flex align-items-center gap-2" href="/kasir">
            <span className="brand-mark brand-mark-light"><i className="bi bi-fire"></i></span>
            <span>Seblak Prasmanan</span>
          </Link>
          <div className="d-flex gap-2 align-items-center ms-auto">
            {staf && ['kasir','admin','pemilik'].includes(staf.role) && <Link href="/kasir" className="btn btn-sm btn-outline-light">Kasir</Link>}
            {staf && ['dapur','admin','pemilik'].includes(staf.role) && <Link href="/dapur" className="btn btn-sm btn-outline-light">Dapur</Link>}
            {staf && ['kasir','admin','pemilik'].includes(staf.role) && <Link href="/stok" className="btn btn-sm btn-outline-light">Stok</Link>}
            {staf && ['kasir','admin','pemilik'].includes(staf.role) && <Link href="/qr?meja=1" className="btn btn-sm btn-outline-light">QR</Link>}
            {staf && <Link href="/password" className="btn btn-sm btn-outline-light">Kata Sandi</Link>}
            {staf && <span className="text-white small d-none d-md-inline">{staf.nama} ({staf.role})</span>}
            <form onSubmit={logout} className="m-0"><button className="btn btn-sm btn-light">Keluar</button></form>
          </div>
        </div>
      </nav>
      <main className="py-4">
        <div className="container">
          {title && <h2 className="fw-bold mb-3">{title}</h2>}
          {flash?.welcome && <div className="alert alert-success">{flash.welcome}</div>}
          {flash?.ok && <div className="alert alert-success">{flash.ok}</div>}
          {flash?.error && <div className="alert alert-danger">{flash.error}</div>}
          {Object.keys(errors || {}).length > 0 && (
            <div className="alert alert-danger">
              <ul className="mb-0 ps-3">{Object.values(errors).map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
