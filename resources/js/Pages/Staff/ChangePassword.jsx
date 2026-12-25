import { Head, useForm, usePage } from '@inertiajs/react';
import StaffLayout from '../../Layouts/StaffLayout';

export default function ChangePassword() {
  const staf = usePage().props.auth?.staff;
  const { data, setData, post, processing, errors, reset } = useForm({
    current_password: '',
    password: '',
    password_confirmation: '',
  });

  const submit = (e) => {
    e.preventDefault();
    post('/password', {
      preserveScroll: true,
      onSuccess: () => reset('current_password', 'password', 'password_confirmation'),
    });
  };

  return (
    <StaffLayout title="Ubah Kata Sandi">
      <Head title="Ubah Kata Sandi" />
      <div className="sb-page-sub">
        <span className="sb-page-sub-item"><i className="bi bi-shield-lock" aria-hidden="true"></i>Ubah kata sandi akun {staf?.nama || 'staf'} ({staf?.role || '-'}) sendiri.</span>
      </div>
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-5">
          <div className="card card-soft"><div className="card-body p-4">
            <form onSubmit={submit}>
              <div className="mb-3">
                <label className="form-label small fw-semibold" htmlFor="current-password">Kata Sandi Saat Ini</label>
                <input
                  id="current-password"
                  type="password"
                  className={`form-control ${errors.current_password ? 'is-invalid' : ''}`}
                  autoComplete="current-password"
                  value={data.current_password}
                  onChange={e => setData('current_password', e.target.value)}
                  required
                />
                {errors.current_password && <div className="invalid-feedback">{errors.current_password}</div>}
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold" htmlFor="new-password">Kata Sandi Baru</label>
                <input
                  id="new-password"
                  type="password"
                  className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                  autoComplete="new-password"
                  value={data.password}
                  onChange={e => setData('password', e.target.value)}
                  required
                />
                <div className="form-text small">Minimal 8 karakter, memuat huruf dan angka, serta berbeda dari kata sandi saat ini.</div>
                {errors.password && <div className="invalid-feedback">{errors.password}</div>}
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold" htmlFor="confirm-password">Konfirmasi Kata Sandi Baru</label>
                <input
                  id="confirm-password"
                  type="password"
                  className="form-control"
                  autoComplete="new-password"
                  value={data.password_confirmation}
                  onChange={e => setData('password_confirmation', e.target.value)}
                  required
                />
              </div>
              <button className="btn btn-brand w-100" disabled={processing}>
                {processing ? 'Menyimpan...' : 'Simpan Kata Sandi'}
              </button>
            </form>
          </div></div>
        </div>
      </div>
    </StaffLayout>
  );
}
