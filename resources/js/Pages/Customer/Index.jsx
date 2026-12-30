import { Head } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import CustomerProfileForm from '../../Components/CustomerProfileForm';

export default function Index({ mejaList, prefill, scan = { qr: false } }) {
  return (
    <AppLayout>
      <Head title="Mulai Pesan" />
      <div className="row justify-content-center">
        <div className="col-lg-6 col-md-8">
          <div className="text-center mb-4">
            <span className="badge hero-badge rounded-pill px-3 py-2 mb-2"><i className="bi bi-fire me-1"></i>Pesan cepat, sesuai selera</span>
            <h1 className="fw-bold mb-1">Selamat Datang <i className="bi bi-fire text-accent fs-4 align-middle"></i></h1>
            <p className="text-secondary mb-0">Pilih bahan seblak favorit Anda, lalu bayar di kasir atau melalui QRIS.</p>
          </div>
          <div className="card card-soft">
            <div className="card-body p-4 p-md-5">
              <CustomerProfileForm
                mejaList={mejaList}
                initial={prefill}
                scan={scan}
                submitLabel="Lanjut Pilih Menu"
              />
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
