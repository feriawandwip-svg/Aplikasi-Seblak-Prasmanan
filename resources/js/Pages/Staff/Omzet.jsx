import { Head, Link, router } from '@inertiajs/react';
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
import { jenisSeblakLabel as jenisLabel, labelStatusPesanan, labelStatusPembayaran, labelTipePesanan, levelLabel, rasaLabel } from '../../labels';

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
 * (bukan dihancurkan/dibuat ulang) saat filter atau auto-refresh berjalan.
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
            ticks: { color: c.muted, font: { size: 10, weight: 600 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 24 },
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
const namaPenyetuju = (o) => o.approved_by_name || o.kasir?.nama_kasir || '-';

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
              <span><i className="bi bi-person-check" aria-hidden="true"></i>Penyetuju: {namaPenyetuju(o)}</span>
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

export default function Omzet({
  staf,
  filters,
  hari_ini,
  bulan_ini,
  harian,
  bulanan,
  rekap_harian,
  rekap_bulanan,
  transaksi_harian = [],
  transaksi_bulanan = [],
  riwayat,
  riwayat_paginasi,
  grafik_riwayat,
  terlaris,
}) {
  const [tanggal, setTanggal] = useState(filters?.tanggal || hariIniIso());
  const [bulan, setBulan] = useState(filters?.bulan || bulanIniYm());
  const [q, setQ] = useState(filters?.q || '');
  const [mode, setMode] = useState(filters?.mode || 'harian');
  const [paused, setPaused] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(() => new Date());
  const [detail, setDetail] = useState(null);
  const loadingTimer = useRef(null);
  const cariTimer = useRef(null);

  const today = hariIniIso();
  const thisMonth = bulanIniYm();

  useEffect(() => {
    setTanggal(filters?.tanggal || today);
    setBulan(filters?.bulan || thisMonth);
    setQ(filters?.q || '');
    setMode(filters?.mode || 'harian');
  }, [filters?.tanggal, filters?.bulan, filters?.q, filters?.mode]); // eslint-disable-line react-hooks/exhaustive-deps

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

  /**
   * Satu titik navigasi yang menyinkronkan query ?tanggal=&bulan=&q=&mode=&halaman=.
   * Kirim salah satu `tanggal` (harian) atau `bulan` (bulanan) agar server
   * tidak menerima periode yang bertentangan; server mengisi pasangannya.
   */
  const terapkan = (next = {}) => {
    const modeBaru = next.mode || mode;
    const qBaru = next.q !== undefined ? next.q : q;
    const target = {
      mode: modeBaru,
      q: qBaru,
      halaman: next.halaman ?? 1,
    };

    if (next.tanggal !== undefined) target.tanggal = next.tanggal;
    if (next.bulan !== undefined) target.bulan = next.bulan;
    if (target.tanggal === undefined && target.bulan === undefined) {
      if (modeBaru === 'bulanan') target.bulan = bulan;
      else target.tanggal = tanggal;
    }

    if (next.tanggal !== undefined) setTanggal(next.tanggal);
    if (next.bulan !== undefined) setBulan(next.bulan);
    if (next.q !== undefined) setQ(next.q);
    setMode(modeBaru);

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

  const pilihTanggal = (iso) => terapkan({ tanggal: iso, mode: 'harian' });
  const pilihBulan = (ym) => terapkan({ bulan: ym, mode: 'bulanan' });
  const gantiMode = (baru) => terapkan({ mode: baru });

  const resetSemua = () => {
    setTanggal(today);
    setBulan(thisMonth);
    setQ('');
    setMode('harian');
    terapkan({ tanggal: today, bulan: thisMonth, q: '', mode: 'harian' });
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

  const barisHarian = rekap_harian || [];
  const barisBulanan = rekap_bulanan || [];
  const totalHarian = barisHarian.reduce((sum, r) => sum + (Number(r.omzet) || 0), 0);
  const totalBulanan = barisBulanan.reduce((sum, r) => sum + (Number(r.omzet) || 0), 0);
  const transaksiHarian = barisHarian.reduce((sum, r) => sum + (Number(r.transaksi) || 0), 0);
  const transaksiBulanan = barisBulanan.reduce((sum, r) => sum + (Number(r.transaksi) || 0), 0);
  const bulanDariTanggal = tanggal.slice(0, 7);
  const tren = grafik_riwayat || { mode, kunci: '', label: '', total_omzet: 0, total_transaksi: 0, titik: [] };
  const titik = tren.titik || [];
  const daftarRiwayat = Array.isArray(riwayat)
    ? riwayat
    : (tren.mode === 'bulanan' ? transaksi_bulanan : transaksi_harian);
  const paginasi = riwayat_paginasi || {
    halaman: 1,
    per_halaman: daftarRiwayat.length || 10,
    total: daftarRiwayat.length,
    total_halaman: 1,
  };
  const aktifHarian = mode === 'harian';
  const labelPeriodeAktif = aktifHarian ? fmtTanggal(tanggal) : fmtBulan(bulan);

  // Dataset Chart.js dibuat dari CSS variables agar warna mengikuti tema.
  const chartHarian = useMemo(() => {
    const c = warnaTema();
    return {
      labels: barisHarian.map((r) => fmtTanggalPendek(r.tanggal).utama),
      keys: barisHarian.map((r) => r.tanggal),
      datasets: [
        {
          label: 'Omzet (Rp)',
          yAxisID: 'y',
          data: barisHarian.map((r) => Number(r.omzet) || 0),
          backgroundColor: barisHarian.map((r) => (r.tanggal === tanggal ? c.primaryDark : c.warning)),
          hoverBackgroundColor: c.accent,
          borderRadius: 5,
          maxBarThickness: 26,
        },
        {
          type: 'line',
          label: 'Transaksi',
          yAxisID: 'y1',
          data: barisHarian.map((r) => Number(r.transaksi) || 0),
          borderColor: c.accent,
          backgroundColor: c.accent,
          borderWidth: 2,
          tension: 0.3,
          pointRadius: 3,
          pointHoverRadius: 5,
          pointBackgroundColor: c.primaryDark,
        },
      ],
    };
  }, [barisHarian, tanggal]); // eslint-disable-line react-hooks/exhaustive-deps

  const chartBulanan = useMemo(() => {
    const c = warnaTema();
    return {
      labels: barisBulanan.map((r) => fmtBulanPendek(r.bulan)),
      keys: barisBulanan.map((r) => r.bulan),
      datasets: [
        {
          label: 'Omzet (Rp)',
          yAxisID: 'y',
          data: barisBulanan.map((r) => Number(r.omzet) || 0),
          backgroundColor: barisBulanan.map((r) => (r.bulan === bulan ? c.primaryDark : c.warning)),
          hoverBackgroundColor: c.accent,
          borderRadius: 5,
          maxBarThickness: 30,
        },
        {
          type: 'line',
          label: 'Transaksi',
          yAxisID: 'y1',
          data: barisBulanan.map((r) => Number(r.transaksi) || 0),
          borderColor: c.accent,
          backgroundColor: c.accent,
          borderWidth: 2,
          tension: 0.3,
          pointRadius: 3,
          pointHoverRadius: 5,
          pointBackgroundColor: c.primaryDark,
        },
      ],
    };
  }, [barisBulanan, bulan]); // eslint-disable-line react-hooks/exhaustive-deps

  const chartTren = useMemo(() => {
    const c = warnaTema();
    return {
      labels: titik.map((t) => t.label),
      keys: titik.map((t) => t.kunci),
      datasets: [
        {
          label: 'Pendapatan (Rp)',
          yAxisID: 'y',
          data: titik.map((t) => Number(t.omzet) || 0),
          backgroundColor: titik.map((t) => (Number(t.transaksi) > 0 ? c.primary : c.warnSoft)),
          hoverBackgroundColor: c.accent,
          borderRadius: 4,
          maxBarThickness: 24,
        },
        {
          type: 'line',
          label: 'Jumlah Pesanan',
          yAxisID: 'y1',
          data: titik.map((t) => Number(t.transaksi) || 0),
          borderColor: c.accent,
          backgroundColor: c.accent,
          borderWidth: 2,
          tension: 0.25,
          pointRadius: titik.length > 24 ? 0 : 3,
          pointHoverRadius: 5,
          pointBackgroundColor: c.primaryDark,
          fill: false,
        },
      ],
    };
  }, [titik]); // eslint-disable-line react-hooks/exhaustive-deps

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

  return (
    <StaffLayout title="Omzet">
      <Head title="Omzet" />

      <div className="omzet-page">
        <div className="kasir-subline">
          <span><i className="bi bi-graph-up-arrow" aria-hidden="true"></i>Rekap pendapatan pesanan lunas</span>
          <span className="kasir-readonly"><i className="bi bi-shield-check" aria-hidden="true"></i>{staf?.role}</span>
        </div>

        <section className="card kasir-toolbar omzet-toolbar" aria-label="Filter tanggal, bulan, dan pembaruan data">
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

          <div className="omzet-mode-row">
            <div className="omzet-mode-switch" role="group" aria-label="Mode rincian omzet">
              <button
                type="button"
                className={`omzet-mode-btn${aktifHarian ? ' is-active' : ''}`}
                onClick={() => gantiMode('harian')}
                aria-pressed={aktifHarian}
              >
                <i className="bi bi-calendar-day" aria-hidden="true"></i>Rincian Harian
              </button>
              <button
                type="button"
                className={`omzet-mode-btn${!aktifHarian ? ' is-active' : ''}`}
                onClick={() => gantiMode('bulanan')}
                aria-pressed={!aktifHarian}
              >
                <i className="bi bi-calendar-range" aria-hidden="true"></i>Rincian Bulanan
              </button>
            </div>
            <span className="omzet-mode-indicator">
              <i className="bi bi-crosshair" aria-hidden="true"></i>
              Mode aktif: <strong>{aktifHarian ? 'Harian' : 'Bulanan'}</strong> · {labelPeriodeAktif}
            </span>
            <button type="button" className="omzet-reset-btn" onClick={resetSemua}>
              <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>Reset / Kembali ke Ringkasan
            </button>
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
                    placeholder="Kode / nama / meja / tipe / metode…"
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
                Ketik <strong>YYYY-MM-DD</strong> / <strong>YYYY-MM</strong> untuk loncat periode.
              </span>
            </form>

            <div className="omzet-quick" aria-label="Pilihan cepat">
              <button type="button" className={`kasir-chip${tanggal === today ? ' is-active' : ''}`} onClick={() => pilihTanggal(today)}>
                <i className="bi bi-calendar-check" aria-hidden="true"></i>Hari Ini
              </button>
              <button type="button" className={`kasir-chip${bulan === thisMonth ? ' is-active' : ''}`} onClick={() => pilihBulan(thisMonth)}>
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

        {/* Grafik riwayat pesanan + total pendapatan periode aktif */}
        <section className={`card kasir-panel omzet-chart-card${aktifHarian ? ' is-active' : ''}`} aria-labelledby="omzet-tren-title">
          <div className="kasir-panel-head">
            <div>
              <span className="omzet-panel-kicker"><i className="bi bi-bar-chart-line" aria-hidden="true"></i>Grafik Riwayat Pesanan</span>
              <h5 id="omzet-tren-title" className="mb-1">
                {aktifHarian ? 'Tren per Jam' : 'Tren per Hari'} · {tren.label || labelPeriodeAktif}
              </h5>
              <div className="small text-secondary">
                {aktifHarian ? 'Klik batang Rincian Harian untuk memilih tanggal' : 'Klik batang Rincian Bulanan untuk memilih bulan'}
                {' · '}{angka(tren.total_transaksi)} transaksi lunas
                {q && <span className="omzet-filter-pill">Filter: “{q}”</span>}
              </div>
            </div>
            <div className="omzet-panel-totals">
              <span className="omzet-panel-total">{rp(tren.total_omzet)}</span>
              <small className="text-secondary">Total pendapatan</small>
            </div>
          </div>
          <OmzetChart
            labels={chartTren.labels}
            keys={chartTren.keys}
            datasets={chartTren.datasets}
            ariaLabel={`Grafik pendapatan dan jumlah pesanan ${tren.label || labelPeriodeAktif}`}
            height={260}
          />
        </section>

        <div className="omzet-grid">
          <section className={`card kasir-panel omzet-chart-card${aktifHarian ? ' is-active' : ''}`} aria-labelledby="omzet-harian-title">
            <div className="kasir-panel-head">
              <div>
                <span className="omzet-panel-kicker"><i className="bi bi-calendar-day" aria-hidden="true"></i>Klik batang untuk drill-down tanggal</span>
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
              <>
                <OmzetChart
                  labels={chartHarian.labels}
                  keys={chartHarian.keys}
                  datasets={chartHarian.datasets}
                  onSelect={pilihTanggal}
                  ariaLabel="Grafik rincian omzet harian, klik batang untuk memilih tanggal"
                  height={220}
                />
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
              </>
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

        <section className={`card kasir-panel omzet-chart-card${!aktifHarian ? ' is-active' : ''}`} aria-labelledby="omzet-bulanan-title">
          <div className="kasir-panel-head">
            <div>
              <span className="omzet-panel-kicker"><i className="bi bi-calendar-range" aria-hidden="true"></i>Klik batang untuk drill-down bulan</span>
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
            <>
              <OmzetChart
                labels={chartBulanan.labels}
                keys={chartBulanan.keys}
                datasets={chartBulanan.datasets}
                onSelect={pilihBulan}
                ariaLabel="Grafik rincian omzet bulanan, klik batang untuk memilih bulan"
                height={220}
              />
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
            </>
          )}
        </section>

        <section className="card kasir-panel" aria-labelledby="omzet-riwayat-title">
          <div className="kasir-panel-head">
            <div>
              <h5 id="omzet-riwayat-title" className="mb-1">Tabel Riwayat Pesanan Lunas</h5>
              <div className="small text-secondary">
                {aktifHarian ? 'Tanggal' : 'Bulan'}: <strong>{labelPeriodeAktif}</strong>
                {q && <> · Pencarian: <strong>“{q}”</strong></>}
                {' · '}{angka(paginasi.total)} transaksi lunas
              </div>
            </div>
            <button type="button" className="omzet-reset-btn" onClick={resetSemua}>
              <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>Reset / Kembali ke Ringkasan
            </button>
          </div>

          {daftarRiwayat.length === 0 ? (
            <div className="kasir-empty">
              <i className="bi bi-inbox" aria-hidden="true"></i>
              <span>
                {q
                  ? `Tidak ada pesanan lunas yang cocok dengan “${q}” pada ${labelPeriodeAktif}.`
                  : `Belum ada transaksi lunas pada ${labelPeriodeAktif}.`}
              </span>
              {(q || tanggal !== today || bulan !== thisMonth) && (
                <button type="button" className="omzet-link" onClick={resetSemua}>Reset filter</button>
              )}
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
                      <th>Status</th>
                      <th className="text-end">Total</th>
                      <th className="text-end">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {daftarRiwayat.map((o) => {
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
                            <div className="kasir-row-sub">{o.dibuat_pada ? new Date(o.dibuat_pada).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'}</div>
                          </td>
                          <td className="kasir-row-code"><strong>{o.kode}</strong></td>
                          <td><span className="kasir-row-main">{o.nama_pelanggan}</span><div className="kasir-row-sub">{jOrang} orang</div></td>
                          <td>
                            <span className="kasir-row-main">{labelTipePesanan(o)}</span>
                            <div className="kasir-row-sub text-capitalize">{o.metode_bayar || 'tunai'}</div>
                          </td>
                          <td className="d-none d-xl-table-cell">
                            <span className="kasir-row-main">{jumlahItem(o)} item · {jOrang} orang</span>
                            <div className="kasir-row-sub">{ringkasItem(o)}</div>
                          </td>
                          <td className="d-none d-lg-table-cell">
                            <span className="kasir-row-main">{namaPenyetuju(o)}</span>
                            <div className="kasir-row-sub">snapshot penyetuju</div>
                          </td>
                          <td>
                            <div className="kasir-row-badges">
                              <span className="badge text-bg-success">{labelStatusPembayaran(o.status_pembayaran)}</span>
                              <span className="badge text-bg-primary">{labelStatusPesanan(o.status_pesanan)}</span>
                            </div>
                          </td>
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
        </section>

        {detail && <TransactionDetailModal order={detail} onClose={() => setDetail(null)} />}
      </div>
    </StaffLayout>
  );
}
