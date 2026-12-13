import { Head, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';

const AUTO_REFRESH_MS = 30000;
const REFRESH_KEYS = [
  'filters',
  'hari_ini',
  'bulan_ini',
  'harian',
  'bulanan',
  'rekap_harian',
  'rekap_bulanan',
  'terlaris',
];

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const angka = (n) => Math.round(Number(n) || 0).toLocaleString('id-ID');

const fmtTime = (date) => date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const parseIso = (value) => {
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const fmtTanggal = (iso) => {
  const d = parseIso(iso);
  return d
    ? d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : iso;
};

const fmtTanggalPendek = (iso) => {
  const d = parseIso(iso);
  return d
    ? {
      utama: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
      kecil: d.toLocaleDateString('id-ID', { weekday: 'long' }),
    }
    : { utama: iso, kecil: '' };
};

const fmtBulan = (ym) => {
  const d = new Date(`${ym}-01T00:00:00`);
  return Number.isNaN(d.getTime())
    ? ym
    : d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
};

const fmtBulanPendek = (ym) => {
  const d = new Date(`${ym}-01T00:00:00`);
  return Number.isNaN(d.getTime())
    ? ym
    : d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
};

const hariIniIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const bulanIniYm = () => hariIniIso().slice(0, 7);

function KpiCard({ icon, label, value, foot, variant = '' }) {
  return (
    <div className={`kasir-kpi${variant ? ` ${variant}` : ''}`}>
      <span className="kasir-kpi-icon"><i className={`bi ${icon}`} aria-hidden="true"></i></span>
      <span className="kasir-kpi-label">{label}</span>
      <span className="kasir-kpi-value">{value}</span>
      <span className="kasir-kpi-foot">{foot}</span>
    </div>
  );
}

export default function Omzet({ staf, filters, hari_ini, bulan_ini, harian, bulanan, rekap_harian, rekap_bulanan, terlaris }) {
  const [tanggal, setTanggal] = useState(filters?.tanggal || hariIniIso());
  const [bulan, setBulan] = useState(filters?.bulan || bulanIniYm());
  const [paused, setPaused] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(() => new Date());
  const loadingTimer = useRef(null);

  const today = hariIniIso();
  const thisMonth = bulanIniYm();

  useEffect(() => {
    setTanggal(filters?.tanggal || today);
    setBulan(filters?.bulan || thisMonth);
  }, [filters?.tanggal, filters?.bulan]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = () => {
    router.reload({
      only: REFRESH_KEYS,
      preserveScroll: true,
      preserveState: true,
      onStart: () => setRefreshing(true),
      onFinish: () => {
        setRefreshing(false);
        setLastSync(new Date());
      },
    });
  };

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimeout(loadingTimer.current), []);

  const terapkan = (next) => {
    const target = {
      tanggal: next.tanggal ?? tanggal,
      bulan: next.bulan ?? bulan,
    };
    clearTimeout(loadingTimer.current);
    setRefreshing(true);
    loadingTimer.current = setTimeout(() => setRefreshing(false), 8000);
    router.get('/omzet', target, {
      preserveScroll: true,
      preserveState: true,
      replace: true,
      onFinish: () => {
        clearTimeout(loadingTimer.current);
        setRefreshing(false);
        setLastSync(new Date());
      },
    });
  };

  const resetHari = () => {
    setTanggal(today);
    terapkan({ tanggal: today, bulan: thisMonth });
  };

  const resetBulan = () => {
    setBulan(thisMonth);
    terapkan({ tanggal: today, bulan: thisMonth });
  };

  const pilihTanggal = (iso) => {
    setTanggal(iso);
    terapkan({ tanggal: iso });
  };

  const pilihBulan = (ym) => {
    setBulan(ym);
    terapkan({ bulan: ym });
  };

  const barisHarian = rekap_harian || [];
  const barisBulanan = rekap_bulanan || [];
  const totalHarian = barisHarian.reduce((sum, r) => sum + (Number(r.omzet) || 0), 0);
  const totalBulanan = barisBulanan.reduce((sum, r) => sum + (Number(r.omzet) || 0), 0);
  const transaksiHarian = barisHarian.reduce((sum, r) => sum + (Number(r.transaksi) || 0), 0);
  const transaksiBulanan = barisBulanan.reduce((sum, r) => sum + (Number(r.transaksi) || 0), 0);
  const bulanDariTanggal = tanggal.slice(0, 7);

  const menuTerlaris = terlaris || [];

  return (
    <StaffLayout title="Omzet">
      <Head title="Omzet" />

      <div className="omzet-page">
        <div className="kasir-subline">
          <span><i className="bi bi-graph-up-arrow" aria-hidden="true"></i>Rekap pendapatan pesanan lunas</span>
          <span className="kasir-readonly"><i className="bi bi-shield-check" aria-hidden="true"></i>{staf?.role}</span>
        </div>

        <section className="card kasir-toolbar omzet-toolbar" aria-label="Filter tanggal dan pembaruan data">
          <div className="kasir-toolbar-top">
            <div className="kasir-sync">
              <span className="kasir-sync-status">
                <span className={`kasir-sync-dot${paused ? ' is-paused' : ' is-live'}`} aria-hidden="true"></span>
                {paused ? 'Auto-refresh dijeda' : `Auto-refresh ${AUTO_REFRESH_MS / 1000} dtk`}
                <span className="kasir-sync-sep">·</span>
                Diperbarui {fmtTime(lastSync)}
              </span>
              <button type="button" className="kasir-sync-btn" onClick={reload} disabled={refreshing}>
                <i className={`bi ${refreshing ? 'bi-arrow-repeat is-spinning' : 'bi-arrow-clockwise'}`} aria-hidden="true"></i>
                {refreshing ? 'Memuat…' : 'Refresh'}
              </button>
              <button type="button" className={`kasir-sync-btn${paused ? ' is-paused' : ''}`} onClick={() => setPaused((v) => !v)}>
                <i className={`bi ${paused ? 'bi-play-fill' : 'bi-pause-fill'}`} aria-hidden="true"></i>
                {paused ? 'Lanjutkan' : 'Jeda'}
              </button>
            </div>
            <span className="omzet-note">
              <i className="bi bi-info-circle" aria-hidden="true"></i>
              Hanya pesanan <strong>lunas</strong>; pesanan batal atau belum dibayar tidak dihitung.
            </span>
          </div>

          <div className="omzet-filter-grid">
            <div className="omzet-field">
              <label htmlFor="omzet-tanggal">Tanggal rincian harian</label>
              <input
                id="omzet-tanggal"
                type="date"
                max={today}
                value={tanggal}
                onChange={(e) => {
                  const value = e.target.value || today;
                  setTanggal(value);
                  terapkan({ tanggal: value });
                }}
              />
              <span className="omzet-field-hint">
                {fmtTanggal(tanggal)}
                <button type="button" className="omzet-link" onClick={resetHari}>Hari ini</button>
              </span>
            </div>

            <div className="omzet-field">
              <label htmlFor="omzet-bulan">Bulan rincian bulanan</label>
              <input
                id="omzet-bulan"
                type="month"
                max={thisMonth}
                value={bulan}
                onChange={(e) => {
                  const value = e.target.value || thisMonth;
                  setBulan(value);
                  terapkan({ bulan: value });
                }}
              />
              <span className="omzet-field-hint">
                {fmtBulan(bulan)}
                <button type="button" className="omzet-link" onClick={resetBulan}>Bulan ini</button>
              </span>
            </div>

            <div className="omzet-quick" aria-label="Pilihan cepat">
              <button type="button" className={`kasir-chip${tanggal === today ? ' is-active' : ''}`} onClick={resetHari}>
                <i className="bi bi-calendar-check" aria-hidden="true"></i>Hari Ini
              </button>
              <button type="button" className={`kasir-chip${bulan === thisMonth && tanggal === today ? ' is-active' : ''}`} onClick={resetBulan}>
                <i className="bi bi-calendar3" aria-hidden="true"></i>Bulan Ini
              </button>
            </div>
          </div>
        </section>

        <div className="kasir-kpi-grid omzet-kpi-grid">
          <KpiCard
            icon="bi-wallet2"
            label="Omzet Hari Ini"
            value={rp(hari_ini?.omzet)}
            foot={`${angka(hari_ini?.transaksi)} transaksi · ${fmtTanggalPendek(hari_ini?.tanggal || today).utama}`}
            variant="is-revenue"
          />
          <KpiCard
            icon="bi-graph-up-arrow"
            label="Omzet Bulan Ini"
            value={rp(bulan_ini?.omzet)}
            foot={`${angka(bulan_ini?.transaksi)} transaksi · ${fmtBulan(bulan_ini?.bulan || thisMonth)}`}
            variant="is-revenue is-monthly"
          />
          <KpiCard
            icon="bi-calendar-day"
            label="Omzet Tanggal Dipilih"
            value={rp(harian?.omzet)}
            foot={`${angka(harian?.transaksi)} transaksi · rata-rata ${rp(harian?.rata_rata)}`}
          />
          <KpiCard
            icon="bi-calendar-range"
            label="Omzet Bulan Dipilih"
            value={rp(bulanan?.omzet)}
            foot={`${angka(bulanan?.transaksi)} transaksi · rata-rata ${rp(bulanan?.rata_rata)}`}
          />
        </div>

        <div className="omzet-grid">
          <section className="card kasir-panel" aria-labelledby="omzet-harian-title">
            <div className="kasir-panel-head">
              <div>
                <h5 id="omzet-harian-title" className="mb-1">Rincian Harian</h5>
                <div className="small text-secondary">{fmtBulan(bulanDariTanggal)} · {barisHarian.length} hari</div>
              </div>
              <span className="omzet-panel-total">{rp(totalHarian)}</span>
            </div>

            {barisHarian.length === 0 ? (
              <div className="kasir-empty">
                <i className="bi bi-calendar-x" aria-hidden="true"></i>
                <span>Belum ada hari pada bulan ini.</span>
              </div>
            ) : (
              <div className="omzet-table-wrap">
                <table className="omzet-table">
                  <thead>
                    <tr>
                      <th scope="col">Tanggal</th>
                      <th scope="col" className="num">Transaksi</th>
                      <th scope="col" className="num">Omzet</th>
                      <th scope="col" className="omzet-col-aksi"><span className="visually-hidden">Aksi</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {barisHarian.map((row) => {
                      const label = fmtTanggalPendek(row.tanggal);
                      const aktif = row.tanggal === filters?.tanggal;
                      const kosong = !Number(row.transaksi);
                      return (
                        <tr key={row.tanggal} className={`${aktif ? 'is-selected' : ''}${kosong ? ' is-zero' : ''}`.trim()}>
                          <td className="day">
                            {label.utama}
                            <small>{label.kecil}{row.tanggal === today ? ' · hari ini' : ''}</small>
                          </td>
                          <td className="num">{angka(row.transaksi)}</td>
                          <td className="num">{rp(row.omzet)}</td>
                          <td className="omzet-col-aksi">
                            <button
                              type="button"
                              className="omzet-mini-btn"
                              onClick={() => pilihTanggal(row.tanggal)}
                              disabled={aktif}
                            >
                              {aktif ? 'Dipilih' : 'Lihat'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Total bulan</td>
                      <td className="num">{angka(transaksiHarian)}</td>
                      <td className="num">{rp(totalHarian)}</td>
                      <td className="omzet-col-aksi"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          <section className="card kasir-panel" aria-labelledby="omzet-terlaris-title">
            <div className="kasir-panel-head">
              <div>
                <h5 id="omzet-terlaris-title" className="mb-1">Menu Terlaris</h5>
                <div className="small text-secondary">{fmtBulan(bulan)} · transaksi lunas</div>
              </div>
            </div>

            {menuTerlaris.length === 0 ? (
              <div className="kasir-empty">
                <i className="bi bi-basket" aria-hidden="true"></i>
                <span>Belum ada penjualan pada bulan ini.</span>
              </div>
            ) : (
              <div className="kasir-best-list">
                {menuTerlaris.map((item, index) => (
                  <div className="kasir-best-row" key={item.nama_barang}>
                    <span className={`kasir-best-rank${index === 0 ? ' is-top' : ''}`}>{index + 1}</span>
                    <span className="kasir-best-name">
                      {item.nama_barang}
                      <small>{angka(item.total)} porsi</small>
                    </span>
                    <strong>{rp(item.omzet)}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="card kasir-panel" aria-labelledby="omzet-bulanan-title">
          <div className="kasir-panel-head">
            <div>
              <h5 id="omzet-bulanan-title" className="mb-1">Rincian Bulanan</h5>
              <div className="small text-secondary">Tahun {bulan.slice(0, 4)} · {barisBulanan.length} bulan</div>
            </div>
            <span className="omzet-panel-total">{rp(totalBulanan)}</span>
          </div>

          {barisBulanan.length === 0 ? (
            <div className="kasir-empty">
              <i className="bi bi-calendar-x" aria-hidden="true"></i>
              <span>Belum ada bulan pada tahun ini.</span>
            </div>
          ) : (
            <div className="omzet-table-wrap">
              <table className="omzet-table">
                <thead>
                  <tr>
                    <th scope="col">Bulan</th>
                    <th scope="col" className="num">Transaksi</th>
                    <th scope="col" className="num">Omzet</th>
                    <th scope="col" className="omzet-col-aksi"><span className="visually-hidden">Aksi</span></th>
                  </tr>
                </thead>
                <tbody>
                  {barisBulanan.map((row) => {
                    const aktif = row.bulan === filters?.bulan;
                    const kosong = !Number(row.transaksi);
                    return (
                      <tr key={row.bulan} className={`${aktif ? 'is-selected' : ''}${kosong ? ' is-zero' : ''}`.trim()}>
                        <td className="day">
                          {fmtBulan(row.bulan)}
                          {row.bulan === thisMonth && <small>bulan berjalan</small>}
                        </td>
                        <td className="num">{angka(row.transaksi)}</td>
                        <td className="num">{rp(row.omzet)}</td>
                        <td className="omzet-col-aksi">
                          <button
                            type="button"
                            className="omzet-mini-btn"
                            onClick={() => pilihBulan(row.bulan)}
                            disabled={aktif}
                          >
                            {aktif ? 'Dipilih' : 'Pilih'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total tahun</td>
                    <td className="num">{angka(transaksiBulanan)}</td>
                    <td className="num">{rp(totalBulanan)}</td>
                    <td className="omzet-col-aksi"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </div>
    </StaffLayout>
  );
}
