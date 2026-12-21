import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Box,
  Building2,
  FileSpreadsheet,
  GitBranch,
  MapPin,
  Plus,
  ScanBarcode,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { HERO_PLANT_IMAGE } from '../data/seedData';
import type { ActiveView, Asset, NotificationLog, RiskAssessment, Vendor, WorkOrder } from '../types/eam';
import { calculateDowntimeReductionPct, formatCompactIDR } from '../utils/eamLogic';

interface DashboardViewProps {
  assets: Asset[];
  workOrders: WorkOrder[];
  vendors: Vendor[];
  risks: RiskAssessment[];
  notifications: NotificationLog[];
  onNavigate: (view: ActiveView) => void;
  onOpenScanner: () => void;
  onSelectAsset: (asset: Asset) => void;
}

const STATUS_COLORS: Record<string, string> = {
  Aktif: '#059669',
  Peringatan: '#D97706',
  Kritis: '#DC2626',
  Pemeliharaan: '#0284C7',
  'Tidak Aktif': '#64748B',
};

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function buildDowntimeSeriesFromWorkOrders(workOrders: WorkOrder[]) {
  if (workOrders.length === 0) return [];
  const buckets = new Map<string, { sortKey: number; month: string; reaktif: number; prediktif: number }>();

  for (const wo of workOrders) {
    const dt = new Date(wo.dueDate || wo.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = `${MONTH_LABELS[dt.getMonth()]} ${String(dt.getFullYear()).slice(-2)}`;
    const existing = buckets.get(key) ?? {
      sortKey: dt.getFullYear() * 12 + dt.getMonth(),
      month: label,
      reaktif: 0,
      prediktif: 0,
    };
    if (wo.type === 'CM') {
      existing.reaktif += wo.downtimeSavedHours;
    } else {
      existing.prediktif += wo.downtimeSavedHours;
    }
    buckets.set(key, existing);
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.sortKey - b.sortKey)
    .slice(-6)
    .map(({ month, reaktif, prediktif }) => ({ month, reaktif, prediktif }));
}

export function DashboardView({
  assets,
  workOrders,
  vendors,
  risks,
  notifications,
  onNavigate,
  onOpenScanner,
  onSelectAsset,
}: DashboardViewProps) {
  const siteCount = new Set(assets.map((a) => a.site)).size;
  const avgHealth = assets.length
    ? Math.round(assets.reduce((acc, a) => acc + a.healthScore, 0) / assets.length)
    : 0;
  const criticalCount = assets.filter((a) => a.status === 'Kritis' || a.status === 'Peringatan').length;
  const activeWoCount = workOrders.filter((w) => w.status !== 'Selesai').length;
  const totalDowntimeSaved = workOrders.reduce((acc, w) => acc + w.downtimeSavedHours, 0);
  const avgSla = vendors.length
    ? (vendors.reduce((acc, v) => acc + v.slaCompliance, 0) / vendors.length).toFixed(1).replace('.', ',')
    : '0,0';
  const totalAssetValue = assets.reduce((acc, a) => acc + a.purchaseValue, 0);
  const highRisks = risks.filter((r) => r.rpn >= 36 && r.status !== 'Terkendali').length;
  const unreadAlerts = notifications.filter((n) => !n.acknowledged).length;

  const downtimeSeries = buildDowntimeSeriesFromWorkOrders(workOrders);
  const totalCmSaved = workOrders.filter((w) => w.type === 'CM').reduce((acc, w) => acc + w.downtimeSavedHours, 0);
  const totalProactiveSaved = workOrders.filter((w) => w.type !== 'CM').reduce((acc, w) => acc + w.downtimeSavedHours, 0);
  const downtimeReductionPct = totalDowntimeSaved > 0
    ? calculateDowntimeReductionPct(totalCmSaved + totalProactiveSaved, totalCmSaved)
    : 0;
  const downtimeReductionLabel = downtimeReductionPct.toFixed(1).replace('.', ',');

  const statusDistribution = ['Aktif', 'Peringatan', 'Kritis', 'Pemeliharaan', 'Tidak Aktif']
    .map((status) => ({
      name: status,
      value: assets.filter((a) => a.status === status).length,
      color: STATUS_COLORS[status],
    }))
    .filter((item) => item.value > 0);

  const priorityAssets = [...assets]
    .sort((a, b) => a.healthScore - b.healthScore)
    .slice(0, 5);

  const quickLinks: Array<{
    view: ActiveView;
    label: string;
    desc: string;
    icon: typeof GitBranch;
  }> = [
    { view: 'proses', label: 'Alur Pengelolaan Aset', desc: '6 tahap ISO 55000', icon: GitBranch },
    { view: 'gps', label: 'Lokasi Aset (GPS)', desc: 'Peta & area kerja', icon: MapPin },
    { view: 'risiko', label: `Risiko Kerusakan (${highRisks} tinggi)`, desc: 'Matriks FMEA 5×5', icon: ShieldAlert },
    { view: 'excel', label: 'Impor Data Excel', desc: 'Upload & cek anomali', icon: FileSpreadsheet },
    { view: 'notifikasi', label: 'Aturan Email & SMS', desc: `${unreadAlerts} peringatan aktif`, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      {/* Row 1: Executive EAM Banner with Integrated Summary Rail */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0C1A2A] shadow-[0_8px_24px_-8px_rgba(12,26,42,0.28)]">
        <img
          src={HERO_PLANT_IMAGE}
          alt="Fasilitas produksi industri terpantau dengan NusaEAM"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#08121E]/95 via-[#0C1A2A]/88 to-[#0B2D32]/82" />

        <div className="relative grid grid-cols-1 gap-6 p-6 sm:p-7 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <p className="mb-1.5 text-xs font-medium tracking-wide text-teal-300">
              NusaEAM
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-3xl">
              Enterprise Asset Management (EAM)
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-200/90">
              Pengelolaan siklus hidup aset perusahaan secara terpusat—mulai dari pencatatan inventaris, jadwal pemeliharaan, pemantauan kondisi mesin, hingga pelaporan biaya dan risiko dalam satu sistem.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('aset')}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-teal-500"
              >
                <Plus className="h-4 w-4" />
                Daftarkan Aset
              </button>
              <button
                type="button"
                onClick={onOpenScanner}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium text-white whitespace-nowrap backdrop-blur-xs transition-colors hover:bg-white/20"
              >
                <ScanBarcode className="h-4 w-4" />
                Pindai Barcode / RFID
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 divide-y divide-white/10 rounded-xl border border-white/12 bg-[#08121E]/50 px-5 py-1 backdrop-blur-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-0 sm:py-4 lg:col-span-4 lg:grid-cols-1 lg:divide-x-0 lg:divide-y lg:px-5 lg:py-1">
            <div className="flex items-baseline justify-between gap-3 py-3 sm:block sm:px-4 sm:py-0 lg:flex lg:items-baseline lg:justify-between lg:px-0 lg:py-3.5">
              <p className="text-xs font-medium text-slate-300">Total Nilai Aset</p>
              <p className="font-mono text-lg font-semibold text-white tabular-nums whitespace-nowrap sm:mt-1 sm:text-xl lg:mt-0">
                {formatCompactIDR(totalAssetValue)}
              </p>
            </div>
            <div className="flex items-baseline justify-between gap-3 py-3 sm:block sm:px-4 sm:py-0 lg:flex lg:items-baseline lg:justify-between lg:px-0 lg:py-3.5">
              <p className="text-xs font-medium text-slate-300">Downtime Dihemat</p>
              <p className="font-mono text-lg font-semibold text-teal-300 tabular-nums whitespace-nowrap sm:mt-1 sm:text-xl lg:mt-0">
                {totalDowntimeSaved} jam
                <span className="ml-1.5 font-sans text-xs font-normal text-slate-300/90">
                  ({downtimeReductionLabel}%)
                </span>
              </p>
            </div>
            <div className="flex items-baseline justify-between gap-3 py-3 sm:block sm:px-4 sm:py-0 lg:flex lg:items-baseline lg:justify-between lg:px-0 lg:py-3.5">
              <p className="text-xs font-medium text-slate-300">Kondisi Rata-Rata</p>
              <p className="font-mono text-lg font-semibold tabular-nums whitespace-nowrap sm:mt-1 sm:text-xl lg:mt-0">
                <span
                  className={
                    assets.length === 0
                      ? 'text-slate-300'
                      : avgHealth >= 80
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                  }
                >
                  {assets.length > 0 ? `${avgHealth}%` : '—'}
                </span>
                <span className="ml-1.5 font-sans text-xs font-normal text-slate-300/90">
                  target 80%
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Row 2: Clean 4-Column Operational KPI Strip */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Total Aset</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 sm:h-9 sm:w-9">
              <Box className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums whitespace-nowrap sm:text-3xl">
            {assets.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {siteCount > 0 ? `Tersebar di ${siteCount} lokasi kerja` : 'Belum ada lokasi tercatat'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Perlu Dicek</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-700 sm:h-9 sm:w-9">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-rose-700 tabular-nums whitespace-nowrap sm:text-3xl">
            {criticalCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">{unreadAlerts} peringatan belum dibaca</p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Work Order Aktif</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 sm:h-9 sm:w-9">
              <Wrench className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums whitespace-nowrap sm:text-3xl">
            {activeWoCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">{highRisks} risiko prioritas tinggi</p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Ketepatan Vendor</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 sm:h-9 sm:w-9">
              <Building2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums whitespace-nowrap sm:text-3xl">
            {vendors.length > 0 ? `${avgSla}%` : '—'}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">{vendors.length} vendor kontrak aktif</p>
        </div>
      </section>

      {/* Row 3: Primary Analytics Split */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)] lg:col-span-2">
          <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Penghematan Jam Berhenti Mesin (Downtime)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Dihitung otomatis dari Work Order korektif (CM) dibanding pemeliharaan proaktif (PM, CBM, PdM)
              </p>
            </div>
            {downtimeSeries.length > 0 && (
              <span className="shrink-0 font-mono text-xs font-semibold text-teal-700 tabular-nums whitespace-nowrap">
                Total {totalDowntimeSaved} jam
              </span>
            )}
          </div>
          {downtimeSeries.length === 0 ? (
            <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
              <Activity className="mb-3 h-7 w-7 text-slate-400" />
              <p className="text-sm font-medium text-slate-800">Belum ada data Work Order</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Grafik perbandingan downtime akan terisi otomatis setelah Anda membuat Work Order pemeliharaan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('pemeliharaan')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0C1A2A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#13283F]"
              >
                <Wrench className="h-3.5 w-3.5" /> Buka Work Order
              </button>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={downtimeSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} unit="j" />
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 12, boxShadow: '0 4px 12px rgba(12,26,42,0.08)' }}
                    formatter={(value: unknown, name: unknown) => [
                      `${value} jam`,
                      name === 'reaktif' ? 'Korektif (CM)' : 'Proaktif (PM/CBM/PdM)',
                    ]}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 12, paddingTop: 10 }}
                    formatter={(value) => (
                      <span className="font-medium text-slate-600">
                        {value === 'reaktif' ? 'Korektif (CM)' : 'Proaktif (PM/CBM/PdM)'}
                      </span>
                    )}
                  />
                  <Bar dataKey="reaktif" fill="#94A3B8" radius={[5, 5, 0, 0]} maxBarSize={30} isAnimationActive={false} />
                  <Bar dataKey="prediktif" fill="#0D9488" radius={[5, 5, 0, 0]} maxBarSize={30} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <div className="mb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">Status Aset Saat Ini</h2>
            <p className="mt-0.5 text-xs text-slate-500">Jumlah unit berdasarkan kondisi</p>
          </div>
          {statusDistribution.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-[14px] border-slate-100">
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">0</span>
                <span className="text-[11px] font-medium text-slate-500">Total Unit</span>
              </div>
              <p className="mt-4 text-xs text-slate-500">Belum ada aset terdaftar di sistem.</p>
            </div>
          ) : (
            <>
              <div className="relative mx-auto h-52 w-full max-w-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistribution}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={60}
                      outerRadius={84}
                      paddingAngle={2.5}
                      isAnimationActive={false}
                    >
                      {statusDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 12 }}
                      formatter={(value: unknown) => [`${value} unit`, 'Jumlah']}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">{assets.length}</span>
                  <span className="text-[11px] font-medium text-slate-500">Total Unit</span>
                </div>
              </div>
              <div className="mt-auto divide-y divide-slate-100 pt-2">
                {statusDistribution.map((item) => (
                  <div key={item.name} className="flex items-center justify-between py-2 text-xs">
                    <span className="font-medium text-slate-700">{item.name}</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">{item.value} unit</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Row 4: Priority Action Queue & Quick Links */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Aset Perlu Dicek Duluan</h2>
              <p className="mt-0.5 text-xs text-slate-500">5 aset dengan nilai kondisi paling rendah saat ini</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('aset')}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-teal-700 whitespace-nowrap transition-colors hover:bg-teal-50 hover:text-teal-800"
            >
              Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {priorityAssets.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <Box className="mb-3 h-8 w-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-900">Register aset masih kosong</p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Tambahkan aset perusahaan secara manual atau unggah file Excel lokal untuk mulai memantau kondisi, lokasi GPS, dan pemeliharaan.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('aset')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1A2A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#13283F]"
                >
                  <Plus className="h-3.5 w-3.5" /> Daftarkan Aset
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('excel')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Impor Excel
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-5 py-3">Kode & Nama Aset</th>
                    <th className="px-4 py-3">Lokasi</th>
                    <th className="px-4 py-3 text-right">Suhu</th>
                    <th className="px-4 py-3 text-right">Getaran</th>
                    <th className="px-4 py-3">Kondisi</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {priorityAssets.map((asset) => {
                    const barColor =
                      asset.healthScore < 55
                        ? 'bg-rose-600'
                        : asset.healthScore < 78
                          ? 'bg-amber-500'
                          : 'bg-emerald-600';
                    const textColor =
                      asset.healthScore < 55
                        ? 'text-rose-700'
                        : asset.healthScore < 78
                          ? 'text-amber-700'
                          : 'text-emerald-700';
                    return (
                      <tr
                        key={asset.id}
                        onClick={() => onSelectAsset(asset)}
                        className="cursor-pointer transition-colors hover:bg-teal-50/35"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-900">{asset.name}</div>
                          <div className="mt-0.5 font-mono text-xs text-slate-500">{asset.assetCode}</div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">{asset.site}</td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                          {asset.temperatureC.toFixed(1)}°C
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                          {asset.vibrationMmS.toFixed(1)} mm/s
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${Math.max(4, Math.min(100, asset.healthScore))}%` }}
                              />
                            </div>
                            <span className={`font-mono text-xs font-semibold tabular-nums ${textColor}`}>
                              {asset.healthScore}%
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-semibold">
                          <span
                            className={
                              asset.status === 'Kritis'
                                ? 'text-rose-700'
                                : asset.status === 'Peringatan'
                                  ? 'text-amber-700'
                                  : asset.status === 'Pemeliharaan'
                                    ? 'text-sky-700'
                                    : 'text-emerald-700'
                            }
                          >
                            {asset.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Menu Cepat</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Langsung ke halaman yang sering dipakai.
            </p>
            <div className="mt-4 space-y-1">
              {quickLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => onNavigate(item.view)}
                    className="group flex w-full items-center gap-3 rounded-lg p-2.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-teal-50 group-hover:text-teal-700">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-900 group-hover:text-teal-800">
                        {item.label}
                      </div>
                      <div className="truncate text-xs text-slate-500">{item.desc}</div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700" />
                  </button>
                );
              })}
            </div>
          </div>
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
            Seluruh metrik dihitung langsung dari data operasional yang Anda masukkan ke sistem.
          </p>
        </div>
      </section>
    </div>
  );
}
