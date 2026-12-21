import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BellRing, FileSpreadsheet, Loader2, Plus, ScanSearch, Wrench } from 'lucide-react';
import type { ActiveView, AIAnomalyReport, Asset } from '../types/eam';

interface IotAiViewProps {
  assets: Asset[];
  onNavigate: (view: ActiveView) => void;
  onEscalateToWorkOrder: (asset: Asset) => void;
  onTriggerAlert: (asset: Asset, title: string, message: string, severity: 'Kritis' | 'Peringatan') => void;
}

export function IotAiView({
  assets,
  onNavigate,
  onEscalateToWorkOrder,
  onTriggerAlert,
}: IotAiViewProps) {
  const [selectedAssetId, setSelectedAssetId] = useState(assets[0]?.id ?? '');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<AIAnomalyReport | null>(null);

  const selectedAsset = assets.find((a) => a.id === selectedAssetId) ?? assets[0];

  const handleAnalyzeWithAI = async () => {
    if (assets.length === 0) return;
    setAnalyzing(true);
    setAiError(null);
    try {
      const response = await fetch('/api/ai/analyze-anomalies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assets: assets.map((a) => ({
            assetCode: a.assetCode,
            name: a.name,
            category: a.category,
            site: a.site,
            status: a.status,
            healthScore: a.healthScore,
            temperatureC: a.temperatureC,
            vibrationMmS: a.vibrationMmS,
            pressureBar: a.pressureBar,
            powerKw: a.powerKw,
            rulDays: a.rulDays,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gagal menjalankan analisis anomali AI.');
      }
      setAiReport({
        analyzedAt: data.analyzedAt,
        model: data.model,
        ...data.result,
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi layanan AI.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">Data Sensor Mesin & Peringatan Dini</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Sensor IoT & Cek Anomali
          </h1>
        </div>
        <button
          type="button"
          onClick={handleAnalyzeWithAI}
          disabled={analyzing || assets.length === 0}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-teal-600 disabled:opacity-50 sm:self-auto"
        >
          {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
          {analyzing ? 'Memeriksa...' : 'Cek Anomali Otomatis'}
        </button>
      </div>

      {assets.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Activity className="h-6 w-6" />
          </span>
          <h2 className="text-base font-semibold text-slate-900">Belum ada aset bersensor terdaftar</h2>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            Daftarkan aset atau impor data sensor dari Excel untuk memantau tren suhu, getaran, tekanan, serta menjalankan pemeriksaan anomali otomatis.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('aset')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1A2A] px-4 py-2 text-xs font-medium text-white hover:bg-[#13283F]"
            >
              <Plus className="h-3.5 w-3.5" /> Daftarkan Aset
            </button>
            <button
              type="button"
              onClick={() => onNavigate('excel')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Impor Excel
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] lg:col-span-1">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Daftar Mesin Bersensor</h2>
              <p className="text-xs text-slate-500">Data pembacaan sensor terbaru</p>
            </div>
            <div className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
              {assets.map((asset) => {
                const active = selectedAsset?.id === asset.id;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setSelectedAssetId(asset.id)}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                      active ? 'bg-teal-50/70' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900">{asset.name}</div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                        {asset.temperatureC.toFixed(1)}°C · {asset.vibrationMmS.toFixed(1)} mm/s
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          asset.healthScore < 55
                            ? 'text-red-700'
                            : asset.healthScore < 78
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {asset.healthScore}%
                      </div>
                      <div className="text-[11px] text-slate-500">Sisa {asset.rulDays} hr</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedAsset && (
            <div className="space-y-4 lg:col-span-2">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
                  <p className="text-xs text-slate-500">Suhu Operasi</p>
                  <p className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${selectedAsset.temperatureC > 85 ? 'text-red-700' : selectedAsset.temperatureC > 72 ? 'text-amber-700' : 'text-slate-900'}`}>
                    {selectedAsset.temperatureC.toFixed(1)}°C
                  </p>
                  <p className="text-[11px] text-slate-500">Batas kritis 85°C</p>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
                  <p className="text-xs text-slate-500">Getaran RMS</p>
                  <p className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${selectedAsset.vibrationMmS > 7 ? 'text-red-700' : selectedAsset.vibrationMmS > 4.5 ? 'text-amber-700' : 'text-slate-900'}`}>
                    {selectedAsset.vibrationMmS.toFixed(2)}
                  </p>
                  <p className="text-[11px] text-slate-500">mm/s · batas 7.0</p>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
                  <p className="text-xs text-slate-500">Tekanan</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {selectedAsset.pressureBar.toFixed(1)}
                  </p>
                  <p className="text-[11px] text-slate-500">bar · batas 9.2</p>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
                  <p className="text-xs text-slate-500">Beban Daya</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {selectedAsset.powerKw.toFixed(1)}
                  </p>
                  <p className="text-[11px] text-slate-500">kW · RUL {selectedAsset.rulDays} hari</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">Tren Suhu (°C) — {selectedAsset.assetCode}</h3>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={selectedAsset.sensorHistory} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="time" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }} />
                        <Area type="monotone" dataKey="temperatureC" name="Suhu (°C)" stroke="#DC2626" fill="#FEE2E2" strokeWidth={2} isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">Tren Getaran (mm/s RMS) — {selectedAsset.assetCode}</h3>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={selectedAsset.sensorHistory} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="time" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }} />
                        <Line type="monotone" dataKey="vibrationMmS" name="Getaran (mm/s)" stroke="#0D9488" strokeWidth={2.5} dot={{ r: 3, fill: '#0D9488' }} activeDot={{ r: 5 }} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
                <span className="mr-auto text-xs text-slate-600">
                  Tindakan cepat untuk <strong className="text-slate-900">{selectedAsset.name}</strong>:
                </span>
                <button
                  type="button"
                  onClick={() => onEscalateToWorkOrder(selectedAsset)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1A2A] px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]"
                >
                  <Wrench className="h-3.5 w-3.5" /> Buat Work Order PdM
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onTriggerAlert(
                      selectedAsset,
                      `Peringatan Anomali Sensor pada ${selectedAsset.assetCode}`,
                      `Suhu ${selectedAsset.temperatureC.toFixed(1)}°C, Getaran ${selectedAsset.vibrationMmS.toFixed(2)} mm/s RMS, Skor Kesehatan ${selectedAsset.healthScore}%.`,
                      selectedAsset.healthScore < 55 ? 'Kritis' : 'Peringatan',
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <BellRing className="h-3.5 w-3.5" /> Kirim Notifikasi Email & SMS
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {aiError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          {aiError}
        </div>
      )}

      {aiReport && (
        <section className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Hasil Pemeriksaan Anomali</h2>
              <p className="text-xs text-slate-500">
                Risiko Keseluruhan: <strong className="text-slate-900">{aiReport.overallRiskLevel}</strong> · Estimasi penghematan:{' '}
                <strong className="font-mono text-emerald-700 tabular-nums">{aiReport.estimatedTotalDowntimeSavedHours} jam downtime</strong>
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">
              {new Date(aiReport.analyzedAt).toLocaleString('id-ID')}
            </span>
          </div>
          <div className="p-5">
            <p className="mb-5 max-w-4xl text-sm leading-relaxed text-slate-700">{aiReport.summary}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="pb-2.5 pr-4">Aset & Indikator</th>
                    <th className="pb-2.5 pr-4">Tingkat</th>
                    <th className="pb-2.5 pr-4">Akar Penyebab (AI)</th>
                    <th className="pb-2.5 pr-4">Rekomendasi Prediktif</th>
                    <th className="pb-2.5 text-right">Prob. Gagal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {aiReport.anomalies.map((item, idx) => (
                    <tr key={`${item.assetCode}-${idx}`}>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">{item.assetName}</div>
                        <div className="font-mono text-xs text-slate-500">{item.assetCode} · {item.metricTriggered}</div>
                      </td>
                      <td className="py-3 pr-4 text-xs font-semibold">
                        <span className={item.severity === 'Kritis' ? 'text-red-700' : item.severity === 'Tinggi' ? 'text-amber-700' : 'text-slate-700'}>
                          {item.severity}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-700">{item.rootCause}</td>
                      <td className="py-3 pr-4 text-xs text-slate-700">
                        <div>{item.recommendedAction}</div>
                        <div className="mt-0.5 text-[11px] text-emerald-700">
                          Potensi hemat {item.estimatedDowntimeSavedHours} jam
                        </div>
                      </td>
                      <td className="py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {item.failureProbabilityPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
