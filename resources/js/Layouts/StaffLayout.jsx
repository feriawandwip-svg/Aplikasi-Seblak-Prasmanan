import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

const NAV_GROUPS = [
  {
    heading: 'Utama',
    items: [
      { href: '/kasir', label: 'Dasbor Kasir', icon: 'bi-speedometer2', roles: ['kasir', 'admin'] },
      { href: '/omzet', label: 'Omzet', icon: 'bi-graph-up-arrow', roles: ['kasir', 'admin'] },
      { href: '/menu-terlaris', label: 'Menu Terlaris', icon: 'bi-trophy', roles: ['kasir', 'admin'] },
      { href: '/owner/history', label: 'Riwayat Sistem', icon: 'bi-clock-history', roles: ['admin'] },
    ],
  },
  {
    heading: 'Manajemen',
    items: [
      { href: '/owner/karyawan', label: 'Manajemen Karyawan', icon: 'bi-people', roles: ['admin'] },
      { href: '/owner/qris', label: 'QRIS Kasir', icon: 'bi-qr-code-scan', roles: ['admin'] },
    ],
  },
  {
    heading: 'Operasional',
    items: [
      { href: '/stok', label: 'Stok / Menu', icon: 'bi-basket', roles: ['kasir', 'admin'] },
      { href: '/qr', label: 'QR / Meja', icon: 'bi-qr-code', roles: ['kasir', 'admin'] },
    ],
  },
  {
    heading: 'Akun',
    items: [
      { href: '/password', label: 'Ubah Kata Sandi', icon: 'bi-lock', roles: ['kasir', 'admin'] },
    ],
  },
];

export default function StaffLayout({ children, title, breadcrumb = null, topbar = null }) {
  const page = usePage();
  const { auth, flash, errors } = page.props;
  const staf = auth?.staff;
  const path = (page.url || '/').split('?')[0];
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    setUserOpen(false);
  }, [path]);

  const mintaLogout = (e) => {
    e.preventDefault();
    setMenuOpen(false);
    setUserOpen(false);
    setConfirmLogout(true);
  };

  const logout = () => {
    router.post('/logout');
  };

  return (
    <div className={`staff-shell${menuOpen ? ' sb-sidenav-toggled' : ''}`}>
      <nav className="sb-topnav" aria-label="Navigasi atas">
        <button
          type="button"
          className="sb-topnav-toggle"
          aria-label="Tampilkan atau sembunyikan menu samping"
          aria-expanded={menuOpen}
          aria-controls="staff-sidenav"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <i className="bi bi-list" aria-hidden="true"></i>
        </button>

        <Link className="sb-topnav-brand" href="/kasir">
          <span className="sb-brand-mark" aria-hidden="true"><i className="bi bi-fire"></i></span>
          <span>Seblak Prasmanan</span>
        </Link>

        <div className="sb-topnav-search">
          {topbar}
        </div>

        <div className="sb-topnav-user">
          <button
            type="button"
            className="sb-user-btn"
            aria-haspopup="menu"
            aria-expanded={userOpen}
            onClick={() => setUserOpen((v) => !v)}
          >
            <span className="sb-user-avatar" aria-hidden="true"><i className="bi bi-person-circle"></i></span>
            <span className="sb-user-meta">
              <span className="sb-user-name">{staf?.nama || 'Staf'}</span>
              <span className="sb-user-role">{staf?.role || '-'}</span>
            </span>
            <i className={`bi ${userOpen ? 'bi-chevron-up' : 'bi-chevron-down'} sb-user-caret`} aria-hidden="true"></i>
          </button>
          {userOpen && (
            <div className="sb-user-menu" role="menu" aria-label="Menu pengguna">
              <div className="sb-user-menu-head">
                <div className="sb-user-menu-name">{staf?.nama}</div>
                <div className="sb-user-menu-role">Masuk sebagai {staf?.role}</div>
              </div>
              <Link className="sb-user-menu-item" role="menuitem" href="/password" onClick={() => setUserOpen(false)}>
                <i className="bi bi-lock" aria-hidden="true"></i>
                <span>Ubah Kata Sandi</span>
              </Link>
              <button type="button" className="sb-user-menu-item is-danger" role="menuitem" onClick={mintaLogout}>
                <i className="bi bi-box-arrow-right" aria-hidden="true"></i>
                <span>Keluar</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      <div className="sb-layout">
        <aside id="staff-sidenav" className={`sb-sidenav${menuOpen ? ' is-open' : ''}`}>
          <div className="sb-sidenav-menu">
            <nav className="sb-sidenav-nav" aria-label="Navigasi staf">
              {NAV_GROUPS.map((group) => {
                const visible = group.items.filter((item) => staf && item.roles.includes(staf.role));
                if (visible.length === 0) return null;
                return (
                  <div className="sb-sidenav-section" key={group.heading}>
                    <div className="sb-sidenav-heading">{group.heading}</div>
                    {visible.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`sb-sidenav-link${path === item.href ? ' active' : ''}`}
                      >
                        <span className="sb-nav-link-icon"><i className={`bi ${item.icon}`} aria-hidden="true"></i></span>
                        <span>{item.label}</span>
                      </Link>
                    ))}
                  </div>
                );
              })}
              <div className="sb-sidenav-section">
                <div className="sb-sidenav-heading">Sesi</div>
                <button type="button" className="sb-sidenav-link sb-sidenav-logout" onClick={mintaLogout}>
                  <span className="sb-nav-link-icon"><i className="bi bi-box-arrow-right" aria-hidden="true"></i></span>
                  <span>Keluar</span>
                </button>
              </div>
            </nav>
          </div>
          <div className="sb-sidenav-footer">
            <div className="sb-sidenav-footer-label">Masuk sebagai:</div>
            <div className="sb-sidenav-footer-name">{staf?.nama || '-'}</div>
          </div>
        </aside>

        {menuOpen && (
          <button
            type="button"
            className="sb-sidenav-backdrop"
            aria-label="Tutup menu"
            onClick={() => setMenuOpen(false)}
          />
        )}

        <div className="sb-main">
          <main className="sb-content">
            {title && (
              <div className="sb-page-header">
                <div>
                  <h1 className="sb-page-title">{title}</h1>
                  {breadcrumb ? (
                    <ol className="sb-breadcrumb" aria-label="Jejak navigasi">
                      {breadcrumb.map((item, idx) => (
                        <li key={`${item.label}-${idx}`} className={`sb-breadcrumb-item${item.href ? '' : ' active'}`}>
                          {item.href ? <Link href={item.href}>{item.label}</Link> : <span>{item.label}</span>}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <ol className="sb-breadcrumb" aria-label="Jejak navigasi">
                      <li className="sb-breadcrumb-item"><Link href="/kasir">Dasbor</Link></li>
                      <li className="sb-breadcrumb-item active"><span>{title}</span></li>
                    </ol>
                  )}
                </div>
              </div>
            )}
            {flash?.welcome && <div className="alert alert-success sb-alert" role="status">{flash.welcome}</div>}
            {flash?.ok && <div className="alert alert-success sb-alert" role="status">{flash.ok}</div>}
            {flash?.error && <div className="alert alert-danger sb-alert" role="alert">{flash.error}</div>}
            {Object.keys(errors || {}).length > 0 && (
              <div className="alert alert-danger sb-alert" role="alert">
                <ul className="mb-0 ps-3">{Object.values(errors).map((e, i) => <li key={i}>{e}</li>)}</ul>
              </div>
            )}
            {children}
          </main>
          <footer className="sb-footer">
            <span>Seblak Prasmanan</span>
            <span className="sb-footer-muted">Panel operasional staf</span>
          </footer>
        </div>
      </div>

      {confirmLogout && (
        <div className="logout-modal-backdrop" role="dialog" aria-modal="true" aria-label="Konfirmasi keluar">
          <div className="card card-soft logout-modal">
            <div className="card-body p-4">
              <div className="d-flex align-items-start gap-3 mb-3">
                <div className="logout-modal-icon"><i className="bi bi-box-arrow-right"></i></div>
                <div>
                  <h5 className="fw-bold mb-1">Keluar dari akun?</h5>
                  <p className="text-secondary small mb-0">Apakah Anda yakin ingin keluar dari akun ini? Anda perlu masuk kembali untuk mengakses dasbor.</p>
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
