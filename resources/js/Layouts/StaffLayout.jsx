import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { href: '/kasir', label: 'Dasbor Kasir', icon: 'bi-house-door', roles: ['kasir', 'admin', 'pemilik'] },
  { href: '/omzet', label: 'Omzet', icon: 'bi-graph-up-arrow', roles: ['kasir', 'admin', 'pemilik'] },
  { href: '/menu-terlaris', label: 'Menu Terlaris', icon: 'bi-trophy', roles: ['kasir', 'admin', 'pemilik'] },
  { href: '/dapur', label: 'Dapur', icon: 'bi-fire', roles: ['dapur', 'admin', 'pemilik'] },
  { href: '/stok', label: 'Stok / Menu', icon: 'bi-basket', roles: ['kasir', 'admin', 'pemilik'] },
  { href: '/qr', label: 'QR / Meja', icon: 'bi-qr-code', roles: ['kasir', 'admin', 'pemilik'] },
  { href: '/password', label: 'Kata Sandi', icon: 'bi-lock', roles: ['kasir', 'dapur', 'admin', 'pemilik'] },
];

export default function StaffLayout({ children, title }) {
  const page = usePage();
  const { auth, flash, errors } = page.props;
  const staf = auth?.staff;
  const path = (page.url || '/').split('?')[0];
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [path]);

  const mintaLogout = (e) => {
    e.preventDefault();
    setMenuOpen(false);
    setConfirmLogout(true);
  };

  const logout = () => {
    router.post('/logout');
  };

  return (
    <div className="staff-shell">
      <aside className={`staff-sidebar${menuOpen ? ' is-open' : ''}`}>
        <Link className="staff-brand" href={staf?.role === 'dapur' ? '/dapur' : '/kasir'}>
          <span className="staff-brand-mark"><i className="bi bi-fire"></i></span>
          <span>Seblak <strong>Prasmanan</strong></span>
        </Link>

        <nav className="staff-nav" aria-label="Navigasi staf">
          {NAV_ITEMS.filter((item) => staf && item.roles.includes(staf.role)).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`staff-nav-link${path === item.href ? ' active' : ''}`}
            >
              <i className={`bi ${item.icon}`} aria-hidden="true"></i>
              <span>{item.label}</span>
            </Link>
          ))}
          <button type="button" className="staff-nav-link staff-nav-logout" onClick={mintaLogout}>
            <i className="bi bi-box-arrow-right" aria-hidden="true"></i>
            <span>Keluar</span>
          </button>
        </nav>

        <div className="staff-sidebar-foot">
          <div className="staff-user-name">{staf?.nama}</div>
          <div className="staff-user-role">{staf?.role}</div>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          className="staff-sidebar-backdrop"
          aria-label="Tutup menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div className="staff-main">
        <header className="staff-topbar">
          <button
            type="button"
            className="staff-menu-btn"
            aria-label="Buka menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <i className="bi bi-list"></i>
          </button>
          <span className="staff-topbar-brand">Seblak Prasmanan</span>
          <span className="staff-topbar-user">{staf?.nama} <span>({staf?.role})</span></span>
        </header>

        <main className="staff-content">
          {title && <h1 className="staff-page-title">{title}</h1>}
          {flash?.welcome && <div className="alert alert-success">{flash.welcome}</div>}
          {flash?.ok && <div className="alert alert-success">{flash.ok}</div>}
          {flash?.error && <div className="alert alert-danger">{flash.error}</div>}
          {Object.keys(errors || {}).length > 0 && (
            <div className="alert alert-danger">
              <ul className="mb-0 ps-3">{Object.values(errors).map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          )}
          {children}
        </main>
      </div>

      {confirmLogout && (
        <div className="logout-modal-backdrop" role="dialog" aria-modal="true" aria-label="Konfirmasi keluar">
          <div className="card card-soft logout-modal">
            <div className="card-body p-4">
              <div className="d-flex align-items-start gap-3 mb-3">
                <div className="logout-modal-icon"><i className="bi bi-box-arrow-right"></i></div>
                <div>
                  <h5 className="fw-bold mb-1">Keluar dari akun?</h5>
                  <p className="text-secondary small mb-0">Apakah Anda yakin ingin keluar dari akun ini? Anda perlu login lagi untuk mengakses dasbor.</p>
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setConfirmLogout(false)}>Batal</button>
                <button type="button" className="btn btn-danger" onClick={logout}>Ya, Keluar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
