import { Link, usePage } from '@inertiajs/react';

export default function AppLayout({ children, title }) {
  const { flash } = usePage().props;
  return (
    <div>
      <nav className="navbar navbar-expand-lg bg-white border-bottom sticky-top">
        <div className="container">
          <Link className="navbar-brand fw-bold text-brand" href="/">
            <i className="bi bi-fire me-1"></i>Seblak Prasmanan
          </Link>
          {title && <span className="text-secondary small ms-auto">{title}</span>}
        </div>
      </nav>
      <main className="py-4">
        <div className="container">
          {flash?.ok && <div className="alert alert-success">{flash.ok}</div>}
          {flash?.error && <div className="alert alert-danger">{flash.error}</div>}
          {children}
        </div>
      </main>
    </div>
  );
}
