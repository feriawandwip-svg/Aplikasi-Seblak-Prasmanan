import { Head, router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import StaffLayout from '../../Layouts/StaffLayout';
import {
  jenisSeblakLabel as jenisLabel,
  labelMetodeBayar,
  labelStatusPembayaran,
  labelStatusPesanan,
  labelTipePesanan,
  levelLabel,
} from '../../labels';

ChartJS.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
);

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
  'riwayat',
  'riwayat_paginasi',
  'grafik_riwayat',
  'terlaris',
  'kpi',
  'ringkasan_periode',
  'tren_harian',
  'tren_bulanan',
  'transaksi_terakhir',
  'label_periode',
];

const QUICK_PERIODE = [
  { id: 'hari_ini', label: 'Hari Ini', icon: 'bi-calendar-check' },
  { id: '7_hari', label: '7 Hari', icon: 'bi-calendar-week' },
  { id: '30_hari', label: '30 Hari', icon: 'bi-calendar-range' },
];

const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const angka = (n) => Math.round(Number(n) || 0).toLocaleString('id-ID');
const rpRingkas = (n) => {
  const v = Math.round(Number(n) || 0);
  if (v >= 1000000) return `Rp${(v / 1000000).toFixed(v % 1000000 === 0 ? 0 : 1)}jt`;
  if (v >= 1000) return `Rp${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}rb`;
  return `Rp${v}`;
};

const fmtTime = (date) => date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const parseIso = (value) => {
  if (!value) return null;
  const d = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const fmtTanggal = (iso) => {
  const d = parseIso(iso);
  return d
    ? d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : iso;
};

const fmtBulan = (ym) => {
  const d = new Date(`${ym}-01T00:00:00`);
  return Number.isNaN(d.getTime())
    ? ym
    : d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
};

const fmtDateTime = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '-'
    : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

// Warna kanvas Chart.js diambil langsung dari CSS variables tema, sehingga
// tetap mengikuti palet (#991B1B, #EA580C, #1E293B, #F8FAFC).
const warnaTema = () => {
  const s = getComputedStyle(document.documentElement);
  const get = (key, fallback) => s.getPropertyValue(key).trim() || fallback;
  return {
    primary: get('--sp-primary', '#C81E1E'),
    primaryDark: get('--sb-primary', '#991B1B'),
    accent: get('--sp-accent', '#EA580C'),
    warning: get('--sb-warning', '#B45309'),
    success: get('--sb-success', '#15803D'),
    text: get('--sp-text', '#1F2937'),
    muted: get('--sb-muted', '#64748B'),
    border: get('--sb-border', '#E2E8F0'),
    warnSoft: get('--sb-warning-soft', '#FEF3C7'),
    primarySoft: get('--sb-danger-soft', '#FEE2E2'),
  };
};

/**
 * Satu canvas Chart.js yang instance-nya dibuat sekali lalu diperbarui
 * saat filter atau pembaruan otomatis berjalan.
 */
function OmzetChart({ labels, keys = [], datasets, onSelect, ariaLabel, height = 240 }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const keysRef = useRef(keys);
  keysRef.current = keys;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const c = warnaTema();
    const chart = new ChartJS(canvas, {
      type: 'bar',
      data: { labels: [], datasets: [] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 220 },
        interaction: { mode: 'index', intersect: false },
        onClick: (_event, elements) => {
          if (!elements.length || !onSelectRef.current) return;
          const idx = elements[0].index;
          const key = keysRef.current[idx] ?? labels[idx];
          if (key !== undefined && key !== null) onSelectRef.current(String(key));
        },
        onHover: (event, elements) => {
          const target = event?.native?.target;
          if (target) target.style.cursor = elements.length && onSelectRef.current ? 'pointer' : 'default';
        },
        plugins: {
          legend: {
            display: true,
            position: 'bottom',
            labels: {
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'circle',
              color: c.text,
              font: { size: 11, weight: 600 },
              padding: 12,
            },
          },
          tooltip: {
            backgroundColor: c.primaryDark,
            titleColor: '#FFFFFF',
            bodyColor: '#FFFFFF',
            borderColor: c.accent,
            borderWidth: 1,
            padding: 10,
            displayColors: true,
            callbacks: {
              title: (items) => items.length ? `Periode: ${items[0].label}` : '',
              label: (ctx) => ctx.dataset.yAxisID === 'y1'
                ? ` ${ctx.dataset.label}: ${angka(ctx.parsed.y)} transaksi`
                : ` ${ctx.dataset.label}: ${rp(ctx.parsed.y)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: c.border },
            ticks: { color: c.muted, font: { size: 10, weight: 600 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 20 },
          },
          y: {
            position: 'left',
            beginAtZero: true,
            grid: { color: c.border },
            border: { display: false },
            ticks: { color: c.muted, font: { size: 10 }, callback: (v) => rpRingkas(v), maxTicksLimit: 6 },
          },
          y1: {
            position: 'right',
            beginAtZero: true,
            grid: { drawOnChartArea: false },
            border: { display: false },
            ticks: { color: c.muted, font: { size: 10 }, precision: 0, maxTicksLimit: 6 },
          },
        },
      },
    });

    chartRef.current = chart;
    return () => {
      chart.destroy();
      chartRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const c = warnaTema();
    chart.data.labels = [...labels];
    chart.data.datasets = datasets.map((d) => ({
      borderColor: c.accent,
      ...d,
    }));
    chart.options.scales.y1.display = datasets.some((d) => d.yAxisID === 'y1');
    chart.update('none');
  }, [labels, datasets]);

  return (
    <div className="omzet-chart-wrap" style={{ height }}>
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
    </div>
  );
}

const racikanDari = (o) => {
  if (Array.isArray(o.racikan) && o.racikan.length) return o.racikan;
  return [{
    id: `lama-${o.id}`,
    nama_orang: o.nama_pelanggan,
    jenis_seblak: o.jenis_seblak,
    kuah: o.kuah,
    level: o.level,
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
const namaKasir = (o) => o.approved_by_name || o.kasir?.nama_kasir || '-';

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
              <span><i className="bi bi-person-check" aria-hidden="true"></i>Penyetuju: {namaKasir(o)}</span>
            </div>
          </div>
          <button type="button" className="kasir-modal-close" aria-label="Tutup detail" onClick={onClose}><i className="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <div className="kasir-modal-body">
          <div className="d-flex gap-2 flex-wrap mb-3">
            <span className="badge text-bg-light border text-dark">{labelStatusPembayaran(o.status_pembayaran)}</span>
            <span className="badge text-bg-light border text-dark">{labelStatusPesanan(o.status_pesanan)}</span>
            <span className="badge text-bg-light border text-dark">Metode: {labelMetodeBayar(o.metode_bayar)}</span>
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
                <div className="kasir-recipe is-level"><span>Level Pedas</span><strong><i className="bi bi-fire me-1" aria-hidden="true"></i>Lvl {r.level} - {levelLabel(r.level)}</strong></div>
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

function StatusTransaksi({ order }) {
  const pay = order.status_pembayaran;
  const payClass = pay === 'lunas' ? 'text-bg-success' : pay === 'batal' ? 'text-bg-secondary' : 'text-bg-warning';
  const statusClass = order.status_pesanan === 'batal' ? 'text-bg-secondary' : 'text-bg-light border text-dark';
  return (
    <div className="kasir-row-badges">
      <span className={`badge ${payClass}`}>{labelStatusPembayaran(pay)}</span>
      <span className={`badge ${statusClass}`}>{labelStatusPesanan(order.status_pesanan)}</span>
    </div>
  );
}

export default function Omzet({
  staf,
  filters,
  hari_ini,
  harian,
  bulanan,
  riwayat = [],
  riwayat_paginasi,
  kpi: kpiProp = null,
  ringkasan_periode = null,
  tren_harian = [],
  tren_bulanan = [],
  transaksi_terakhir = [],
  label_periode = '',
}) {
  const [tanggal, setTanggal] = useState(filters?.tanggal || hariIniIso());
  const [bulan, setBulan] = useState(filters?.bulan || bulanIniYm());
  const [q, setQ] = useState(filters?.q || '');
  const [mode, setMode] = useState(filters?.mode || 'harian');
  const [periode, setPeriode] = useState(filters?.periode || 'hari_ini');
  const [paused, setPaused] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(() => new Date());
  const [detail, setDetail] = useState(null);
  const [lihatSemua, setLihatSemua] = useState(false);
  const loadingTimer = useRef(null);
  const cariTimer = useRef(null);

  const today = hariIniIso();
  const thisMonth = bulanIniYm();
  const kpi = kpiProp || ringkasan_periode || {
    omzet: harian?.omzet || 0,
    transaksi: harian?.transaksi || 0,
    porsi: 0,
    varian: 0,
    rata_rata: harian?.rata_rata || 0,
    pending: 0,
    pending_total: 0,
  };

  useEffect(() => {
    setTanggal(filters?.tanggal || today);
    setBulan(filters?.bulan || thisMonth);
    setQ(filters?.q || '');
    setMode(filters?.mode || 'harian');
    setPeriode(filters?.periode || 'hari_ini');
  }, [filters?.tanggal, filters?.bulan, filters?.q, filters?.mode, filters?.periode]); // eslint-disable-line react-hooks/exhaustive-deps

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

  useEffect(() => () => {
    clearTimeout(loadingTimer.current);
    clearTimeout(cariTimer.current);
  }, []);

  const terapkan = (next = {}) => {
    const nextQ = next.q !== undefined ? next.q : q;
    const nextTanggal = next.tanggal !== undefined ? next.tanggal : tanggal;
    const nextBulan = next.bulan !== undefined ? next.bulan : bulan;
    const nextMode = next.mode !== undefined
      ? next.mode
      : (next.bulan !== undefined ? 'bulanan' : (next.tanggal !== undefined ? 'harian' : mode));

    let nextPeriode = next.periode;
    if (!nextPeriode) {
      nextPeriode = (next.tanggal !== undefined || next.bulan !== undefined || next.mode !== undefined)
        ? 'kustom'
        : periode;
    }

    const target = {
      periode: nextPeriode,
      q: nextQ,
      halaman: next.halaman ?? 1,
    };
    if (nextPeriode === 'kustom') {
      target.mode = nextMode;
      if (next.tanggal !== undefined || next.bulan === undefined) target.tanggal = nextTanggal;
      if (next.bulan !== undefined || next.tanggal === undefined) target.bulan = nextBulan;
      if (next.tanggal === undefined && next.bulan === undefined) {
        if (nextMode === 'bulanan') {
          delete target.tanggal;
          target.bulan = nextBulan;
        } else {
          delete target.bulan;
          target.tanggal = nextTanggal;
        }
      }
    }

    if (next.tanggal !== undefined) setTanggal(next.tanggal);
    if (next.bulan !== undefined) setBulan(next.bulan);
    if (next.q !== undefined) setQ(next.q);
    if (next.mode !== undefined) setMode(next.mode);
    else if (nextPeriode === 'kustom' && (next.tanggal !== undefined || next.bulan !== undefined)) setMode(nextMode);
    setPeriode(nextPeriode);

    clearTimeout(cariTimer.current);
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

  const pilihPeriode = (id) => terapkan({ periode: id, q: '' });
  const pilihTanggal = (iso) => terapkan({ tanggal: iso, mode: 'harian', periode: 'kustom' });
  const pilihBulan = (ym) => terapkan({ bulan: ym, mode: 'bulanan', periode: 'kustom' });

  const resetSemua = () => {
    setTanggal(today);
    setBulan(thisMonth);
    setQ('');
    setMode('harian');
    setPeriode('hari_ini');
    terapkan({ periode: 'hari_ini', q: '' });
  };

  const cariDebounced = (nilai) => {
    setQ(nilai);
    clearTimeout(cariTimer.current);
    cariTimer.current = setTimeout(() => {
      terapkan({ q: nilai.trim() });
    }, 400);
  };

  const cariSekarang = (e) => {
    e.preventDefault();
    clearTimeout(cariTimer.current);
    terapkan({ q: q.trim() });
  };

  const paginasi = riwayat_paginasi || {
    halaman: 1,
    per_halaman: riwayat.length || 10,
    total: riwayat.length,
    total_halaman: 1,
  };
  const halamanSekarang = paginasi.halaman || 1;
  const totalHalaman = paginasi.total_halaman || 1;
  const dari = paginasi.total > 0 ? (halamanSekarang - 1) * (paginasi.per_halaman || 10) + 1 : 0;
  const sampai = Math.min(halamanSekarang * (paginasi.per_halaman || 10), paginasi.total);
  const halamanList = useMemo(() => {
    const start = Math.max(1, Math.min(halamanSekarang - 2, totalHalaman - 4));
    const end = Math.min(totalHalaman, start + 4);
    return Array.from({ length: Math.max(1, end - start + 1) }, (_, i) => start + i);
  }, [halamanSekarang, totalHalaman]);

  const pindahHalaman = (hal) => {
    if (hal < 1 || hal > totalHalaman || hal === halamanSekarang) return;
    terapkan({ halaman: hal });
  };

  const labelPeriode = label_periode || (
    periode === 'hari_ini' ? 'Hari Ini'
      : periode === '7_hari' ? '7 Hari Terakhir'
        : periode === '30_hari' ? '30 Hari Terakhir'
          : mode === 'bulanan' ? fmtBulan(bulan) : fmtTanggal(tanggal)
  );

  const chartHarian = useMemo(() => {
    const c = warnaTema();
    const baris = tren_harian || [];
    return {
      labels: baris.map((row) => row.label || String(row.tanggal || '').slice(8, 10)),
      keys: baris.map((row) => row.kunci || row.tanggal),
      datasets: [
        {
          type: 'bar',
          label: 'Pendapatan (Rp)',
          yAxisID: 'y',
          data: baris.map((row) => Number(row.omzet) || 0),
          backgroundColor: baris.map((row) => (row.tanggal === tanggal ? c.primaryDark : c.accent)),
          hoverBackgroundColor: c.primary,
          borderRadius: 5,
          maxBarThickness: 30,
        },
      ],
    };
  }, [tren_harian, tanggal]); // eslint-disable-line react-hooks/exhaustive-deps

  const chartBulanan = useMemo(() => {
    const c = warnaTema();
    const baris = tren_bulanan || [];
    return {
      labels: baris.map((row) => row.label || row.kunci || row.bulan),
      keys: baris.map((row) => row.kunci || row.bulan),
      datasets: [
        {
          type: 'line',
          label: 'Pendapatan Bulanan (Rp)',
          yAxisID: 'y',
          data: baris.map((row) => Number(row.omzet) || 0),
          borderColor: c.primary,
          backgroundColor: c.primarySoft,
          borderWidth: 2.5,
          pointBackgroundColor: c.primaryDark,
          pointBorderColor: '#FFFFFF',
          pointRadius: 3,
          pointHoverRadius: 5,
          tension: 0.32,
          fill: true,
        },
      ],
    };
  }, [tren_bulanan]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <StaffLayout title="Omzet">
      <Head title="Omzet" />

      <div className="omzet-page">
        <div className="kasir-subline">
          <span><i className="bi bi-graph-up-arrow" aria-hidden="true"></i>Rekap pendapatan pesanan lunas</span>
          <span className="kasir-readonly"><i className="bi bi-shield-check" aria-hidden="true"></i>{staf?.role}</span>
        </div>

        <section className="card kasir-toolbar omzet-toolbar" aria-label="Filter periode dan pembaruan data">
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
              Hanya pesanan <strong>lunas</strong> yang dihitung sebagai pendapatan; pesanan batal atau belum dibayar tidak dihitung.
            </span>
          </div>

          <div className="omzet-quick-row">
            <div className="kasir-filter-scroll" role="group" aria-label="Filter periode cepat">
              {QUICK_PERIODE.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`kasir-chip${periode === item.id ? ' is-active' : ''}`}
                  aria-pressed={periode === item.id}
                  onClick={() => pilihPeriode(item.id)}
                >
                  <i className={`bi ${item.icon}`} aria-hidden="true"></i>{item.label}
                </button>
              ))}
              <span className="omzet-mode-indicator">
                <i className="bi bi-crosshair" aria-hidden="true"></i>
                Periode aktif: <strong>{labelPeriode}</strong>
              </span>
              <button type="button" className="omzet-reset-btn ms-auto" onClick={resetSemua}>
                <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>Kembalikan ke Ringkasan
              </button>
            </div>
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
                  pilihTanggal(value);
                }}
              />
              <span className="omzet-field-hint">
                {fmtTanggal(tanggal)}
                <button type="button" className="omzet-link" onClick={() => pilihTanggal(today)}>Hari ini</button>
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
                  pilihBulan(value);
                }}
              />
              <span className="omzet-field-hint">
                {fmtBulan(bulan)}
                <button type="button" className="omzet-link" onClick={() => pilihBulan(thisMonth)}>Bulan ini</button>
              </span>
            </div>

            <form className="omzet-field omzet-search" onSubmit={cariSekarang} role="search">
              <label htmlFor="omzet-q">Pencarian cepat</label>
              <div className="omzet-search-row">
                <div className="omzet-search-input">
                  <i className="bi bi-search" aria-hidden="true"></i>
                  <input
                    id="omzet-q"
                    type="search"
                    value={q}
                    onChange={(e) => cariDebounced(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Escape') e.preventDefault(); }}
                    placeholder="Kode / nama / meja / tipe / metode pembayaran…"
                    autoComplete="off"
                  />
                  {q && (
                    <button type="button" className="omzet-search-clear" aria-label="Hapus pencarian" onClick={() => cariDebounced('')}>
                      <i className="bi bi-x-lg" aria-hidden="true"></i>
                    </button>
                  )}
                </div>
                <button type="submit" className="omzet-search-btn">Cari</button>
              </div>
              <span className="omzet-field-hint">
                Ketik <strong>YYYY-MM-DD</strong> atau <strong>YYYY-MM</strong> untuk loncat ke periode tersebut.
              </span>
            </form>

            <div className="omzet-mode-switch" role="group" aria-label="Mode rincian riwayat lengkap">
              <button
                type="button"
                className={`omzet-mode-btn${mode === 'harian' && periode === 'kustom' ? ' is-active' : ''}`}
                onClick={() => terapkan({ tanggal, mode: 'harian', periode: 'kustom' })}
                aria-pressed={mode === 'harian' && periode === 'kustom'}
              >
                <i className="bi bi-calendar-day" aria-hidden="true"></i>Rincian Harian
              </button>
              <button
                type="button"
                className={`omzet-mode-btn${mode === 'bulanan' && periode === 'kustom' ? ' is-active' : ''}`}
                onClick={() => terapkan({ bulan, mode: 'bulanan', periode: 'kustom' })}
                aria-pressed={mode === 'bulanan' && periode === 'kustom'}
              >
                <i className="bi bi-calendar-range" aria-hidden="true"></i>Rincian Bulanan
              </button>
            </div>
          </div>
        </section>

        <div className="kasir-kpi-grid omzet-kpi-grid">
          <KpiCard
            icon="bi-wallet2"
            label="Total Pendapatan"
            value={rp(kpi.omzet)}
            foot={`Pesanan lunas · ${labelPeriode}`}
            variant="is-revenue"
          />
          <KpiCard
            icon="bi-receipt"
            label="Total Transaksi"
            value={angka(kpi.transaksi)}
            foot={`Rata-rata ${rp(kpi.rata_rata)} per transaksi`}
          />
          <KpiCard
            icon="bi-basket"
            label="Porsi/Item Terjual"
            value={angka(kpi.porsi)}
            foot={`${angka(kpi.varian)} varian item & topping`}
          />
          <KpiCard
            icon="bi-hourglass-split"
            label="Menunggu Pembayaran / Belum Lunas"
            value={angka(kpi.pending)}
            foot={`Total ${rp(kpi.pending_total)} menunggu verifikasi kasir`}
          />
        </div>

        <div className="omzet-charts-grid">
          <section className="card kasir-panel omzet-chart-card" aria-labelledby="omzet-harian-title">
            <div className="kasir-panel-head">
              <div>
                <span className="omzet-panel-kicker"><i className="bi bi-bar-chart-line" aria-hidden="true"></i>Klik batang untuk memilih tanggal</span>
                <h5 id="omzet-harian-title" className="mb-1">Tren Pendapatan Harian</h5>
                <div className="small text-secondary">Grafik batang pendapatan lunas per hari</div>
              </div>
              <span className="omzet-panel-total">{rp((tren_harian || []).reduce((sum, row) => sum + (Number(row.omzet) || 0), 0))}</span>
            </div>
            {(tren_harian || []).length === 0 ? (
              <div className="kasir-empty">
                <i className="bi bi-calendar-x" aria-hidden="true"></i>
                <span>Belum ada data harian pada periode ini.</span>
              </div>
            ) : (
              <OmzetChart
                labels={chartHarian.labels}
                keys={chartHarian.keys}
                datasets={chartHarian.datasets}
                onSelect={pilihTanggal}
                ariaLabel="Grafik batang pendapatan harian, klik batang untuk memilih tanggal"
                height={250}
              />
            )}
          </section>

          <section className="card kasir-panel omzet-chart-card" aria-labelledby="omzet-bulanan-title">
            <div className="kasir-panel-head">
              <div>
                <span className="omzet-panel-kicker"><i className="bi bi-graph-up" aria-hidden="true"></i>Klik titik untuk memilih bulan</span>
                <h5 id="omzet-bulanan-title" className="mb-1">Tren Pendapatan Bulanan</h5>
                <div className="small text-secondary">Grafik garis dan area pendapatan lunas 12 bulan terakhir</div>
              </div>
              <span className="omzet-panel-total">{rp((tren_bulanan || []).reduce((sum, row) => sum + (Number(row.omzet) || 0), 0))}</span>
            </div>
            {(tren_bulanan || []).length === 0 ? (
              <div className="kasir-empty">
                <i className="bi bi-graph-down" aria-hidden="true"></i>
                <span>Belum ada data bulanan.</span>
              </div>
            ) : (
              <OmzetChart
                labels={chartBulanan.labels}
                keys={chartBulanan.keys}
                datasets={chartBulanan.datasets}
                onSelect={pilihBulan}
                ariaLabel="Grafik garis dan area pendapatan bulanan, klik titik untuk memilih bulan"
                height={250}
              />
            )}
          </section>
        </div>

        <section className="card kasir-panel" aria-labelledby="omzet-terakhir-title">
          <div className="kasir-panel-head">
            <div>
              <h5 id="omzet-terakhir-title" className="mb-1">Transaksi Terakhir</h5>
              <div className="small text-secondary">
                {labelPeriode} · {angka((transaksi_terakhir || []).length)} transaksi terbaru
                {q && <> · Pencarian: <strong>“{q}”</strong></>}
              </div>
            </div>
            <button type="button" className="btn btn-sm btn-outline-brand" onClick={() => setLihatSemua((v) => !v)}>
              <i className={`bi ${lihatSemua ? 'bi-chevron-up' : 'bi-list-ul'} me-1`} aria-hidden="true"></i>
              {lihatSemua ? 'Tutup Semua' : 'Lihat Semua'}
            </button>
          </div>

          {(transaksi_terakhir || []).length === 0 ? (
            <div className="kasir-empty">
              <i className="bi bi-inbox" aria-hidden="true"></i>
              <span>
                {q
                  ? `Tidak ada transaksi yang cocok dengan “${q}” pada ${labelPeriode}.`
                  : `Belum ada transaksi pada ${labelPeriode}.`}
              </span>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table kasir-table align-middle mb-0 omzet-recent-table">
                <thead>
                  <tr>
                    <th>No. Transaksi</th>
                    <th>Kasir</th>
                    <th>Waktu</th>
                    <th className="text-end">Total</th>
                    <th>Metode Pembayaran</th>
                    <th>Status</th>
                    <th className="text-end">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {(transaksi_terakhir || []).map((o) => (
                    <tr
                      key={o.id}
                      className="kasir-row"
                      onClick={() => setDetail(o)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetail(o); } }}
                      tabIndex={0}
                      role="button"
                      aria-label={`Lihat detail ${o.kode}`}
                    >
                      <td className="kasir-row-code"><strong>{o.kode}</strong></td>
                      <td>
                        <span className="kasir-row-main">{namaKasir(o)}</span>
                        <div className="kasir-row-sub">{o.nama_pelanggan}</div>
                      </td>
                      <td>
                        <span className="kasir-row-main">{fmtDateTime(o.dibuat_pada)}</span>
                        <div className="kasir-row-sub">{labelTipePesanan(o)}</div>
                      </td>
                      <td className="text-end"><strong className="text-brand">{rp(o.tot_harga)}</strong></td>
                      <td><span className="badge text-bg-light border text-dark">{labelMetodeBayar(o.metode_bayar)}</span></td>
                      <td><StatusTransaksi order={o} /></td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="omzet-mini-btn"
                          onClick={(e) => { e.stopPropagation(); setDetail(o); }}
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {lihatSemua && (
            <div className="omzet-all-history">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
                <div>
                  <h6 className="fw-bold mb-1">Riwayat Lengkap Pesanan Lunas</h6>
                  <div className="small text-secondary">
                    {mode === 'bulanan' ? 'Bulan' : 'Tanggal'}: <strong>{labelPeriode}</strong>
                    {' · '}{angka(paginasi.total)} transaksi lunas
                  </div>
                </div>
                <button type="button" className="omzet-reset-btn" onClick={resetSemua}>
                  <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>Atur Ulang Filter
                </button>
              </div>

              {riwayat.length === 0 ? (
                <div className="kasir-empty">
                  <i className="bi bi-inbox" aria-hidden="true"></i>
                  <span>Belum ada transaksi lunas pada periode ini.</span>
                </div>
              ) : (
                <>
                  <div className="table-responsive">
                    <table className="table kasir-table align-middle mb-0 omzet-riwayat-table">
                      <thead>
                        <tr>
                          <th>Waktu / Tanggal</th>
                          <th>Kode Pesanan</th>
                          <th>Nama</th>
                          <th>Tipe &amp; Meja</th>
                          <th className="d-none d-xl-table-cell">Item / Racikan</th>
                          <th className="d-none d-lg-table-cell">Kasir / Penyetuju</th>
                          <th>Metode</th>
                          <th>Status</th>
                          <th className="text-end">Total</th>
                          <th className="text-end">Detail</th>
                        </tr>
                      </thead>
                      <tbody>
                        {riwayat.map((o) => {
                          const daftar = racikanDari(o);
                          const jOrang = Number(o.jumlah_orang) || daftar.length;
                          return (
                            <tr
                              key={o.id}
                              className="kasir-row"
                              onClick={() => setDetail(o)}
                              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetail(o); } }}
                              tabIndex={0}
                              role="button"
                              aria-label={`Lihat detail ${o.kode}`}
                            >
                              <td>
                                <span className="kasir-row-main">{fmtDateTime(o.dibuat_pada)}</span>
                              </td>
                              <td className="kasir-row-code"><strong>{o.kode}</strong></td>
                              <td><span className="kasir-row-main">{o.nama_pelanggan}</span><div className="kasir-row-sub">{jOrang} orang</div></td>
                              <td>
                                <span className="kasir-row-main">{labelTipePesanan(o)}</span>
                              </td>
                              <td className="d-none d-xl-table-cell">
                                <span className="kasir-row-main">{jumlahItem(o)} item · {jOrang} orang</span>
                                <div className="kasir-row-sub">{ringkasItem(o)}</div>
                              </td>
                              <td className="d-none d-lg-table-cell">
                                <span className="kasir-row-main">{namaKasir(o)}</span>
                                <div className="kasir-row-sub">penyetuju saat transaksi</div>
                              </td>
                              <td><span className="badge text-bg-light border text-dark">{labelMetodeBayar(o.metode_bayar)}</span></td>
                              <td><StatusTransaksi order={o} /></td>
                              <td className="text-end"><strong className="text-brand">{rp(o.tot_harga)}</strong></td>
                              <td className="text-end">
                                <button
                                  type="button"
                                  className="omzet-mini-btn"
                                  onClick={(e) => { e.stopPropagation(); setDetail(o); }}
                                >
                                  Detail
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="omzet-pagination" aria-label="Navigasi halaman riwayat">
                    <span className="omzet-pagination-info">
                      Menampilkan {angka(dari)}–{angka(sampai)} dari {angka(paginasi.total)} transaksi lunas
                    </span>
                    <div className="omzet-pagination-btns">
                      <button type="button" className="omzet-mini-btn" disabled={halamanSekarang <= 1} onClick={() => pindahHalaman(halamanSekarang - 1)}>
                        <i className="bi bi-chevron-left" aria-hidden="true"></i> Sebelumnya
                      </button>
                      {halamanList.map((hal) => (
                        <button
                          key={hal}
                          type="button"
                          className={`omzet-mini-btn${hal === halamanSekarang ? ' is-active' : ''}`}
                          aria-current={hal === halamanSekarang ? 'page' : undefined}
                          onClick={() => pindahHalaman(hal)}
                        >
                          {hal}
                        </button>
                      ))}
                      <button type="button" className="omzet-mini-btn" disabled={halamanSekarang >= totalHalaman} onClick={() => pindahHalaman(halamanSekarang + 1)}>
                        Berikutnya <i className="bi bi-chevron-right" aria-hidden="true"></i>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {detail && <TransactionDetailModal order={detail} onClose={() => setDetail(null)} />}
      </div>
    </StaffLayout>
  );
}
