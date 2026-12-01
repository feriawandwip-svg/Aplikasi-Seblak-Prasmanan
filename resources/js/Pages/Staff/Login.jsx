import { Head, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

export default function Login() {
  const { data, setData, post, processing, errors } = useForm({ username: '', password: '' });
  const submit = (e) => { e.preventDefault(); post('/login'); };

  return (
    <AppLayout>
      <Head title="Masuk Staf" />
      <div className="row justify-content-center">
        <div className="col-md-5 col-lg-4">
          <div className="card card-soft">
            <div className="card-body p-4">
              <h3 className="fw-bold text-center mb-1">Masuk Staf</h3>
              <p className="text-secondary text-center mb-4">Kasir / Dapur / Admin / Pemilik</p>
              {errors.username && <div className="alert alert-danger">{errors.username}</div>}
              <form onSubmit={submit}>
                <div className="mb-3">
                  <label className="form-label">Nama Pengguna</label>
                  <input className="form-control" value={data.username} onChange={e => setData('username', e.target.value)} autoFocus />
                </div>
                <div className="mb-3">
                  <label className="form-label">Kata Sandi</label>
                  <input type="password" className="form-control" value={data.password} onChange={e => setData('password', e.target.value)} />
                </div>
                <button className="btn btn-brand w-100" disabled={processing}>{processing ? 'Masuk...' : 'Masuk'}</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
