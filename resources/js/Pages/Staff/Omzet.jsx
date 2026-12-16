import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';
import { jenisSeblakLabel as jenisLabel, labelStatusPesanan, labelStatusPembayaran, labelTipePesanan, levelLabel, rasaLabel } from '../../labels';

const AUTO_REFRESH_MS = 30000;
const REFRESH_KEYS = [
  'filters',
  'hari_ini',
  'bulan_ini',
  'harian',
  'bulanan',
  'rekap_harian',
  'rekap_bulanan',
  'transaksi_harian',
  'transaksi_bulanan',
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

const fmtDateTime = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const racikanDari = (o) => {
  if (Array.isArray(o.racikan) && o.racikan.length) return o.racikan;
  return [{
    id: `lama-${o.id}`,
    nama_orang: o.nama_pelanggan,
    jenis_seblak: o.jenis_seblak,
    kuah: o.kuah,
    level: o.level,
    rasa: o.rasa,
    harga_subtotal: o.harga_subtotal,
    harga_kuah: o.harga_kuah,
    surcharge_level: o.surcharge_level,
    tot_harga: o.tot_harga,
    catatan: null,
    details: o.details || [],
  }];
};
const jumlahItem = (o) => racikanDari(o).reduce((s, r) => s + (r.details || []).reduce((n, d) => n + (Number(d.qty) || 0), 0), 0);
const ringkasItem = (o) => {
  const names = [];
  racikanDari(o).forEach((r) => (r.details || []).forEach((d) => { if (d.nama_barang && !names.includes(d.nama_barang)) names.push(d.nama_barang); }));
  const head = names.slice(0, 2).join(', ');
  const more = names.length - 2;
  return head ? `${head}${more > 0 ? ` +${more} lainnya` : ''}` : 'Tanpa topping';
};

function TransactionDetailModal({ order, onClose }) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  if (!order) return null;
  const o = order;
  const daftar = racikanDari(o);
  const jumlahOrang = Number(o.jumlah_orang) || daftar.length;
  return (
    <div className="kasir-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="kasir-modal kasir-modal-wide" role="dialog" aria-modal="true" aria-labelledby="omzet-detail-title">
        <div className="kasir-modal-head">
          <div>
            <span className="kasir-modal-eyebrow"><i className="bi bi-receipt" aria-hidden="true"></i> Detail Transaksi</span>
            <h3 id="omzet-detail-title" className="mb-0">{o.kode}</h3>
            <div className="kasir-modal-sub">
              <span><i className="bi bi-person" aria-hidden="true"></i>{o.nama_pelanggan}</span>
              <span><i className={`bi ${o.tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'}`} aria-hidden="true"></i>{labelTipePesanan(o)}</span>
              <span><i className="bi bi-people" aria-hidden="true"></i>{jumlahOrang} orang</span>
              <span><i className="bi bi-clock" aria-hidden="true"></i>{fmtDateTime(o.dibuat_pada)}</span>
            </div>
          </div>
          <button type="button" className="kasir-modal-close" aria-label="Tutup detail" onClick={onClose}><i className="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <div className="kasir-modal-body">
          <div className="d-flex gap-2 flex-wrap mb-3">
            <span className="badge text-bg-success">{labelStatusPembayaran(o.status_pembayaran)}</span>
            <span className="badge text-bg-primary">{labelStatusPesanan(o.status_pesanan)}</span>
            <span className="badge text-bg-light border text-dark">Total {rp(o.tot_harga)}</span>
          </div>
          {daftar.map((r, index) => (
            <div className="kasir-person" key={r.id ?? index}>
              <div className="kasir-person-head">
                <span className="kasir-person-name"><i className="bi bi-person-circle" aria-hidden="true"></i>{r.nama_orang || `Orang ${index + 1}`}</span>
                <span className="kasir-person-total">{rp(r.tot_harga)}</span>
              </div>
              <div className="kasir-recipe-grid">
                <div className={`kasir-recipe${r.jenis_seblak ? '' : ' is-unknown'}`}><span>Jenis Seblak</span><strong>{jenisLabel(r.jenis_seblak)}</strong></div>
                <div className="kasir-recipe"><span>Jenis Kuah</span><strong>{r.kuah?.nama || '-'}</strong></div>
                <div className={`kasir-recipe${r.rasa ? '' : ' is-unknown'}`}><span>Rasa</span><strong>{rasaLabel(r.rasa)}</strong></div>
                <div className="kasir-recipe is-level"><span>Level Pedas</span><strong><i className="bi bi-fire me-1" aria-hidden="true"></i>L{r.level} - {levelLabel(r.level)}</strong></div>
              </div>
              <div className="kasir-toppings">
                <div className="kasir-block-label"><i className="bi bi-basket" aria-hidden="true"></i>Topping ({(r.details || []).length})</div>
                <div className="kasir-topping-list">
                  {(r.details || []).length === 0 ? <span className="text-secondary small">Belum ada topping.</span> : (r.details || []).map((d) => (
                    <span className="kasir-topping" key={d.id}><span>{d.nama_barang}</span><b>x{d.qty}</b>{d.catatan && <em>{d.catatan}</em>}</span>
                  ))}
                </div>
              </div>
              <div className="kasir-receipt-person-sum mt-2">
                <span>Subtotal {rp(r.harga_subtotal)}</span>
                <span>Kuah {Number(r.harga_kuah) > 0 ? rp(r.harga_kuah) : 'Gratis'}</span>
                {Number(r.surcharge_level) > 0 && <span>Level {rp(r.surcharge_level)}</span>}
              </div>
              {r.catatan && <div className="kasir-order-note mt-2"><i className="bi bi-chat-left-text" aria-hidden="true"></i><span><strong>Catatan {r.nama_orang}:</strong> {r.catatan}</span></div>}
            </div>
          ))}
          {o.catatan && <div className="kasir-order-note"><i className="bi bi-chat-left-text" aria-hidden="true"></i><span><strong>Catatan pesanan:</strong> {o.catatan}</span></div>}
          <div className="kasir-breakdown mt-3">
            <span>Subtotal <strong>{rp(o.harga_subtotal)}</strong></span>
            <span>Kuah <strong>{Number(o.harga_kuah) > 0 ? rp(o.harga_kuah) : 'Gratis'}</strong></span>
            {Number(o.surcharge_level) > 0 && <span>Level <strong>{rp(o.surcharge_level)}</strong></span>}
            <span className="ms-auto">Total <strong className="text-brand">{rp(o.tot_harga)}</strong></span>
          </div>
        </div>
        <div className="kasir-modal-foot"><button type="button" className="btn btn-outline-secondary" onClick={onClose}>Tutup</button></div>
      </div>
    </div>
  );
}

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

export default function Omzet({ staf, filters, hari_ini, bulan_ini, harian, bulanan, rekap_harian, rekap_bulanan, transaksi_harian = [], transaksi_bulanan = [] }) {
  const [tanggal, setTanggal] = useState(filters?.tanggal || hariIniIso());
  const [bulan, setBulan] = useState(filters?.bulan || bulanIniYm());
  const [paused, setPaused] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(() => new Date());
  const [detail, setDetail] = useState(null);
  const [tabTx, setTabTx] = useState('harian');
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

          <section className="card kasir-panel kasir-cta" aria-labelledby="omzet-terlaris-title">
            <span className="kasir-cta-icon"><i className="bi bi-trophy" aria-hidden="true"></i></span>
            <h5 id="omzet-terlaris-title" className="mb-1">Menu Terlaris</h5>
            <p>Peringkat item, kuah, rasa, dan level pedas dari transaksi lunas dipindahkan ke halaman tersendiri.</p>
            <Link className="btn btn-brand btn-sm" href="/menu-terlaris">
              <i className="bi bi-bar-chart-line me-1" aria-hidden="true"></i>Buka Menu Terlaris
            </Link>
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
                          <button type="button" className="omzet-mini-btn" onClick={() => pilihBulan(row.bulan)} disabled={aktif}>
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

        <section className="card kasir-panel" aria-labelledby="omzet-riwayat-title">
          <div className="kasir-panel-head">
            <div>
              <h5 id="omzet-riwayat-title" className="mb-1">Riwayat Transaksi</h5>
              <div className="small text-secondary">Klik baris untuk melihat rincian item/racikan per orang.</div>
            </div>
            <div className="kasir-filter-scroll" role="group" aria-label="Pilih periode riwayat">
              <button type="button" className={`kasir-chip${tabTx === 'harian' ? ' is-active' : ''}`} onClick={() => setTabTx('harian')} aria-pressed={tabTx === 'harian'}>
                <i className="bi bi-calendar-day" aria-hidden="true"></i>Harian
                <span className="kasir-chip-count">{(transaksi_harian || []).length}</span>
              </button>
              <button type="button" className={`kasir-chip${tabTx === 'bulanan' ? ' is-active' : ''}`} onClick={() => setTabTx('bulanan')} aria-pressed={tabTx === 'bulanan'}>
                <i className="bi bi-calendar-range" aria-hidden="true"></i>Bulanan
                <span className="kasir-chip-count">{(transaksi_bulanan || []).length}</span>
              </button>
            </div>
          </div>

          {(() => {
            const list = tabTx === 'harian' ? (transaksi_harian || []) : (transaksi_bulanan || []);
            const labelPeriode = tabTx === 'harian' ? fmtTanggal(tanggal) : fmtBulan(bulan);
            return (
              <>
                <div className="small text-secondary mb-2">
                  {tabTx === 'harian' ? 'Tanggal' : 'Bulan'}: <strong>{labelPeriode}</strong> · {list.length} transaksi lunas
                </div>
                {list.length === 0 ? (
                  <div className="kasir-empty">
                    <i className="bi bi-inbox" aria-hidden="true"></i>
                    <span>Belum ada transaksi lunas pada periode ini.</span>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table kasir-table align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Kode</th>
                          <th className="d-none d-md-table-cell">Waktu</th>
                          <th>Pelanggan / Tipe</th>
                          <th className="d-none d-lg-table-cell">Item / Orang</th>
                          <th className="text-end">Total</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((o) => {
                          const daftar = racikanDari(o);
                          const jOrang = Number(o.jumlah_orang) || daftar.length;
                          return (
                            <tr key={o.id} className="kasir-row" onClick={() => setDetail(o)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetail(o); } }} tabIndex={0} role="button" aria-label={`Lihat detail ${o.kode}`}>
                              <td className="kasir-row-code">
                                <strong>{o.kode}</strong>
                                <div className="kasir-row-sub d-md-none">{fmtDateTime(o.dibuat_pada)}</div>
                              </td>
                              <td className="d-none d-md-table-cell">{fmtDateTime(o.dibuat_pada)}</td>
                              <td>
                                <span className="kasir-row-main">{o.nama_pelanggan}</span>
                                <div className="kasir-row-sub"><i className={`bi ${o.tipe === 'takeaway' ? 'bi-bag-check' : 'bi-shop'} me-1`} aria-hidden="true"></i>{labelTipePesanan(o)}</div>
                              </td>
                              <td className="d-none d-lg-table-cell">
                                <span className="kasir-row-main">{jumlahItem(o)} item · {jOrang} orang</span>
                                <div className="kasir-row-sub">{ringkasItem(o)}</div>
                              </td>
                              <td className="text-end"><strong className="text-brand">{rp(o.tot_harga)}</strong></td>
                              <td>
                                <div className="kasir-row-badges">
                                  <span className="badge text-bg-success">Lunas</span>
                                  <span className="badge text-bg-primary">{labelStatusPesanan(o.status_pesanan)}</span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            );
          })()}
        </section>

        {detail && <TransactionDetailModal order={detail} onClose={() => setDetail(null)} />}
      </div>
    </StaffLayout>
  );
}