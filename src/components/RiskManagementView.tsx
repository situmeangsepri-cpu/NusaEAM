import { useState } from 'react';
import { Plus, Wrench, X } from 'lucide-react';
import type { Asset, RiskAssessment, UserRole } from '../types/eam';
import { calculateRpn, getRiskBand, hasPermission } from '../utils/eamLogic';

interface RiskManagementViewProps {
  assets: Asset[];
  risks: RiskAssessment[];
  userRole: UserRole;
  onAddRisk: (risk: RiskAssessment) => void;
  onUpdateRiskStatus: (id: string, status: RiskAssessment['status']) => void;
  onEscalateToWorkOrder: (asset: Asset) => void;
}

export function RiskManagementView({
  assets,
  risks,
  userRole,
  onAddRisk,
  onUpdateRiskStatus,
  onEscalateToWorkOrder,
}: RiskManagementViewProps) {
  const [showModal, setShowModal] = useState(false);
  const [assetId, setAssetId] = useState(assets[0]?.id || '');
  const [failureMode, setFailureMode] = useState('');
  const [effect, setEffect] = useState('');
  const [likelihood, setLikelihood] = useState(3);
  const [impact, setImpact] = useState(4);
  const [detection, setDetection] = useState(3);
  const [mitigationPlan, setMitigationPlan] = useState('');
  const [owner, setOwner] = useState('');

  const canEdit = hasPermission(userRole, 'edit');
  const previewRpn = calculateRpn(likelihood, impact, detection);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const asset = assets.find((a) => a.id === assetId);
    if (!asset || !failureMode.trim()) return;
    onAddRisk({
      id: `rsk-${Date.now()}`,
      riskCode: `RSK-2026-${String(risks.length + 1).padStart(2, '0')}`,
      assetId: asset.id,
      assetCode: asset.assetCode,
      assetName: asset.name,
      failureMode: failureMode.trim(),
      effect: effect.trim() || 'Potensi gangguan operasional lini produksi.',
      likelihood,
      impact,
      detection,
      rpn: previewRpn,
      mitigationPlan: mitigationPlan.trim() || 'Jadwalkan inspeksi prediktif berkala.',
      targetDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      owner: owner.trim() || 'Belum ditentukan',
      status: 'Terbuka',
    });
    setFailureMode('');
    setEffect('');
    setMitigationPlan('');
    setShowModal(false);
  };

  // Build 5x5 Matrix counts (Y = Impact 5->1, X = Likelihood 1->5)
  const getCellColor = (l: number, i: number) => {
    const score = l * i;
    if (score >= 16) return 'bg-red-100 text-red-900 border-red-200';
    if (score >= 9) return 'bg-amber-100 text-amber-900 border-amber-200';
    if (score >= 5) return 'bg-yellow-50 text-amber-800 border-amber-100';
    return 'bg-emerald-50 text-emerald-900 border-emerald-100';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">Analisis Risiko Kerusakan (FMEA)</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">Risiko Kerusakan</h1>
        </div>
        {canEdit && (
          <button
            type="button"
            disabled={assets.length === 0}
            title={assets.length === 0 ? 'Daftarkan minimal satu aset terlebih dahulu' : undefined}
            onClick={() => {
              setAssetId(assets[0]?.id || '');
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#13283F] disabled:opacity-50 sm:self-auto"
          >
            <Plus className="h-4 w-4" /> Tambah Risiko FMEA
          </button>
        )}
      </div>

      {/* 5x5 Matrix + Summary */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] p-5 xl:col-span-3">
          <h2 className="text-base font-semibold text-slate-900">Matriks Risiko 5×5 (Dampak × Kemungkinan)</h2>
          <p className="mb-4 text-xs text-slate-500">Sebaran risiko berdasarkan seberapa sering terjadi dan besar dampaknya</p>
          <div className="overflow-x-auto">
            <div className="grid min-w-[380px] grid-cols-6 gap-1.5 text-center text-xs">
              <div />
              {[1, 2, 3, 4, 5].map((l) => (
                <div key={l} className="pb-1 font-medium text-slate-500">
                  L={l}
                </div>
              ))}
              {[5, 4, 3, 2, 1].map((impactRow) => (
                <div key={impactRow} className="contents">
                  <div className="flex items-center justify-end pr-2 font-medium text-slate-500">I={impactRow}</div>
                  {[1, 2, 3, 4, 5].map((likelihoodCol) => {
                    const cellRisks = risks.filter(
                      (r) => r.impact === impactRow && r.likelihood === likelihoodCol,
                    );
                    return (
                      <div
                        key={`${impactRow}-${likelihoodCol}`}
                        className={`flex h-12 flex-col items-center justify-center rounded-md border font-mono tabular-nums ${getCellColor(likelihoodCol, impactRow)}`}
                        title={`Dampak ${impactRow}, Kemungkinan ${likelihoodCol}: ${cellRisks.length} risiko`}
                      >
                        <span className="text-sm font-semibold">{cellRisks.length || '·'}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-600">
            <span>Rendah (1–4)</span>
            <span>Sedang (5–8)</span>
            <span>Tinggi (9–15)</span>
            <span>Kritis (16–25)</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:col-span-2 xl:grid-cols-1">
          <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] p-5">
            <p className="text-xs text-slate-500">Risiko Kritis (RPN &ge; 60)</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-red-700 tabular-nums">
              {risks.filter((r) => r.rpn >= 60).length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Wajib mitigasi dan pemantauan PdM</p>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] p-5">
            <p className="text-xs text-slate-500">Rata-Rata Skor RPN</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {risks.length ? Math.round(risks.reduce((a, r) => a + r.rpn, 0) / risks.length) : 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Skala FMEA 1–125</p>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] p-5">
            <p className="text-xs text-slate-500">Risiko Terkendali</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
              {risks.filter((r) => r.status === 'Terkendali').length} / {risks.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Sudah ditangani di lapangan</p>
          </div>
        </div>
      </div>

      {/* Risk Register Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Kode & Mode Kegagalan</th>
                <th className="px-4 py-3 text-right">L × I × D</th>
                <th className="px-4 py-3 text-right">RPN</th>
                <th className="px-4 py-3">Rencana Mitigasi</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {risks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    {assets.length === 0
                      ? 'Belum ada penilaian risiko. Daftarkan aset terlebih dahulu untuk menambahkan analisis FMEA.'
                      : 'Belum ada penilaian risiko tercatat. Klik "Tambah Risiko FMEA" untuk mulai.'}
                  </td>
                </tr>
              ) : (
                [...risks]
                  .sort((a, b) => b.rpn - a.rpn)
                  .map((r) => {
                  const band = getRiskBand(r.rpn);
                  const linkedAsset = assets.find((a) => a.id === r.assetId);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900">{r.failureMode}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          <span className="font-mono">{r.riskCode}</span> · {r.assetName}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {r.likelihood} × {r.impact} × {r.detection}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            band === 'Kritis' ? 'text-red-700' : band === 'Tinggi' ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {r.rpn}
                        </span>
                        <div className="text-[11px] text-slate-500">{band}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <div className="max-w-xs">{r.mitigationPlan}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">PIC: {r.owner}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        {canEdit ? (
                          <select
                            aria-label={`Ubah status risiko ${r.riskCode}`}
                            value={r.status}
                            onChange={(e) => onUpdateRiskStatus(r.id, e.target.value as RiskAssessment['status'])}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
                          >
                            <option value="Terbuka">Terbuka</option>
                            <option value="Dalam Mitigasi">Dalam Mitigasi</option>
                            <option value="Terkendali">Terkendali</option>
                          </select>
                        ) : (
                          <span className="text-xs font-medium text-slate-700">{r.status}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {linkedAsset && (
                          <button
                            type="button"
                            onClick={() => onEscalateToWorkOrder(linkedAsset)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 whitespace-nowrap hover:text-teal-800"
                          >
                            <Wrench className="h-3.5 w-3.5" /> Buat WO
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Risk Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Penilaian Risiko FMEA"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Tambah Penilaian Risiko FMEA</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Tutup form risiko"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div>
                <label htmlFor="risk-asset" className="mb-1 block text-xs font-medium text-slate-700">Aset Terkait</label>
                <select
                  id="risk-asset"
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="risk-mode" className="mb-1 block text-xs font-medium text-slate-700">Mode Kegagalan *</label>
                <input
                  id="risk-mode"
                  type="text"
                  required
                  value={failureMode}
                  onChange={(e) => setFailureMode(e.target.value)}
                  placeholder="Contoh: Korosi pipa saluran pendingin"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="risk-effect" className="mb-1 block text-xs font-medium text-slate-700">Dampak Kegagalan</label>
                <input
                  id="risk-effect"
                  type="text"
                  value={effect}
                  onChange={(e) => setEffect(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="risk-l" className="mb-1 block text-xs font-medium text-slate-700">Kemungkinan (1–5)</label>
                  <input id="risk-l" type="number" min={1} max={5} value={likelihood} onChange={(e) => setLikelihood(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
                </div>
                <div>
                  <label htmlFor="risk-i" className="mb-1 block text-xs font-medium text-slate-700">Dampak (1–5)</label>
                  <input id="risk-i" type="number" min={1} max={5} value={impact} onChange={(e) => setImpact(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
                </div>
                <div>
                  <label htmlFor="risk-d" className="mb-1 block text-xs font-medium text-slate-700">Deteksi (1–5)</label>
                  <input id="risk-d" type="number" min={1} max={5} value={detection} onChange={(e) => setDetection(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                Skor RPN terhitung: <strong className="font-mono text-slate-900">{previewRpn}</strong> ({getRiskBand(previewRpn)})
              </div>
              <div>
                <label htmlFor="risk-plan" className="mb-1 block text-xs font-medium text-slate-700">Rencana Mitigasi</label>
                <textarea id="risk-plan" rows={2} value={mitigationPlan} onChange={(e) => setMitigationPlan(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none" />
              </div>
              <div>
                <label htmlFor="risk-owner" className="mb-1 block text-xs font-medium text-slate-700">PIC Mitigasi</label>
                <input id="risk-owner" type="text" value={owner} onChange={(e) => setOwner(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Batal
                </button>
                <button type="submit" className="rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]">
                  Simpan Risiko
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
