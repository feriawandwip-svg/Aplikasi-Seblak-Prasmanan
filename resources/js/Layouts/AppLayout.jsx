import { Link, usePage } from '@inertiajs/react';

export default function AppLayout({ children, title }) {
  const { flash } = usePage().props;
  return (
    <div>
      <nav className="navbar navbar-expand-lg navbar-app sticky-top">
        <div className="container">
          <Link className="navbar-brand fw-bold d-inline-flex align-items-center gap-2" href="/">
            <span className="brand-mark"><i className="bi bi-fire"></i></span>
            <span>Seblak <span className="text-brand">Prasmanan</span></span>
          </Link>
          {title && <span className="text-secondary small ms-auto">{title}</span>}
        </div>
      </nav>
      <main className="app-main py-4">
        <div className="container">
          {flash?.ok && <div className="alert alert-success">{flash.ok}</div>}
          {flash?.error && <div className="alert alert-danger">{flash.error}</div>}
          {children}
        </div>
      </main>
    </div>
  );
}
