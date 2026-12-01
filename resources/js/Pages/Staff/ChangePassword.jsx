import { Head, useForm } from '@inertiajs/react';
import StaffLayout from '../../Layouts/StaffLayout';

export default function ChangePassword() {
  const { data, setData, post, processing, errors, reset } = useForm({
    current_password: '',
    password: '',
    password_confirmation: '',
  });

  const submit = (e) => {
    e.preventDefault();
    post('/password', { onSuccess: () => reset('current_password', 'password', 'password_confirmation') });
  };

  return (
    <StaffLayout title="Ganti Kata Sandi">
      <Head title="Ganti Kata Sandi" />
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-5">
          <div className="card card-soft"><div className="card-body p-4">
            <form onSubmit={submit}>
              <div className="mb-3">
                <label className="form-label">Kata Sandi Saat Ini</label>
                <input type="password" className={`form-control ${errors.current_password ? 'is-invalid' : ''}`} value={data.current_password} onChange={e => setData('current_password', e.target.value)} />
                {errors.current_password && <div className="invalid-feedback">{errors.current_password}</div>}
              </div>
              <div className="mb-3">
                <label className="form-label">Kata Sandi Baru</label>
                <input type="password" className={`form-control ${errors.password ? 'is-invalid' : ''}`} value={data.password} onChange={e => setData('password', e.target.value)} />
                {errors.password && <div className="invalid-feedback">{errors.password}</div>}
              </div>
              <div className="mb-3">
                <label className="form-label">Konfirmasi Kata Sandi Baru</label>
                <input type="password" className="form-control" value={data.password_confirmation} onChange={e => setData('password_confirmation', e.target.value)} />
              </div>
              <button className="btn btn-brand w-100" disabled={processing}>{processing ? 'Menyimpan...' : 'Simpan Kata Sandi'}</button>
            </form>
          </div></div>
        </div>
      </div>
    </StaffLayout>
  );
}
