import { Head, router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import StaffLayout from '../../Layouts/StaffLayout';
import { levelLabel } from '../../labels';

const AUTO_REFRESH_MS = 30000;
const REFRESH_KEYS = ['filters', 'periode_label', 'ringkasan', 'items', 'kuah', 'level'];

const PERIODE = [
  { id: 'hari-ini', label: 'Hari Ini', icon: 'bi-calendar-check' },
  { id: 'bulan-ini', label: 'Bulan Ini', icon: 'bi-calendar3' },
  { id: 'semua', label: 'Semua', icon: 'bi-infinity' },
];

const KATEGORI = [
  {
    id: 'item',
    label: 'Item & Topping',
    icon: 'bi-basket',
    unit: 'porsi',
    judul: 'Item & Topping Terlaris',
    keterangan: 'Diurutkan dari jumlah porsi terjual.',
  },
  {
    id: 'kuah',
    label: 'Kuah',
    icon: 'bi-cup-hot',
    unit: 'pesanan',
    judul: 'Jenis Seblak / Kuah Terlaris',
    keterangan: 'Jumlah pesanan per jenis seblak (Nyemek, Kuah Biasa, Kuah Banyak).',
  },
  {
    id: 'level',
    label: 'Level Pedas',
    icon: 'bi-fire',
    unit: 'pesanan',
    judul: 'Level Pedas Terlaris',
    keterangan: 'Jumlah pesanan per level pedas.',
  },
];

const KATEGORI_IDS = new Set(KATEGORI.map((k) => k.id));
const normalKategori = (value) => (KATEGORI_IDS.has(value) ? value : 'item');

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const angka = (n) => Math.round(Number(n) || 0).toLocaleString('id-ID');
const persen = (n) => (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const fmtTime = (date) => date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const namaUntuk = (kategori, row) => {
  if (!row) return 'Belum ada';
  if (kategori === 'item') return row.nama_barang;
  if (kategori === 'level') return `Lvl ${row.level} - ${levelLabel(row.level)}`;
  return row.nama;
};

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

export default function MenuTerlaris({ staf, filters, periode_label, ringkasan, items, kuah, level }) {
  const [periode, setPeriode] = useState(filters?.periode || 'bulan-ini');
  const [kategori, setKategori] = useState(normalKategori(filters?.kategori));
  const [paused, setPaused] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(() => new Date());

  useEffect(() => {
    setPeriode(filters?.periode || 'bulan-ini');
  }, [filters?.periode]);

  useEffect(() => {
    setKategori(normalKategori(filters?.kategori));
  }, [filters?.kategori]);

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

  const gantiPeriode = (value) => {
    setPeriode(value);
    router.get('/menu-terlaris', { periode: value, kategori }, {
      preserveScroll: true,
      preserveState: true,
      replace: true,
      onStart: () => setRefreshing(true),
      onFinish: () => {
        setRefreshing(false);
        setLastSync(new Date());
      },
    });
  };

  const gantiKategori = (value) => {
    const next = normalKategori(value);
    setKategori(next);
    router.get('/menu-terlaris', { periode, kategori: next }, {
      preserveScroll: true,
      preserveState: true,
      replace: true,
      only: REFRESH_KEYS,
    });
  };

  const datasets = useMemo(() => ({
    item: items || [],
    kuah: kuah || [],
    level: level || [],
  }), [items, kuah, level]);

  const aktif = KATEGORI.find((k) => k.id === kategori) || KATEGORI[0];
  const baris = datasets[aktif.id] || [];
  const maxTotal = Math.max(1, ...baris.map((row) => Number(row.total) || 0));
  const totalOmzet = Number(ringkasan?.omzet) || 0;

  return (
    <StaffLayout title="Menu Terlaris">
      <Head title="Menu Terlaris" />

      <div className="terlaris-page">
        <div className="kasir-subline">
          <span>
            <i className="bi bi-trophy" aria-hidden="true"></i>
            Peringkat penjualan · {periode_label}
          </span>
          <span className="kasir-readonly"><i className="bi bi-shield-check" aria-hidden="true"></i>{staf?.role}</span>
        </div>

        <section className="card kasir-toolbar" aria-label="Filter periode dan pembaruan data">
          <div className="kasir-toolbar-top">
            <div className="kasir-sync">
              <span className="kasir-sync-status">
                <span className={`kasir-sync-dot${paused ? ' is-paused' : ' is-live'}`} aria-hidden="true"></span>
                {paused ? 'Pembaruan otomatis dijeda' : `Pembaruan otomatis ${AUTO_REFRESH_MS / 1000} dtk`}
                <span className="kasir-sync-sep">·</span>
                Diperbarui {fmtTime(lastSync)}
              </span>
              <button type="button" className="kasir-sync-btn" onClick={reload} disabled={refreshing}>
                <i className={`bi ${refreshing ? 'bi-arrow-repeat is-spinning' : 'bi-arrow-clockwise'}`} aria-hidden="true"></i>
                {refreshing ? 'Memuat…' : 'Muat Ulang'}
              </button>
              <button type="button" className={`kasir-sync-btn${paused ? ' is-paused' : ''}`} onClick={() => setPaused((v) => !v)}>
                <i className={`bi ${paused ? 'bi-play-fill' : 'bi-pause-fill'}`} aria-hidden="true"></i>
                {paused ? 'Lanjutkan' : 'Jeda'}
              </button>
            </div>
            <span className="omzet-note">
              <i className="bi bi-info-circle" aria-hidden="true"></i>
              Hanya transaksi <strong>lunas</strong>; pesanan batal atau belum dibayar tidak dihitung.
            </span>
          </div>

          <div className="kasir-filter-row">
            <div className="kasir-filter-scroll" role="group" aria-label="Filter periode">
              {PERIODE.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  className={`kasir-chip${periode === p.id ? ' is-active' : ''}`}
                  onClick={() => gantiPeriode(p.id)}
                  aria-pressed={periode === p.id}
                >
                  <i className={`bi ${p.icon}`} aria-hidden="true"></i>{p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="kasir-filter-row terlaris-tab-row">
            <span className="terlaris-tab-label">
              <i className="bi bi-tags" aria-hidden="true"></i>Kategori
            </span>
            <div className="kasir-filter-scroll" role="tablist" aria-label="Kategori menu terlaris">
              {KATEGORI.map((k) => (
                <button
                  type="button"
                  role="tab"
                  key={k.id}
                  aria-selected={kategori === k.id}
                  className={`kasir-chip is-tipe${kategori === k.id ? ' is-active' : ''}`}
                  onClick={() => gantiKategori(k.id)}
                >
                  <i className={`bi ${k.icon}`} aria-hidden="true"></i>{k.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="kasir-kpi-grid omzet-kpi-grid">
          <KpiCard
            icon="bi-basket"
            label="Porsi Terjual"
            value={angka(ringkasan?.porsi)}
            foot={`${angka(ringkasan?.varian)} varian item`}
          />
          <KpiCard
            icon="bi-wallet2"
            label="Omzet Sah"
            value={rp(ringkasan?.omzet)}
            foot={`${angka(ringkasan?.transaksi)} transaksi lunas · ${periode_label}`}
            variant="is-revenue"
          />
          <KpiCard
            icon="bi-receipt"
            label="Transaksi Lunas"
            value={angka(ringkasan?.transaksi)}
            foot={`rata-rata ${rp(ringkasan?.rata_rata)}`}
          />
          <KpiCard
            icon="bi-tags"
            label="Varian Terjual"
            value={angka(ringkasan?.varian)}
            foot="item & topping berbeda"
          />
        </div>

        <div className="terlaris-layout">
          <section className="card kasir-panel" aria-labelledby="terlaris-ranking-title">
            <div className="kasir-panel-head">
              <div>
                <h5 id="terlaris-ranking-title" className="mb-1">{aktif.judul}</h5>
                <div className="small text-secondary">{periode_label} · {aktif.keterangan}</div>
              </div>
              <span className="omzet-panel-total">{baris.length} varian</span>
            </div>

            {baris.length === 0 ? (
              <div className="kasir-empty">
                <i className="bi bi-trophy" aria-hidden="true"></i>
                <span>Belum ada transaksi lunas pada periode ini.</span>
              </div>
            ) : (
              <ol className="terlaris-list">
                {baris.map((row, index) => {
                  const total = Number(row.total) || 0;
                  const omzet = Number(row.omzet) || 0;
                  const kontribusi = totalOmzet > 0 ? (omzet / totalOmzet) * 100 : 0;
                  const kunci = aktif.id === 'item' ? row.nama_barang : `${aktif.id}-${row.nama ?? row.level}`;
                  const meta = aktif.id === 'item'
                    ? `${angka(total)} porsi · ${angka(row.transaksi)} pesanan`
                    : `${angka(total)} pesanan`;

                  return (
                    <li className="terlaris-row" key={kunci}>
                      <span className={`terlaris-rank${index < 3 ? ' is-top' : ''}`}>{index + 1}</span>
                      <div className="terlaris-info">
                        <div className="terlaris-name">{namaUntuk(aktif.id, row)}</div>
                        <div className="terlaris-meta">{meta}</div>
                        <span className="terlaris-track">
                          <span
                            className="terlaris-bar"
                            style={{ width: `${Math.max(4, Math.round((total / maxTotal) * 100))}%` }}
                          />
                        </span>
                      </div>
                      <div className="terlaris-value">
                        <strong>{rp(omzet)}</strong>
                        <small>{persen(kontribusi)}% omzet</small>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <aside className="terlaris-aside">
            <section className="card kasir-panel" aria-labelledby="terlaris-sorotan-title">
              <div className="kasir-panel-head">
                <div>
                  <h5 id="terlaris-sorotan-title" className="mb-1">Sorotan Kategori</h5>
                  <div className="small text-secondary">Pemenang tiap kategori pada periode ini.</div>
                </div>
              </div>
              <div className="terlaris-spot-list">
                {KATEGORI.filter((k) => k.id !== aktif.id).map((k) => {
                  const top = datasets[k.id]?.[0];
                  return (
                    <button type="button" className="terlaris-spot" key={k.id} onClick={() => gantiKategori(k.id)}>
                      <span className="terlaris-spot-icon"><i className={`bi ${k.icon}`} aria-hidden="true"></i></span>
                      <span className="terlaris-spot-body">
                        <small>{k.label}</small>
                        <strong>{namaUntuk(k.id, top)}</strong>
                      </span>
                      <span className="terlaris-spot-value">
                        {angka(top?.total)}
                        <small>{top ? k.unit : ''}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="card kasir-panel terlaris-info" aria-labelledby="terlaris-hitung-title">
              <div className="kasir-panel-head">
                <div>
                  <h5 id="terlaris-hitung-title" className="mb-1">Cara Hitung</h5>
                  <div className="small text-secondary">Agar angka mudah ditelusuri.</div>
                </div>
              </div>
              <ul>
                <li>Hanya pesanan dengan pembayaran <strong>lunas</strong> dan status selain <strong>batal</strong>.</li>
                <li>Item &amp; topping dihitung dari qty pada detail pesanan.</li>
                <li>Jenis seblak/kuah dan level pedas dihitung dari jumlah pesanan.</li>
                <li>Kontribusi = nominal kelompok dibagi total omzet periode.</li>
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </StaffLayout>
  );
}
