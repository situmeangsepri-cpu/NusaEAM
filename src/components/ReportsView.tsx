import { useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download, Printer } from 'lucide-react';
import type { Asset, RiskAssessment, SparePart, Vendor, WorkOrder } from '../types/eam';
import { calculateDowntimeReductionPct, formatCurrencyIDR } from '../utils/eamLogic';

interface ReportsViewProps {
  assets: Asset[];
  workOrders: WorkOrder[];
  spareParts: SparePart[];
  vendors: Vendor[];
  risks: RiskAssessment[];
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function buildCostSeriesFromWorkOrders(workOrders: WorkOrder[]) {
  if (workOrders.length === 0) return [];
  const buckets = new Map<
    string,
    { sortKey: number; month: string; pm: number; cbm: number; pdm: number; cm: number }
  >();

  for (const wo of workOrders) {
    const dt = new Date(wo.dueDate || wo.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = `${MONTH_LABELS[dt.getMonth()]} ${String(dt.getFullYear()).slice(-2)}`;
    const row = buckets.get(key) ?? {
      sortKey: dt.getFullYear() * 12 + dt.getMonth(),
      month: label,
      pm: 0,
      cbm: 0,
      pdm: 0,
      cm: 0,
    };
    const costJuta = Number(((wo.actualCost || wo.estimatedCost) / 1_000_000).toFixed(2));
    if (wo.type === 'PM') row.pm = Number((row.pm + costJuta).toFixed(2));
    if (wo.type === 'CBM') row.cbm = Number((row.cbm + costJuta).toFixed(2));
    if (wo.type === 'PdM') row.pdm = Number((row.pdm + costJuta).toFixed(2));
    if (wo.type === 'CM') row.cm = Number((row.cm + costJuta).toFixed(2));
    buckets.set(key, row);
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.sortKey - b.sortKey)
    .slice(-12)
    .map(({ month, pm, cbm, pdm, cm }) => ({ month, pm, cbm, pdm, cm }));
}

export function ReportsView({ assets, workOrders, spareParts, vendors, risks }: ReportsViewProps) {
  const [period, setPeriod] = useState<'Harian' | 'Mingguan' | 'Bulanan' | 'Kuartalan'>('Bulanan');

  const avgHealth = assets.length
    ? Math.round(assets.reduce((a, b) => a + b.healthScore, 0) / assets.length)
    : 0;
  const totalAssetVal = assets.reduce((a, b) => a + b.purchaseValue, 0);
  const costSeries = buildCostSeriesFromWorkOrders(workOrders);
  const totalCmSaved = workOrders.filter((w) => w.type === 'CM').reduce((a, b) => a + b.downtimeSavedHours, 0);
  const totalProactiveSaved = workOrders.filter((w) => w.type !== 'CM').reduce((a, b) => a + b.downtimeSavedHours, 0);
  const totalSaved = totalCmSaved + totalProactiveSaved;
  const reductionPct = totalSaved > 0 ? calculateDowntimeReductionPct(totalSaved, totalCmSaved) : 0;
  const currentPeriodLabel = new Date().toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });

  const exportWorkbook = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        assets.map((a) => ({
          'Kode Aset': a.assetCode,
          Nama: a.name,
          Kategori: a.category,
          Barcode: a.barcodeValue,
          RFID: a.rfidEpc,
          Lokasi: a.site,
          Status: a.status,
          'Skor Kesehatan (%)': a.healthScore,
          'Suhu (°C)': a.temperatureC,
          'Getaran (mm/s)': a.vibrationMmS,
          'Nilai (Rp)': a.purchaseValue,
        })),
      ),
      'Register Aset',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        workOrders.map((w) => ({
          'Kode WO': w.woCode,
          Aset: w.assetName,
          Jenis: w.type,
          Prioritas: w.priority,
          Status: w.status,
          'Hemat Downtime (Jam)': w.downtimeSavedHours,
          'Estimasi Biaya (Rp)': w.estimatedCost,
          'Biaya Aktual (Rp)': w.actualCost,
        })),
      ),
      'Work Order',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        spareParts.map((p) => ({
          'Kode Part': p.partCode,
          Nama: p.name,
          Kategori: p.category,
          Stok: p.stockQty,
          'Batas Min': p.minStock,
          Satuan: p.unit,
          'Harga Satuan (Rp)': p.unitCost,
          Lokasi: p.location,
        })),
      ),
      'Suku Cadang',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        risks.map((r) => ({
          Kode: r.riskCode,
          Aset: r.assetName,
          'Mode Kegagalan': r.failureMode,
          RPN: r.rpn,
          Status: r.status,
        })),
      ),
      'Risiko FMEA',
    );
    XLSX.writeFile(wb, `Laporan_NusaEAM_${period}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">Rekap Kondisi & Biaya Perawatan</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">Laporan Berkala</h1>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            {(['Harian', 'Mingguan', 'Bulanan', 'Kuartalan'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  period === p ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={exportWorkbook}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1A2A] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#13283F]"
          >
            <Download className="h-4 w-4" /> Ekspor Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 whitespace-nowrap hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Cetak PDF
          </button>
        </div>
      </div>

      {/* Executive Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <p className="text-xs text-slate-500">Periode Laporan</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {period} · {currentPeriodLabel}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {assets.length} aset · {vendors.length} vendor · {spareParts.length} suku cadang
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <p className="text-xs text-slate-500">Total Nilai Aset</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {formatCurrencyIDR(totalAssetVal)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <p className="text-xs text-slate-500">Kondisi Rata-Rata</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {assets.length > 0 ? `${avgHealth}%` : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <p className="text-xs text-slate-500">Efisiensi Proaktif</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {totalSaved > 0 ? `${reductionPct}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">{totalSaved} jam downtime dihemat</p>
        </div>
      </div>

      {/* Cost Trend */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <h2 className="text-base font-semibold text-slate-900">Tren Biaya Perawatan (Juta Rupiah)</h2>
        <p className="mb-4 text-xs text-slate-500">
          Perbandingan biaya perbaikan mendadak (CM), servis rutin (PM), berbasis kondisi (CBM), dan prediktif (PdM) berdasarkan Work Order tercatat
        </p>
        {costSeries.length === 0 ? (
          <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
            <BarChart3 className="mb-3 h-7 w-7 text-slate-400" />
            <p className="text-sm font-medium text-slate-800">Belum ada data biaya perawatan</p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Grafik tren biaya PM, CBM, PdM, dan CM akan terbentuk otomatis dari data Work Order yang Anda simpan.
            </p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={costSeries} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="cm" name="Korektif (CM)" stroke="#DC2626" strokeWidth={2.2} isAnimationActive={false} />
                <Line type="monotone" dataKey="pm" name="Preventif (PM)" stroke="#64748B" strokeWidth={2} isAnimationActive={false} />
                <Line type="monotone" dataKey="cbm" name="Berbasis Kondisi (CBM)" stroke="#D97706" strokeWidth={2.2} isAnimationActive={false} />
                <Line type="monotone" dataKey="pdm" name="Prediktif (PdM)" stroke="#0D9488" strokeWidth={2.5} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
