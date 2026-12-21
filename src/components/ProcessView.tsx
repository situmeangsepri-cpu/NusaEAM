import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  ChevronRight,
  FileCheck2,
  GitBranch,
  MapPin,
  ScanBarcode,
  ShoppingCart,
  Wrench,
} from 'lucide-react';
import type {
  ActiveView,
  Asset,
  LifecycleStage,
  NotificationLog,
  RiskAssessment,
  Vendor,
  WorkOrder,
} from '../types/eam';
import { formatCompactIDR } from '../utils/eamLogic';

interface ProcessViewProps {
  assets: Asset[];
  workOrders?: WorkOrder[];
  risks?: RiskAssessment[];
  vendors?: Vendor[];
  notifications?: NotificationLog[];
  onNavigate: (view: ActiveView) => void;
  onFilterAssetsByStage: (stage: LifecycleStage) => void;
}

interface StageSpec {
  key: LifecycleStage;
  number: string;
  shortTitle: string;
  title: string;
  tag: string;
  icon: typeof ShoppingCart;
  inputs: string[];
  activities: string[];
  outputs: string[];
  owner: string;
  kpi: string;
  targetView: ActiveView;
}

const STAGES: StageSpec[] = [
  {
    key: 'akuisisi',
    number: '01',
    shortTitle: 'Akuisisi',
    title: 'Perencanaan & Akuisisi',
    tag: 'PO · CapEx · SLA',
    icon: ShoppingCart,
    inputs: ['Rencana CapEx', 'Kebutuhan Operasi', 'Penawaran Vendor'],
    activities: ['Evaluasi Teknis', 'Seleksi Vendor & SLA', 'Terbit PO'],
    outputs: ['Kontrak Servis', 'No. Seri Pabrik', 'BAST Aset'],
    owner: 'Manajer Aset & Pengadaan',
    kpi: 'SLA Kontrak ≥ 95%',
    targetView: 'vendor',
  },
  {
    key: 'penandaan',
    number: '02',
    shortTitle: 'Registrasi',
    title: 'Registrasi & Penandaan',
    tag: 'Barcode · RFID',
    icon: ScanBarcode,
    inputs: ['BAST & Faktur', 'Data Spesifikasi'],
    activities: ['Input Master Data', 'Generate Code 128', 'Pasang Tag RFID'],
    outputs: ['Kode Aset Unik', 'Label Barcode & EPC', 'Verifikasi Scan'],
    owner: 'Admin EAM',
    kpi: 'Akurasi Data 100%',
    targetView: 'aset',
  },
  {
    key: 'operasi',
    number: '03',
    shortTitle: 'Operasi',
    title: 'Operasi & Pelacakan',
    tag: 'GPS · Geofence',
    icon: MapPin,
    inputs: ['Aset Terdaftar', 'Penugasan Lokasi'],
    activities: ['Alokasi Unit & PIC', 'Pantau Titik GPS', 'Cek Geofence'],
    outputs: ['Log Penempatan', 'Status Zona Aktif', 'Jam Operasi'],
    owner: 'Supervisor Operasi',
    kpi: '0 Pelanggaran Zona',
    targetView: 'gps',
  },
  {
    key: 'monitoring',
    number: '04',
    shortTitle: 'Monitoring',
    title: 'Pemantauan Kondisi',
    tag: 'IoT · Anomali',
    icon: Activity,
    inputs: ['Sensor Suhu/Getaran', 'Tekanan & Daya'],
    activities: ['Cek Ambang Batas', 'Skor Kesehatan', 'Deteksi Anomali'],
    outputs: ['Alert Email & SMS', 'Prediksi Sisa Pakai', 'Temuan Risiko'],
    owner: 'Tim Reliabilitas',
    kpi: 'Deteksi Dini ≥ 90%',
    targetView: 'iot-ai',
  },
  {
    key: 'pemeliharaan',
    number: '05',
    shortTitle: 'Pemeliharaan',
    title: 'Pemeliharaan & Risiko',
    tag: 'PM · CBM · PdM · Suku Cadang',
    icon: Wrench,
    inputs: ['Alert / Temuan FMEA', 'Jadwal Servis', 'Cek Stok Suku Cadang'],
    activities: ['Terbit WO (PM/CBM/PdM/CM)', 'Ambil Suku Cadang', 'Uji Fungsi'],
    outputs: ['WO Tertutup', 'Riwayat Biaya', 'Downtime Tercatat'],
    owner: 'Teknisi & Vendor',
    kpi: 'Downtime -50%',
    targetView: 'pemeliharaan',
  },
  {
    key: 'disposal',
    number: '06',
    shortTitle: 'Evaluasi',
    title: 'Evaluasi & Afkir',
    tag: 'KPI · Ganti/Afkir',
    icon: FileCheck2,
    inputs: ['Riwayat Biaya & WO', 'Skor Kondisi & RPN'],
    activities: ['Hitung Kelayakan', 'Audit Kepatuhan', 'Keputusan Ganti'],
    outputs: ['Laporan Berkala', 'Usul CapEx Baru', 'Berita Acara Afkir'],
    owner: 'Manajer & Auditor',
    kpi: 'ROI Aset Terukur',
    targetView: 'laporan',
  },
];

type RaciCode = 'R' | 'A' | 'C' | 'I';

const RACI_META: Record<RaciCode, { label: string; style: string }> = {
  R: { label: 'Pelaksana', style: 'bg-teal-600 text-white' },
  A: { label: 'Penanggung Jawab', style: 'bg-[#0C1A2A] text-white' },
  C: { label: 'Konsultasi', style: 'bg-amber-100 text-amber-900 border border-amber-300' },
  I: { label: 'Informasi', style: 'bg-slate-100 text-slate-600 border border-slate-200' },
};

const RACI_ROWS: Array<{ role: string; codes: RaciCode[] }> = [
  { role: 'Admin EAM', codes: ['C', 'R', 'C', 'I', 'I', 'C'] },
  { role: 'Manajer Aset', codes: ['A', 'A', 'A', 'A', 'A', 'A'] },
  { role: 'Teknisi Lapangan', codes: ['I', 'C', 'R', 'R', 'R', 'C'] },
  { role: 'Vendor Servis', codes: ['R', 'I', 'I', 'C', 'R', 'I'] },
  { role: 'Auditor', codes: ['I', 'C', 'I', 'I', 'I', 'R'] },
];

export function ProcessView({
  assets,
  workOrders = [],
  risks = [],
  vendors = [],
  notifications = [],
  onNavigate,
  onFilterAssetsByStage,
}: ProcessViewProps) {
  const [selectedStageKey, setSelectedStageKey] = useState<LifecycleStage>('monitoring');

  const stageStats = STAGES.map((stage) => {
    const items = assets.filter((a) => a.lifecycleStage === stage.key);
    const totalValue = items.reduce((sum, a) => sum + a.purchaseValue, 0);
    const avgHealth = items.length
      ? Math.round(items.reduce((sum, a) => sum + a.healthScore, 0) / items.length)
      : 0;
    return {
      ...stage,
      count: items.length,
      totalValue,
      avgHealth,
    };
  });

  const activeStage = stageStats.find((s) => s.key === selectedStageKey) ?? stageStats[0];

  const anomalyCount = assets.filter((a) => a.status === 'Kritis' || a.status === 'Peringatan').length;
  const openRisksCount = risks.filter((r) => r.rpn >= 60 && r.status !== 'Terkendali').length;
  const activeWoCount = workOrders.filter((w) => w.status !== 'Selesai').length;
  const unreadNotifCount = notifications.filter((n) => !n.acknowledged).length;

  const chartData = stageStats.map((s) => ({
    key: s.key,
    name: s.shortTitle,
    fullName: s.title,
    jumlah: s.count,
    kondisi: s.avgHealth,
    nilai: s.totalValue,
  }));

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-teal-700">ISO 55000 · Standar EAM</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Proses Bisnis Pengelolaan Aset
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Diagram alur siklus hidup, logika keputusan pemeliharaan, distribusi kondisi, dan matriks peran (RACI).
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('aset')}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#13283F] sm:self-auto"
        >
          Daftar Aset <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Section 1: Interactive 6-Stage End-to-End Pipeline + SIPOC */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="mb-4 flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-teal-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              1. Diagram Siklus Hidup Aset (End-to-End)
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            <span className="hidden sm:inline">Klik tahap untuk melihat Input → Aktivitas → Output</span>
            <span className="sm:hidden">Geser diagram ke samping · Klik tahap</span>
          </span>
        </div>

        {/* 6 Connected Stage Nodes */}
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-[920px] items-stretch gap-1.5">
            {stageStats.map((stage, idx) => {
              const Icon = stage.icon;
              const isSelected = stage.key === activeStage.key;
              return (
                <div key={stage.key} className="flex flex-1 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedStageKey(stage.key)}
                    aria-pressed={isSelected}
                    className={`flex h-full w-full flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                      isSelected
                        ? 'border-teal-600 bg-[#0C1A2A] text-white shadow-[0_6px_16px_-6px_rgba(12,26,42,0.35)]'
                        : 'border-slate-200 bg-slate-50/70 text-slate-900 hover:border-teal-400 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          isSelected ? 'text-teal-300' : 'text-teal-700'
                        }`}
                      >
                        {stage.number}
                      </span>
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isSelected ? 'text-teal-300' : 'text-slate-500'
                        }`}
                      />
                    </div>
                    <div className="my-2.5">
                      <div className="text-sm font-semibold leading-tight">{stage.shortTitle}</div>
                      <div
                        className={`mt-0.5 font-mono text-[10px] ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {stage.tag}
                      </div>
                    </div>
                    <div
                      className={`flex items-center justify-between border-t pt-2 font-mono text-[11px] tabular-nums ${
                        isSelected ? 'border-white/15 text-teal-200' : 'border-slate-200/80 text-slate-700'
                      }`}
                    >
                      <span>{stage.count} unit</span>
                      {stage.count > 0 && (
                        <span
                          className={
                            isSelected
                              ? stage.avgHealth < 55
                                ? 'text-rose-300'
                                : stage.avgHealth < 78
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                              : stage.avgHealth < 55
                                ? 'text-rose-700'
                                : stage.avgHealth < 78
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                          }
                        >
                          {stage.avgHealth}%
                        </span>
                      )}
                    </div>
                  </button>
                  {idx < stageStats.length - 1 && (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Closed-Loop Return Indicator SVG */}
          <div className="min-w-[920px] pt-1">
            <svg viewBox="0 0 1000 32" className="h-8 w-full" aria-label="Siklus umpan balik aset">
              <defs>
                <marker id="arrow-teal-ret" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0F766E" />
                </marker>
                <marker id="arrow-rose-ret" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
                </marker>
              </defs>
              {/* Loop: 05 Maintenance -> 03 Operation */}
              <path
                d="M 745 0 L 745 12 Q 745 16 741 16 L 415 16 Q 411 16 411 12 L 411 4"
                fill="none"
                stroke="#0F766E"
                strokeWidth="1.6"
                markerEnd="url(#arrow-teal-ret)"
              />
              <rect x="520" y="6" width="120" height="17" rx="4" fill="#F0FDFA" stroke="#99F6E4" />
              <text x="580" y="18" textAnchor="middle" fill="#0F766E" fontSize="10" fontWeight="600">
                Aset Siap Beroperasi
              </text>

              {/* Loop: 06 Disposal -> 01 Acquisition */}
              <path
                d="M 920 0 L 920 22 Q 920 28 914 28 L 86 28 Q 80 28 80 22 L 80 4"
                fill="none"
                stroke="#DC2626"
                strokeWidth="1.4"
                strokeDasharray="5 4"
                markerEnd="url(#arrow-rose-ret)"
              />
              <rect x="200" y="19" width="150" height="13" rx="3" fill="#FFFFFF" />
              <text x="275" y="29" textAnchor="middle" fill="#BE123C" fontSize="9.5" fontWeight="600">
                Siklus Penggantian / CapEx Baru
              </text>
            </svg>
          </div>
        </div>

        {/* Selected Stage Visual Flow Strip (Input -> Aktivitas -> Output) */}
        <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0C1A2A] font-mono text-xs font-bold text-teal-300">
                {activeStage.number}
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{activeStage.title}</h3>
                <p className="text-xs text-slate-500">
                  PIC: <span className="font-medium text-slate-700">{activeStage.owner}</span> · Target KPI:{' '}
                  <span className="font-mono font-semibold text-teal-700">{activeStage.kpi}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onFilterAssetsByStage(activeStage.key)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                Lihat {activeStage.count} Aset
              </button>
              <button
                type="button"
                onClick={() => onNavigate(activeStage.targetView)}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-600"
              >
                Buka Halaman <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="mb-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Input</p>
              <ul className="space-y-1.5 text-xs font-medium text-slate-800">
                {activeStage.inputs.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="hidden items-center justify-center md:flex">
              <ArrowRight className="h-4 w-4 text-teal-600" />
            </div>

            <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-3">
              <p className="mb-2 text-[11px] font-semibold tracking-wide text-teal-800 uppercase">Aktivitas Utama</p>
              <ul className="space-y-1.5 text-xs font-medium text-slate-900">
                {activeStage.activities.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="hidden items-center justify-center md:flex">
              <ArrowRight className="h-4 w-4 text-teal-600" />
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="mb-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Output / Bukti</p>
              <ul className="space-y-1.5 text-xs font-medium text-slate-800">
                {activeStage.outputs.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Maintenance & Risk Decision Flowchart (SVG) */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              2. Flowchart Keputusan Pemeliharaan & Eskalasi Risiko
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Alur kerja otomatis dari pembacaan sensor hingga penutupan Work Order atau usulan penggantian aset.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0C1A2A]" /> Mulai / Tutup
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rotate-45 rounded-[2px] border border-amber-500 bg-amber-50" /> Titik Keputusan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" /> Alur Normal / CBM / PdM
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" /> Kritis / Afkir
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-100 bg-[#F8FAFC] p-2">
          <svg
            viewBox="0 0 1120 390"
            className="h-auto w-full min-w-[880px]"
            role="img"
            aria-label="Diagram alur keputusan pemeliharaan prediktif, korektif, dan afkir aset"
          >
            <defs>
              <marker id="arr-slate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
              </marker>
              <marker id="arr-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0F766E" />
              </marker>
              <marker id="arr-emerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
              </marker>
              <marker id="arr-rose" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
              </marker>
            </defs>

            {/* Subtle grid dots */}
            <pattern id="dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1" fill="#E2E8F0" />
            </pattern>
            <rect width="1120" height="390" fill="url(#dot-grid)" />

            {/* CONNECTORS */}
            {/* Start -> D1 */}
            <line x1="168" y1="172" x2="206" y2="172" stroke="#475569" strokeWidth="2" markerEnd="url(#arr-slate)" />

            {/* D1 -> TIDAK (Normal PM) */}
            <path d="M 272 118 L 272 68 L 368 68" fill="none" stroke="#059669" strokeWidth="2" markerEnd="url(#arr-emerald)" />
            <rect x="290" y="55" width="44" height="19" rx="4" fill="#ECFDF5" stroke="#A7F3D0" />
            <text x="312" y="68" textAnchor="middle" fill="#047857" fontSize="10" fontWeight="700">TIDAK</text>

            {/* Normal PM -> Loop back to Start */}
            <path d="M 552 68 L 570 68 Q 578 68 578 60 L 578 28 Q 578 20 570 20 L 94 20 Q 86 20 86 28 L 86 132" fill="none" stroke="#059669" strokeWidth="1.6" strokeDasharray="5 4" markerEnd="url(#arr-emerald)" />
            <rect x="242" y="10" width="194" height="17" rx="4" fill="#FFFFFF" />
            <text x="339" y="22" textAnchor="middle" fill="#047857" fontSize="9.5" fontWeight="600">Lanjut Operasi &amp; Pemantauan Rutin</text>

            {/* D1 -> YA (Alert + FMEA) */}
            <line x1="336" y1="172" x2="368" y2="172" stroke="#DC2626" strokeWidth="2" markerEnd="url(#arr-rose)" />
            <rect x="339" y="140" width="28" height="18" rx="4" fill="#FEF2F2" stroke="#FECACA" />
            <text x="353" y="152" textAnchor="middle" fill="#B91C1C" fontSize="10" fontWeight="700">YA</text>

            {/* Alert + FMEA -> D2 */}
            <line x1="518" y1="172" x2="552" y2="172" stroke="#475569" strokeWidth="2" markerEnd="url(#arr-slate)" />

            {/* D2 -> YA (Emergency CM) */}
            <path d="M 618 118 L 618 76 L 674 76" fill="none" stroke="#DC2626" strokeWidth="2" markerEnd="url(#arr-rose)" />
            <rect x="624" y="64" width="32" height="18" rx="4" fill="#FEF2F2" stroke="#FECACA" />
            <text x="640" y="76" textAnchor="middle" fill="#B91C1C" fontSize="10" fontWeight="700">YA</text>

            {/* D2 -> TIDAK (Planned PdM) */}
            <path d="M 618 226 L 618 256 L 674 256" fill="none" stroke="#0F766E" strokeWidth="2" markerEnd="url(#arr-teal)" />
            <rect x="622" y="244" width="44" height="18" rx="4" fill="#F0FDFA" stroke="#99F6E4" />
            <text x="644" y="256" textAnchor="middle" fill="#0F766E" fontSize="10" fontWeight="700">TIDAK</text>

            {/* CM -> Execute WO */}
            <path d="M 818 76 L 896 76 L 896 136" fill="none" stroke="#475569" strokeWidth="2" markerEnd="url(#arr-slate)" />
            {/* PdM -> Execute WO */}
            <path d="M 818 256 L 896 256 L 896 208" fill="none" stroke="#475569" strokeWidth="2" markerEnd="url(#arr-slate)" />

            {/* Execute -> D3 */}
            <line x1="956" y1="172" x2="980" y2="172" stroke="#475569" strokeWidth="2" markerEnd="url(#arr-slate)" />

            {/* D3 -> YA (Kembali ke Operasi via Top Return Line) */}
            <path d="M 1038 122 L 1038 28 Q 1038 20 1030 20 L 580 20" fill="none" stroke="#0F766E" strokeWidth="1.8" />
            <circle cx="578" cy="20" r="3" fill="#0F766E" />
            <rect x="990" y="72" width="96" height="20" rx="4" fill="#F0FDFA" stroke="#99F6E4" />
            <text x="1038" y="86" textAnchor="middle" fill="#0F766E" fontSize="9.5" fontWeight="700">YA · Tutup WO</text>
            <rect x="735" y="10" width="166" height="17" rx="4" fill="#FFFFFF" />
            <text x="818" y="22" textAnchor="middle" fill="#0F766E" fontSize="9.5" fontWeight="600">Update Master Data &amp; Operasi</text>

            {/* D3 -> TIDAK (Afkir / CapEx) */}
            <path d="M 1038 222 L 1038 342 L 882 342" fill="none" stroke="#DC2626" strokeWidth="2" markerEnd="url(#arr-rose)" />
            <rect x="980" y="264" width="112" height="20" rx="4" fill="#FEF2F2" stroke="#FECACA" />
            <text x="1036" y="278" textAnchor="middle" fill="#B91C1C" fontSize="9.5" fontWeight="700">TIDAK · Biaya Tinggi</text>

            {/* Afkir -> Feedback dashed loop to Acquisition / Start */}
            <path d="M 684 342 L 94 342 Q 86 342 86 334 L 86 212" fill="none" stroke="#DC2626" strokeWidth="1.6" strokeDasharray="5 4" markerEnd="url(#arr-rose)" />
            <rect x="290" y="332" width="196" height="20" rx="4" fill="#FFFFFF" stroke="#FECACA" />
            <text x="388" y="346" textAnchor="middle" fill="#BE123C" fontSize="9.5" fontWeight="600">
              Usulan CapEx → Kembali ke Tahap 01
            </text>

            {/* NODES */}
            {/* Start Node */}
            <g className="cursor-pointer" onClick={() => onNavigate('iot-ai')}>
              <rect x="20" y="136" width="148" height="72" rx="14" fill="#0C1A2A" />
              <text x="94" y="164" textAnchor="middle" fill="#5EEAD4" fontSize="10" fontWeight="700">MULAI</text>
              <text x="94" y="182" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="600">Sensor IoT &amp;</text>
              <text x="94" y="197" textAnchor="middle" fill="#CBD5E1" fontSize="10.5">Inspeksi ({assets.length} unit)</text>
            </g>

            {/* Decision Diamond 1: Anomali? */}
            <g className="cursor-pointer" onClick={() => onNavigate('iot-ai')}>
              <polygon points="272,118 336,172 272,226 208,172" fill="#FFFBEB" stroke="#D97706" strokeWidth="2.2" />
              <text x="272" y="168" textAnchor="middle" fill="#78350F" fontSize="11" fontWeight="700">Anomali</text>
              <text x="272" y="183" textAnchor="middle" fill="#78350F" fontSize="11" fontWeight="700">Terdeteksi?</text>
            </g>

            {/* Normal PM Node */}
            <g className="cursor-pointer" onClick={() => onNavigate('pemeliharaan')}>
              <rect x="372" y="40" width="180" height="56" rx="10" fill="#ECFDF5" stroke="#059669" strokeWidth="1.8" />
              <text x="462" y="63" textAnchor="middle" fill="#065F46" fontSize="11.5" fontWeight="700">Servis Rutin (PM)</text>
              <text x="462" y="80" textAnchor="middle" fill="#047857" fontSize="10">Jadwal preventif standar</text>
            </g>

            {/* Alert & FMEA Node */}
            <g className="cursor-pointer" onClick={() => onNavigate('notifikasi')}>
              <rect x="372" y="138" width="146" height="68" rx="10" fill="#FFFFFF" stroke="#DC2626" strokeWidth="1.8" />
              <text x="445" y="162" textAnchor="middle" fill="#991B1B" fontSize="11" fontWeight="700">Notifikasi &amp; FMEA</text>
              <text x="445" y="178" textAnchor="middle" fill="#475569" fontSize="10">Email/SMS otomatis</text>
              <text x="445" y="193" textAnchor="middle" fill="#DC2626" fontSize="10" fontWeight="600">
                {anomalyCount} anomali · {unreadNotifCount} alert
              </text>
            </g>

            {/* Decision Diamond 2: RPN >= 60? */}
            <g className="cursor-pointer" onClick={() => onNavigate('risiko')}>
              <polygon points="618,118 682,172 618,226 554,172" fill="#FFFBEB" stroke="#D97706" strokeWidth="2.2" />
              <text x="618" y="167" textAnchor="middle" fill="#78350F" fontSize="11" fontWeight="700">RPN ≥ 60</text>
              <text x="618" y="182" textAnchor="middle" fill="#78350F" fontSize="10.5" fontWeight="600">/ Kritis?</text>
            </g>

            {/* Emergency CM Node */}
            <g className="cursor-pointer" onClick={() => onNavigate('pemeliharaan')}>
              <rect x="678" y="46" width="140" height="60" rx="10" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.8" />
              <text x="748" y="70" textAnchor="middle" fill="#991B1B" fontSize="11" fontWeight="700">WO Darurat (CM)</text>
              <text x="748" y="86" textAnchor="middle" fill="#B91C1C" fontSize="10">Eskalasi ({openRisksCount} kritis)</text>
            </g>

            {/* Predictive PdM Node */}
            <g className="cursor-pointer" onClick={() => onNavigate('pemeliharaan')}>
              <rect x="678" y="226" width="140" height="60" rx="10" fill="#F0FDFA" stroke="#0F766E" strokeWidth="1.8" />
              <text x="748" y="250" textAnchor="middle" fill="#115E59" fontSize="11" fontWeight="700">WO CBM / PdM</text>
              <text x="748" y="266" textAnchor="middle" fill="#0F766E" fontSize="10">Sensor &amp; cek suku cadang</text>
            </g>

            {/* Execute WO Node */}
            <g className="cursor-pointer" onClick={() => onNavigate('pemeliharaan')}>
              <rect x="836" y="140" width="120" height="64" rx="10" fill="#0C1A2A" />
              <text x="896" y="165" textAnchor="middle" fill="#5EEAD4" fontSize="10" fontWeight="700">EKSEKUSI</text>
              <text x="896" y="182" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="600">Tutup WO</text>
              <text x="896" y="196" textAnchor="middle" fill="#CBD5E1" fontSize="9.5">{activeWoCount} WO aktif</text>
            </g>

            {/* Decision Diamond 3: Layak Ekonomis? */}
            <g className="cursor-pointer" onClick={() => onNavigate('laporan')}>
              <polygon points="1038,122 1096,172 1038,222 980,172" fill="#FFFBEB" stroke="#D97706" strokeWidth="2.2" />
              <text x="1038" y="167" textAnchor="middle" fill="#78350F" fontSize="10.5" fontWeight="700">Layak</text>
              <text x="1038" y="182" textAnchor="middle" fill="#78350F" fontSize="10.5" fontWeight="700">Ekonomis?</text>
            </g>

            {/* Disposal Node */}
            <g className="cursor-pointer" onClick={() => onNavigate('laporan')}>
              <rect x="686" y="316" width="194" height="52" rx="10" fill="#FFF1F2" stroke="#E11D48" strokeWidth="1.8" />
              <text x="783" y="338" textAnchor="middle" fill="#9F1239" fontSize="11" fontWeight="700">Afkir / Ganti Aset</text>
              <text x="783" y="354" textAnchor="middle" fill="#BE123C" fontSize="9.5">Audit biaya &amp; usul CapEx</text>
            </g>
          </svg>
        </div>
        <p className="mt-2.5 text-[11px] text-slate-500">
          Klik kotak proses pada diagram untuk langsung menuju halaman terkait ({vendors.length} vendor aktif terhubung ke eskalasi SLA).
        </p>
      </section>

      {/* Section 3: Live Distribution & Health Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              3. Jumlah Aset per Tahap Proses
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Sebaran {assets.length} aset aktif beserta total nilai perolehan di setiap tahap siklus hidup.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" interval={0} tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 12 }}
                  formatter={(value: unknown, _name: unknown, entry: { payload?: { nilai?: number } }) => [
                    `${value} unit (${formatCompactIDR(entry.payload?.nilai ?? 0)})`,
                    'Jumlah Aset',
                  ]}
                />
                <Bar dataKey="jumlah" isAnimationActive={false} radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={entry.key === activeStage.key ? '#0C1A2A' : '#0D9488'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              4. Skor Kondisi Rata-Rata per Tahap (%)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Garis putus-putus menunjukkan standar batas aman operasi (target 80%).
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" interval={0} tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 12 }}
                  formatter={(value: unknown) => [`${value}%`, 'Kondisi Rata-Rata']}
                />
                <ReferenceLine y={80} stroke="#0F766E" strokeDasharray="4 4" strokeWidth={1.5} label={{ value: 'Target 80%', position: 'insideTopRight', fill: '#0F766E', fontSize: 11, fontWeight: 600 }} />
                <Bar dataKey="kondisi" isAnimationActive={false} radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={
                        entry.jumlah === 0
                          ? '#E2E8F0'
                          : entry.kondisi < 55
                            ? '#DC2626'
                            : entry.kondisi < 80
                              ? '#D97706'
                              : '#059669'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Section 4: Visual RACI Responsibility Matrix */}
      <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200/80 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              5. Matriks Peran & Tanggung Jawab (RACI)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pembagian wewenang di setiap tahap agar proses persetujuan dan eksekusi jelas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            {(['R', 'A', 'C', 'I'] as RaciCode[]).map((code) => (
              <span key={code} className="inline-flex items-center gap-1.5">
                <span className={`inline-flex h-5 w-5 items-center justify-center rounded font-mono text-[10px] font-bold ${RACI_META[code].style}`}>
                  {code}
                </span>
                {RACI_META[code].label}
              </span>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Peran / Tim</th>
                {STAGES.map((s) => (
                  <th key={s.key} className="px-3 py-3 text-center whitespace-nowrap">
                    <span className="font-mono text-[11px] text-teal-700">{s.number}</span> {s.shortTitle}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {RACI_ROWS.map((row) => (
                <tr key={row.role} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3 text-xs font-semibold text-slate-900 whitespace-nowrap">{row.role}</td>
                  {row.codes.map((code, idx) => (
                    <td key={`${row.role}-${STAGES[idx].key}`} className="px-3 py-3 text-center">
                      <span
                        title={`${row.role} — ${RACI_META[code].label}`}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-md font-mono text-xs font-bold ${RACI_META[code].style}`}
                      >
                        {code}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
