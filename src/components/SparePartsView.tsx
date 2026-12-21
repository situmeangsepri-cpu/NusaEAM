import { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Minus,
  Package,
  Plus,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import type { SparePart, UserRole, Vendor, WorkOrder } from '../types/eam';
import { formatCompactIDR, formatCurrencyIDR, hasPermission } from '../utils/eamLogic';

interface SparePartsViewProps {
  spareParts: SparePart[];
  vendors: Vendor[];
  workOrders: WorkOrder[];
  userRole: UserRole;
  onAddSparePart: (part: SparePart) => void;
  onAdjustStock: (id: string, delta: number) => void;
}

type StockStatusFilter = 'Semua' | 'Aman' | 'Menipis' | 'Habis';

function getStockStatus(part: SparePart): 'Aman' | 'Menipis' | 'Habis' {
  if (part.stockQty <= 0) return 'Habis';
  if (part.stockQty <= part.minStock) return 'Menipis';
  return 'Aman';
}

export function SparePartsView({
  spareParts,
  vendors,
  workOrders,
  userRole,
  onAddSparePart,
  onAdjustStock,
}: SparePartsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StockStatusFilter>('Semua');
  const [showModal, setShowModal] = useState(false);

  const [partCode, setPartCode] = useState(`PRT-2026-${String(spareParts.length + 1).padStart(3, '0')}`);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Mekanikal');
  const [compatibleAssetCategory, setCompatibleAssetCategory] = useState('Mesin Produksi');
  const [stockQty, setStockQty] = useState('0');
  const [minStock, setMinStock] = useState('1');
  const [unit, setUnit] = useState('pcs');
  const [unitCost, setUnitCost] = useState('0');
  const [location, setLocation] = useState('');
  const [vendorId, setVendorId] = useState(vendors[0]?.id ?? '');
  const [leadTimeDays, setLeadTimeDays] = useState('3');

  const canCreate = hasPermission(userRole, 'create');
  const canEdit = hasPermission(userRole, 'edit');

  const lowStockCount = spareParts.filter((p) => getStockStatus(p) !== 'Aman').length;
  const outOfStockCount = spareParts.filter((p) => p.stockQty <= 0).length;
  const totalInventoryValue = spareParts.reduce((sum, p) => sum + p.stockQty * p.unitCost, 0);
  const avgLeadTime = spareParts.length
    ? (spareParts.reduce((sum, p) => sum + p.leadTimeDays, 0) / spareParts.length).toFixed(1).replace('.', ',')
    : '0';

  const filtered = spareParts.filter((part) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      part.name.toLowerCase().includes(q) ||
      part.partCode.toLowerCase().includes(q) ||
      part.category.toLowerCase().includes(q) ||
      part.location.toLowerCase().includes(q);
    const status = getStockStatus(part);
    const matchesStatus = statusFilter === 'Semua' || status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleOpenAdd = () => {
    setPartCode(`PRT-2026-${String(spareParts.length + 1).padStart(3, '0')}`);
    setName('');
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partCode.trim() || !name.trim()) return;
    onAddSparePart({
      id: `prt-${Date.now()}`,
      partCode: partCode.trim().toUpperCase(),
      name: name.trim(),
      category,
      compatibleAssetCategory,
      stockQty: Math.max(0, Number(stockQty) || 0),
      minStock: Math.max(1, Number(minStock) || 1),
      unit: unit.trim() || 'pcs',
      unitCost: Math.max(0, Number(unitCost) || 0),
      location: location.trim() || 'Gudang Utama',
      vendorId,
      leadTimeDays: Math.max(1, Number(leadTimeDays) || 3),
      lastRestocked: new Date().toISOString().slice(0, 10),
    });
    setShowModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-teal-700">Inventaris Pemeliharaan</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Suku Cadang (Spare Part)
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Kontrol stok komponen, batas minimum pemesanan ulang, dan keterkaitan dengan jadwal Work Order.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#13283F] sm:self-auto"
          >
            <Plus className="h-4 w-4" /> Tambah Suku Cadang
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Jenis Suku Cadang</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 sm:h-9 sm:w-9">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
            {spareParts.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Terhubung ke {vendors.length} vendor</p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Perlu Pesan Ulang</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-700 sm:h-9 sm:w-9">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-rose-700 tabular-nums sm:text-3xl">
            {lowStockCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">{outOfStockCount} stok habis total</p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Total Nilai Stok</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 sm:h-9 sm:w-9">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-lg font-semibold text-slate-900 tabular-nums whitespace-nowrap sm:text-2xl">
            {formatCompactIDR(totalInventoryValue)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Nilai persediaan aktif</p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Rata-Rata Lead Time</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 sm:h-9 sm:w-9">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums whitespace-nowrap sm:text-3xl">
            {avgLeadTime} <span className="font-sans text-xs font-normal text-slate-500">hr</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Estimasi pengadaan</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(12,26,42,0.04)] lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari suku cadang berdasarkan nama, kode, kategori, atau rak"
            placeholder="Cari nama part, kode, kategori, rak..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
          {(['Semua', 'Aman', 'Menipis', 'Habis'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-center text-xs font-medium whitespace-nowrap transition-colors sm:flex-none sm:px-3 ${
                statusFilter === status ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Kode & Nama Suku Cadang</th>
                <th className="px-4 py-3">Lokasi Rak & Kategori</th>
                <th className="px-4 py-3">Stok / Batas Min</th>
                <th className="px-4 py-3 text-right">Harga Satuan</th>
                <th className="px-4 py-3">Vendor & WO Terkait</th>
                <th className="px-4 py-3">Status</th>
                {canEdit && <th className="px-5 py-3 text-right">Kelola Stok</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 7 : 6} className="px-5 py-12 text-center text-sm text-slate-500">
                    {spareParts.length === 0
                      ? 'Belum ada suku cadang terdaftar. Klik "Tambah Suku Cadang" untuk mulai mencatat stok.'
                      : 'Tidak ada suku cadang yang sesuai filter pencarian.'}
                  </td>
                </tr>
              ) : (
                filtered.map((part) => {
                  const status = getStockStatus(part);
                  const ratioPct = Math.min(100, Math.round((part.stockQty / Math.max(1, part.minStock * 2)) * 100));
                  const barColor =
                    status === 'Habis'
                      ? 'bg-rose-600'
                      : status === 'Menipis'
                        ? 'bg-amber-500'
                        : 'bg-emerald-600';
                  const vendorName = vendors.find((v) => v.id === part.vendorId)?.name || 'Internal';
                  const activeWoRefs = workOrders.filter(
                    (w) => w.status !== 'Selesai' && w.sparePartsUsed?.some((u) => u.partId === part.id),
                  );

                  return (
                    <tr key={part.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900">{part.name}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          <span className="font-mono">{part.partCode}</span> · Untuk {part.compatibleAssetCategory}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-medium text-slate-800 whitespace-nowrap">{part.location}</div>
                        <div className="text-slate-500 whitespace-nowrap">{part.category} · Lead {part.leadTimeDays} hr</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${ratioPct}%` }} />
                          </div>
                          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {part.stockQty} <span className="font-normal text-slate-400">/ min {part.minStock} {part.unit}</span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                        {formatCurrencyIDR(part.unitCost)}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="text-slate-800">{vendorName}</div>
                        {activeWoRefs.length > 0 ? (
                          <div className="mt-0.5 font-mono text-[11px] font-medium text-teal-700">
                            {activeWoRefs.map((w) => w.woCode).join(', ')}
                          </div>
                        ) : (
                          <div className="mt-0.5 text-[11px] text-slate-400">Tidak terikat WO aktif</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            status === 'Habis'
                              ? 'text-rose-700'
                              : status === 'Menipis'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }
                        >
                          {status}
                        </span>
                      </td>
                      {canEdit && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onAdjustStock(part.id, -1)}
                              disabled={part.stockQty <= 0}
                              aria-label={`Kurangi stok ${part.name}`}
                              className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onAdjustStock(part.id, 1)}
                              aria-label={`Tambah stok ${part.name}`}
                              className="rounded-md border border-teal-200 bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Spare Part Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Suku Cadang Baru"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Tambah Suku Cadang Baru</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Tutup form suku cadang"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="prt-code" className="mb-1 block text-xs font-medium text-slate-700">Kode Part *</label>
                  <input id="prt-code" type="text" required value={partCode} onChange={(e) => setPartCode(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none" />
                </div>
                <div>
                  <label htmlFor="prt-name" className="mb-1 block text-xs font-medium text-slate-700">Nama Suku Cadang *</label>
                  <input id="prt-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Mechanical Seal Pompa" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none" />
                </div>
                <div>
                  <label htmlFor="prt-cat" className="mb-1 block text-xs font-medium text-slate-700">Kategori</label>
                  <select id="prt-cat" value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none">
                    <option value="Mekanikal">Mekanikal</option>
                    <option value="Seal & Gasket">Seal & Gasket</option>
                    <option value="Filtrasi">Filtrasi</option>
                    <option value="Instrumentasi & Sensor">Instrumentasi & Sensor</option>
                    <option value="Transmisi">Transmisi</option>
                    <option value="Material Handling">Material Handling</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="prt-compat" className="mb-1 block text-xs font-medium text-slate-700">Kompatibel dengan Aset</label>
                  <select id="prt-compat" value={compatibleAssetCategory} onChange={(e) => setCompatibleAssetCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none">
                    <option value="Mesin Produksi">Mesin Produksi</option>
                    <option value="Pembangkit & Utilitas">Pembangkit & Utilitas</option>
                    <option value="Material Handling">Material Handling</option>
                    <option value="HVAC & Pendingin">HVAC & Pendingin</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="prt-qty" className="mb-1 block text-xs font-medium text-slate-700">Stok Awal</label>
                  <input id="prt-qty" type="number" min={0} value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none" />
                </div>
                <div>
                  <label htmlFor="prt-min" className="mb-1 block text-xs font-medium text-slate-700">Batas Min</label>
                  <input id="prt-min" type="number" min={1} value={minStock} onChange={(e) => setMinStock(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none" />
                </div>
                <div>
                  <label htmlFor="prt-unit" className="mb-1 block text-xs font-medium text-slate-700">Satuan</label>
                  <input id="prt-unit" type="text" value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prt-cost" className="mb-1 block text-xs font-medium text-slate-700">Harga Satuan (Rp)</label>
                  <input id="prt-cost" type="number" min={0} value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none" />
                </div>
                <div>
                  <label htmlFor="prt-lead" className="mb-1 block text-xs font-medium text-slate-700">Lead Time (Hari)</label>
                  <input id="prt-lead" type="number" min={1} value={leadTimeDays} onChange={(e) => setLeadTimeDays(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prt-loc" className="mb-1 block text-xs font-medium text-slate-700">Lokasi Rak</label>
                  <input id="prt-loc" type="text" value={location} onChange={(e) => setLocation(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none" />
                </div>
                <div>
                  <label htmlFor="prt-vnd" className="mb-1 block text-xs font-medium text-slate-700">Vendor Pemasok</label>
                  <select id="prt-vnd" value={vendorId} onChange={(e) => setVendorId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none">
                    <option value="">Internal / Tanpa Vendor</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>{v.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Batal
                </button>
                <button type="submit" className="rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]">
                  Simpan Suku Cadang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
