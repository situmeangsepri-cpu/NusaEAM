import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type {
  Asset,
  SparePart,
  SparePartUsage,
  UserRole,
  Vendor,
  WorkOrder,
  WorkOrderStatus,
  WorkOrderType,
} from '../types/eam';
import { formatCurrencyIDR, hasPermission } from '../utils/eamLogic';

interface MaintenanceViewProps {
  assets: Asset[];
  workOrders: WorkOrder[];
  vendors: Vendor[];
  spareParts: SparePart[];
  userRole: UserRole;
  presetAssetId?: string | null;
  onClearPresetAsset: () => void;
  onAddWorkOrder: (wo: WorkOrder) => void;
  onUpdateWorkOrderStatus: (id: string, status: WorkOrderStatus) => void;
  onConsumeSparePart?: (partId: string, qty: number) => void;
}

const TYPE_LABELS: Record<WorkOrderType, string> = {
  PM: 'Preventif (PM)',
  CBM: 'Berbasis Kondisi (CBM)',
  PdM: 'Prediktif (PdM)',
  CM: 'Korektif (CM)',
};

const TYPE_TEXT_CLASS: Record<WorkOrderType, string> = {
  PM: 'text-slate-700',
  CBM: 'text-amber-700',
  PdM: 'text-teal-700',
  CM: 'text-rose-700',
};

export function MaintenanceView({
  assets,
  workOrders,
  vendors,
  spareParts,
  userRole,
  presetAssetId,
  onClearPresetAsset,
  onAddWorkOrder,
  onUpdateWorkOrderStatus,
  onConsumeSparePart,
}: MaintenanceViewProps) {
  const [typeFilter, setTypeFilter] = useState<'Semua' | WorkOrderType>('Semua');
  const [showModal, setShowModal] = useState(Boolean(presetAssetId));
  const [assetId, setAssetId] = useState(presetAssetId || assets[0]?.id || '');
  const [type, setType] = useState<WorkOrderType>('PdM');
  const [priority, setPriority] = useState<'Kritis' | 'Tinggi' | 'Sedang' | 'Rendah'>('Tinggi');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignee, setAssignee] = useState('');
  const [vendorId, setVendorId] = useState(vendors[0]?.id || '');
  const [estimatedCost, setEstimatedCost] = useState('0');
  const [downtimeSavedHours, setDowntimeSavedHours] = useState('0');
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  );
  const [selectedPartId, setSelectedPartId] = useState('');
  const [selectedPartQty, setSelectedPartQty] = useState('1');

  const canEdit = hasPermission(userRole, 'edit');
  const filtered = workOrders.filter((wo) => typeFilter === 'Semua' || wo.type === typeFilter);
  const totalSaved = workOrders.reduce((acc, w) => acc + w.downtimeSavedHours, 0);
  const totalCost = workOrders.reduce((acc, w) => acc + (w.actualCost || w.estimatedCost), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const asset = assets.find((a) => a.id === assetId);
    if (!asset || !title.trim()) return;
    const part = selectedPartId ? spareParts.find((p) => p.id === selectedPartId) : undefined;
    const qty = Math.max(1, Math.floor(Number(selectedPartQty) || 1));
    const sparePartsUsed: SparePartUsage[] | undefined = part
      ? [{ partId: part.id, partCode: part.partCode, partName: part.name, qty }]
      : undefined;

    const wo: WorkOrder = {
      id: `wo-${Date.now()}`,
      woCode: `WO-2026-${101 + workOrders.length}`,
      assetId: asset.id,
      assetCode: asset.assetCode,
      assetName: asset.name,
      type,
      priority,
      status: 'Terjadwal',
      title: title.trim(),
      description: description.trim() || 'Tindakan pemeliharaan terintegrasi dari sistem EAM.',
      assignee: assignee.trim() || 'Tim Lapangan',
      vendorId,
      estimatedCost: Math.max(0, Number(estimatedCost) || 0),
      actualCost: 0,
      downtimeSavedHours: Math.max(0, Number(downtimeSavedHours) || 0),
      dueDate,
      createdAt: new Date().toISOString(),
      sparePartsUsed,
    };
    onAddWorkOrder(wo);
    if (part && onConsumeSparePart) {
      onConsumeSparePart(part.id, qty);
    }
    setTitle('');
    setDescription('');
    setSelectedPartId('');
    setSelectedPartQty('1');
    setShowModal(false);
    onClearPresetAsset();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Preventif (PM), Berbasis Kondisi (CBM), Prediktif (PdM) & Korektif (CM)
          </p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">Jadwal & Work Order</h1>
        </div>
        {canEdit && (
          <button
            type="button"
            disabled={assets.length === 0}
            title={assets.length === 0 ? 'Daftarkan minimal satu aset terlebih dahulu' : undefined}
            onClick={() => {
              setAssetId(presetAssetId || assets[0]?.id || '');
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#13283F] disabled:opacity-50 sm:self-auto"
          >
            <Plus className="h-4 w-4" /> Buat Work Order
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <p className="text-xs font-medium text-slate-500">Total Work Order</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{workOrders.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <p className="text-xs font-medium text-slate-500">Aktif / Terjadwal</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
            {workOrders.filter((w) => w.status !== 'Selesai').length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <p className="text-xs font-medium text-slate-500">Downtime Dihemat</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">{totalSaved} jam</p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <p className="text-xs font-medium text-slate-500">Total Biaya Perawatan</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {formatCurrencyIDR(totalCost)}
          </p>
        </div>
      </div>

      {/* Segmented Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
          {(['Semua', 'PM', 'CBM', 'PdM', 'CM'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                typeFilter === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t === 'Semua' ? 'Semua Jenis' : TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Work Order & Aset</th>
                <th className="px-4 py-3">Jenis & Prioritas</th>
                <th className="px-4 py-3">Teknisi / Vendor</th>
                <th className="px-4 py-3 text-right">Estimasi Biaya</th>
                <th className="px-4 py-3 text-right">Hemat Downtime</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    {workOrders.length === 0
                      ? assets.length === 0
                        ? 'Belum ada Work Order. Daftarkan minimal satu aset terlebih dahulu sebelum membuat Work Order.'
                        : 'Belum ada Work Order tercatat. Klik "Buat Work Order" untuk menjadwalkan pemeliharaan.'
                      : 'Tidak ada Work Order pada kategori yang dipilih.'}
                  </td>
                </tr>
              ) : (
                filtered.map((wo) => {
                const vendorName = vendors.find((v) => v.id === wo.vendorId)?.name || 'Internal';
                const locked = wo.status === 'Selesai' && userRole !== 'admin';
                return (
                  <tr key={wo.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{wo.title}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">{wo.woCode}</span> · {wo.assetName} · Jatuh tempo {wo.dueDate}
                      </div>
                      {wo.sparePartsUsed && wo.sparePartsUsed.length > 0 && (
                        <div className="mt-1 text-[11px] font-medium text-teal-800">
                          Suku cadang:{' '}
                          {wo.sparePartsUsed.map((sp) => `${sp.partName} (${sp.qty})`).join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className={`font-semibold ${TYPE_TEXT_CLASS[wo.type]}`}>{TYPE_LABELS[wo.type]}</div>
                      <div
                        className={
                          wo.priority === 'Kritis'
                            ? 'text-red-700'
                            : wo.priority === 'Tinggi'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }
                      >
                        Prioritas {wo.priority}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-medium text-slate-800">{wo.assignee}</div>
                      <div className="text-slate-500">{vendorName}</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                      {formatCurrencyIDR(wo.actualCost || wo.estimatedCost)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-medium text-emerald-700 tabular-nums">
                      +{wo.downtimeSavedHours} jam
                    </td>
                    <td className="px-5 py-3.5">
                      {canEdit && !locked ? (
                        <select
                          aria-label={`Ubah status ${wo.woCode}`}
                          value={wo.status}
                          onChange={(e) => onUpdateWorkOrderStatus(wo.id, e.target.value as WorkOrderStatus)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
                        >
                          <option value="Terjadwal">Terjadwal</option>
                          <option value="Dalam Pengerjaan">Dalam Pengerjaan</option>
                          <option value="Menunggu Suku Cadang">Menunggu Suku Cadang</option>
                          <option value="Selesai">Selesai</option>
                        </select>
                      ) : (
                        <span className={`text-xs font-medium ${wo.status === 'Selesai' ? 'text-emerald-700' : 'text-slate-700'}`}>
                          {wo.status}
                        </span>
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

      {/* Create Work Order Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Buat Work Order Baru"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Buat Work Order Pemeliharaan</h2>
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  onClearPresetAsset();
                }}
                aria-label="Tutup form Work Order"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div>
                <label htmlFor="wo-asset-field" className="mb-1 block text-xs font-medium text-slate-700">Pilih Aset</label>
                <select
                  id="wo-asset-field"
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetCode} — {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wo-title-field" className="mb-1 block text-xs font-medium text-slate-700">Judul Pekerjaan *</label>
                <input
                  id="wo-title-field"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Inspeksi Bearing & Pelumasan Otomatis"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wo-type-field" className="mb-1 block text-xs font-medium text-slate-700">Jenis</label>
                  <select
                    id="wo-type-field"
                    value={type}
                    onChange={(e) => setType(e.target.value as WorkOrderType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="PM">Preventif (PM)</option>
                    <option value="CBM">Berbasis Kondisi (CBM)</option>
                    <option value="PdM">Prediktif (PdM)</option>
                    <option value="CM">Korektif (CM)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="wo-prio-field" className="mb-1 block text-xs font-medium text-slate-700">Prioritas</label>
                  <select
                    id="wo-prio-field"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as 'Kritis' | 'Tinggi' | 'Sedang' | 'Rendah')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Kritis">Kritis</option>
                    <option value="Tinggi">Tinggi</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Rendah">Rendah</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wo-assignee-field" className="mb-1 block text-xs font-medium text-slate-700">Teknisi</label>
                  <input
                    id="wo-assignee-field"
                    type="text"
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="wo-vendor-field" className="mb-1 block text-xs font-medium text-slate-700">Vendor</label>
                  <select
                    id="wo-vendor-field"
                    value={vendorId}
                    onChange={(e) => setVendorId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="">Internal / Tanpa Vendor</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>{v.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="wo-cost-field" className="mb-1 block text-xs font-medium text-slate-700">Estimasi (Rp)</label>
                  <input
                    id="wo-cost-field"
                    type="number"
                    min="0"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="wo-saved-field" className="mb-1 block text-xs font-medium text-slate-700">Hemat (Jam)</label>
                  <input
                    id="wo-saved-field"
                    type="number"
                    min="0"
                    value={downtimeSavedHours}
                    onChange={(e) => setDowntimeSavedHours(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="wo-due-field" className="mb-1 block text-xs font-medium text-slate-700">Target Selesai</label>
                  <input
                    id="wo-due-field"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label htmlFor="wo-part-field" className="mb-1 block text-xs font-medium text-slate-700">
                    Suku Cadang (Opsional)
                  </label>
                  <select
                    id="wo-part-field"
                    value={selectedPartId}
                    onChange={(e) => setSelectedPartId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                  >
                    <option value="">Tidak ada pengambilan suku cadang</option>
                    {spareParts.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.stockQty <= 0}>
                        {p.partCode} — {p.name} (stok {p.stockQty} {p.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="wo-part-qty-field" className="mb-1 block text-xs font-medium text-slate-700">
                    Jumlah
                  </label>
                  <input
                    id="wo-part-qty-field"
                    type="number"
                    min="1"
                    disabled={!selectedPartId}
                    value={selectedPartQty}
                    onChange={(e) => setSelectedPartQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="wo-desc-field" className="mb-1 block text-xs font-medium text-slate-700">Catatan Teknis</label>
                <textarea
                  id="wo-desc-field"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    onClearPresetAsset();
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]"
                >
                  Simpan Work Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
