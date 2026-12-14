import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';

const DEMO_ACCOUNTS = [
  { role: 'Kasir', username: 'kasir', password: 'kasir123' },
  { role: 'Dapur', username: 'dapur', password: 'dapur123' },
  { role: 'Admin', username: 'admin', password: 'admin123' },
  { role: 'Pemilik', username: 'pemilik', password: 'pemilik123' },
];

function Chili({ className }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M41 12c5 0 8 3 8 7 0 3-2 5-5 6 2 9-2 20-10 27-8 7-19 9-26 5-4-2-5-6-2-9 4-4 11-4 17-7 7-4 12-12 13-20-3-1-5-3-5-6 0-3 4-3 10-3Z"
        fill="currentColor"
      />
      <path
        d="M46 8c4 0 7 3 7 6 0 3-3 5-7 5"
        stroke="#4d7c0f"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StaffCrew() {
  return (
    <svg
      viewBox="0 0 620 510"
      className="staff-login-illustration"
      role="img"
      aria-label="Ilustrasi koki dan tiga pelayan tersenyum di belakang semangkuk seblak yang mengepul"
    >
      <defs>
        <linearGradient id="loginBowlGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#b91c1c" />
        </linearGradient>
        <linearGradient id="loginBrothGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
      </defs>

      {/* Koki */}
      <g transform="translate(74 104)">
        <ellipse cx="60" cy="34" rx="38" ry="22" fill="#fff7f2" />
        <rect x="24" y="34" width="72" height="38" rx="12" fill="#fff7f2" />
        <rect x="17" y="64" width="86" height="16" rx="8" fill="#ffe4d6" />
        <circle cx="60" cy="114" r="30" fill="#f7c9a7" />
        <circle cx="30" cy="116" r="7" fill="#f7c9a7" />
        <circle cx="90" cy="116" r="7" fill="#f7c9a7" />
        <path d="M31 112c-3-26 11-42 29-42s32 16 29 42c-3-12-13-18-29-18s-26 6-29 18Z" fill="#3b241c" />
        <circle cx="50" cy="112" r="3.4" fill="#3b241c" />
        <circle cx="70" cy="112" r="3.4" fill="#3b241c" />
        <path d="M50 126c4 6 16 6 20 0" stroke="#a15b3c" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="18" y="146" width="84" height="148" rx="40" fill="#fff7f2" />
        <path d="M44 146l16 20 16-20-4-6H48Z" fill="#dc2626" />
        <circle cx="60" cy="196" r="3.2" fill="#e5b9a4" />
        <circle cx="60" cy="216" r="3.2" fill="#e5b9a4" />
        <path d="M28 206c-14 12-18 30-12 46" stroke="#fff7f2" strokeWidth="16" strokeLinecap="round" fill="none" />
        <path d="M92 206c14 12 18 30 12 46" stroke="#fff7f2" strokeWidth="16" strokeLinecap="round" fill="none" />
        <circle cx="15" cy="256" r="9" fill="#f7c9a7" />
        <circle cx="105" cy="256" r="9" fill="#f7c9a7" />
      </g>

      {/* Pelayan pria */}
      <g transform="translate(206 108)">
        <circle cx="60" cy="114" r="30" fill="#e8ab80" />
        <circle cx="30" cy="116" r="7" fill="#e8ab80" />
        <circle cx="90" cy="116" r="7" fill="#e8ab80" />
        <path d="M30 110c-2-27 13-42 30-42s32 15 30 42c-5-11-14-17-30-17s-25 6-30 17Z" fill="#2f1c16" />
        <circle cx="50" cy="112" r="3.4" fill="#2f1c16" />
        <circle cx="70" cy="112" r="3.4" fill="#2f1c16" />
        <path d="M50 126c4 6 16 6 20 0" stroke="#8a4a2c" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="18" y="148" width="84" height="146" rx="40" fill="#fff7f2" />
        <path d="M34 168h52v92H34Z" fill="#991b1b" />
        <path d="M50 148l10 8 10-8-10-4Z" fill="#dc2626" />
        <path d="M42 148l10 7-6 10-8-12Z" fill="#dc2626" />
        <path d="M78 148l-10 7 6 10 8-12Z" fill="#dc2626" />
        <path d="M28 206c-14 12-18 30-12 46" stroke="#fff7f2" strokeWidth="16" strokeLinecap="round" fill="none" />
        <path d="M92 206c14 12 18 30 12 46" stroke="#fff7f2" strokeWidth="16" strokeLinecap="round" fill="none" />
        <circle cx="15" cy="256" r="9" fill="#e8ab80" />
        <circle cx="105" cy="256" r="9" fill="#e8ab80" />
      </g>

      {/* Pelayan wanita dengan tablet */}
      <g transform="translate(338 100)">
        <circle cx="60" cy="72" r="17" fill="#4a2b22" />
        <circle cx="60" cy="116" r="30" fill="#f2b98f" />
        <circle cx="30" cy="118" r="7" fill="#f2b98f" />
        <circle cx="90" cy="118" r="7" fill="#f2b98f" />
        <path d="M28 114c-2-30 14-46 32-46s34 16 32 46c-4-13-14-20-32-20s-28 7-32 20Z" fill="#4a2b22" />
        <circle cx="50" cy="114" r="3.4" fill="#2f1c16" />
        <circle cx="70" cy="114" r="3.4" fill="#2f1c16" />
        <path d="M46 106c2-2 5-2 7-1M67 105c2-1 5-1 7 1" stroke="#2f1c16" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M52 128c3 5 13 5 16 0" stroke="#b85f3b" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="20" y="152" width="80" height="146" rx="38" fill="#dc2626" />
        <path d="M42 152l18 22 18-22-9-6H51Z" fill="#fff7f2" />
        <rect x="34" y="200" width="52" height="46" rx="7" fill="#1f2937" />
        <rect x="40" y="206" width="40" height="34" rx="3" fill="#dbeafe" />
        <path d="M46 214h28M46 222h20M46 230h24" stroke="#93c5fd" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="34" cy="222" r="8" fill="#f2b98f" />
        <circle cx="86" cy="222" r="8" fill="#f2b98f" />
        <path d="M24 208c-12 10-14 26-8 40" stroke="#dc2626" strokeWidth="15" strokeLinecap="round" fill="none" />
        <path d="M96 208c12 10 14 26 8 40" stroke="#dc2626" strokeWidth="15" strokeLinecap="round" fill="none" />
        <circle cx="14" cy="254" r="8.5" fill="#f2b98f" />
        <circle cx="106" cy="254" r="8.5" fill="#f2b98f" />
      </g>

      {/* Pelayan wanita melambai */}
      <g transform="translate(468 106)">
        <path d="M88 92c16 6 24 20 22 38-12-2-20-12-22-24Z" fill="#3b241c" />
        <circle cx="60" cy="114" r="30" fill="#f7c9a7" />
        <circle cx="30" cy="116" r="7" fill="#f7c9a7" />
        <circle cx="90" cy="116" r="7" fill="#f7c9a7" />
        <path d="M28 112c-2-29 14-44 32-44s34 15 32 44c-5-12-15-18-32-18s-27 6-32 18Z" fill="#3b241c" />
        <path d="M28 112c-6 10-6 22-2 32 6-2 10-8 10-16Z" fill="#3b241c" />
        <circle cx="50" cy="112" r="3.4" fill="#3b241c" />
        <circle cx="70" cy="112" r="3.4" fill="#3b241c" />
        <path d="M46 104c2-2 5-2 7-1M67 103c2-1 5-1 7 1" stroke="#3b241c" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M52 126c3 5 13 5 16 0" stroke="#b85f3b" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="20" y="150" width="80" height="148" rx="38" fill="#991b1b" />
        <path d="M44 150l16 20 16-20-6-6H50Z" fill="#fff7f2" />
        <rect x="42" y="216" width="36" height="22" rx="6" fill="#fff7f2" opacity=".85" />
        <path d="M96 204c16-8 24-26 22-46" stroke="#991b1b" strokeWidth="16" strokeLinecap="round" fill="none" />
        <circle cx="118" cy="152" r="10" fill="#f7c9a7" />
        <path d="M24 206c-12 10-14 26-8 40" stroke="#991b1b" strokeWidth="15" strokeLinecap="round" fill="none" />
        <circle cx="14" cy="252" r="8.5" fill="#f7c9a7" />
      </g>

      {/* Mangkuk seblak */}
      <ellipse cx="310" cy="490" rx="182" ry="16" fill="#450a0a" opacity=".28" />
      <path d="M156 400c7 58 60 88 154 88s147-30 154-88Z" fill="url(#loginBowlGrad)" />
      <path d="M176 428h268" stroke="#fff7f2" strokeOpacity=".28" strokeWidth="9" strokeLinecap="round" />
      <ellipse cx="310" cy="402" rx="156" ry="35" fill="#fff7f2" />
      <ellipse cx="310" cy="404" rx="137" ry="26" fill="url(#loginBrothGrad)" />
      <circle cx="258" cy="400" r="10" fill="#fde68a" />
      <circle cx="300" cy="412" r="9" fill="#fca5a5" />
      <circle cx="342" cy="398" r="11" fill="#fde68a" />
      <circle cx="372" cy="410" r="8" fill="#fca5a5" />
      <path d="M232 408c12-8 24-8 36 0s24 8 36 0 24-8 36 0 24 8 36 0" stroke="#fbbf24" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M246 394l14 8M330 392l12 7M356 396l10 7" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" />
      <path className="login-steam-path" d="M254 372c-12-16 10-24 0-42" stroke="#fff" strokeOpacity=".6" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path className="login-steam-path login-steam-path--2" d="M310 366c-12-18 12-26 0-46" stroke="#fff" strokeOpacity=".6" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path className="login-steam-path login-steam-path--3" d="M366 372c-12-16 10-24 0-42" stroke="#fff" strokeOpacity=".6" strokeWidth="9" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export default function Login({ sesiAktif }) {
  const { data, setData, post, processing, errors } = useForm({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showResetHint, setShowResetHint] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    post('/login');
  };

  const fillDemo = (akun) => {
    setData({ username: akun.username, password: akun.password });
    setShowPassword(false);
  };

  return (
    <>
      <Head title="Masuk Staf" />
      <div className="staff-login-page">
        <div className="login-deco" aria-hidden="true">
          <span className="login-blob login-blob--a" />
          <span className="login-blob login-blob--b" />
          <span className="login-blob login-blob--c" />
          <Chili className="login-chili login-chili--a" />
          <Chili className="login-chili login-chili--b" />
          <Chili className="login-chili login-chili--c" />
          <span className="login-steam-cloud login-steam-cloud--a" />
          <span className="login-steam-cloud login-steam-cloud--b" />
        </div>

        <header className="staff-login-header">
          <div className="staff-login-brand">
            <span className="staff-login-brand-mark"><i className="bi bi-fire"></i></span>
            <span>Seblak Prasmanan</span>
          </div>
        </header>

        <main className="staff-login-main">
          <div className="staff-login-grid">
            <div className="staff-login-art">
              <StaffCrew />
            </div>

            <div className="staff-login-panel">
              <div className="login-card">
                <h1 className="login-title">Masuk Staf</h1>
                <p className="login-subtitle">Kasir, dapur, admin, dan pemilik dalam satu pintu.</p>

                {sesiAktif && (
                  <div className="login-active-session" role="status">
                    <i className="bi bi-person-check-fill login-active-icon" aria-hidden="true"></i>
                    <div className="login-active-copy">
                      <strong>
                        Sesi aktif: {sesiAktif.nama} <span>({sesiAktif.role})</span>
                      </strong>
                      <p>
                        Masuk dengan akun peran lain untuk membuka kasir dan dapur bersamaan di
                        perangkat ini. Sesi di perangkat atau browser lain tetap aktif.
                      </p>
                    </div>
                    <Link
                      className="login-active-link"
                      href={sesiAktif.role === 'dapur' ? '/dapur' : '/kasir'}
                    >
                      Dasbor <i className="bi bi-arrow-right" aria-hidden="true"></i>
                    </Link>
                  </div>
                )}

                {errors.username && (
                  <div className="alert alert-danger py-2 px-3 small" role="alert">{errors.username}</div>
                )}

                <form onSubmit={submit} noValidate>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold" htmlFor="login-username">Nama Pengguna</label>
                    <div className="login-field">
                      <i className="bi bi-person" aria-hidden="true"></i>
                      <input
                        id="login-username"
                        className="form-control"
                        type="text"
                        placeholder="Nama Pengguna"
                        autoComplete="username"
                        value={data.username}
                        onChange={(e) => setData('username', e.target.value)}
                        required
                        autoFocus
                      />
                    </div>
                  </div>

                  <div className="mb-2">
                    <label className="form-label small fw-semibold" htmlFor="login-password">Kata Sandi</label>
                    <div className="login-field">
                      <i className="bi bi-lock" aria-hidden="true"></i>
                      <input
                        id="login-password"
                        className="form-control login-password-input"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Kata Sandi"
                        autoComplete="current-password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="login-eye"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        aria-pressed={showPassword}
                      >
                        <i className={`bi ${showPassword ? 'bi-eye' : 'bi-eye-slash'}`}></i>
                      </button>
                    </div>
                  </div>

                  <div className="text-end mb-3">
                    <button
                      type="button"
                      className="login-forgot"
                      onClick={() => setShowResetHint((v) => !v)}
                    >
                      Lupa Kata Sandi?
                    </button>
                  </div>

                  {showResetHint && (
                    <div className="login-hint" role="status">
                      Hubungi admin atau pemilik untuk mengatur ulang kata sandi staf.
                    </div>
                  )}

                  <button type="submit" className="btn login-submit w-100" disabled={processing}>
                    {processing ? (
                      <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Memproses…</>
                    ) : (sesiAktif ? 'Masuk & Tambah Peran' : 'Masuk')}
                  </button>
                </form>

                <div className="login-demo">
                  <div className="d-flex justify-content-between align-items-baseline gap-2">
                    <span className="login-demo-title">Akun Demo</span>
                    <span className="login-demo-note">klik untuk isi otomatis</span>
                  </div>
                  <div className="login-demo-list">
                    {DEMO_ACCOUNTS.map((akun) => (
                      <button
                        key={akun.username}
                        type="button"
                        className="login-demo-row"
                        onClick={() => fillDemo(akun)}
                      >
                        <span className="login-demo-role">{akun.role}</span>
                        <span className="login-demo-cred">{akun.username} / {akun.password}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="staff-login-footer">
          Hak Cipta © 2026 Seblak Prasmanan
        </footer>
      </div>
    </>
  );
}
