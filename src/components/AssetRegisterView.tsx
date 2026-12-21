import { useEffect, useState } from 'react';
import {
  MapPin,
  Plus,
  Printer,
  QrCode,
  Radio,
  ScanBarcode,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type {
  Asset,
  AssetCriticality,
  AssetStatus,
  LifecycleStage,
  UserRole,
  Vendor,
} from '../types/eam';
import {
  calculateHealthScore,
  deriveAssetStatus,
  estimateRemainingUsefulLife,
  formatCurrencyIDR,
  generateBarcodeValue,
  generateRfidEpc,
  hasPermission,
} from '../utils/eamLogic';
import { BarcodeSvg } from './BarcodeSvg';
import { QrCodeSvg } from './QrCodeSvg';

type LabelFormat = 'qr' | 'barcode' | 'rfid' | 'all';
type LabelSize = 'sm' | 'md' | 'lg';

const LABEL_FORMAT_OPTIONS: Array<{ value: LabelFormat; label: string }> = [
  { value: 'qr', label: 'QR Code' },
  { value: 'barcode', label: 'Barcode' },
  { value: 'rfid', label: 'RFID' },
  { value: 'all', label: 'Semua' },
];

const LABEL_SIZE_OPTIONS: Array<{ value: LabelSize; label: string }> = [
  { value: 'sm', label: 'Kecil' },
  { value: 'md', label: 'Sedang' },
  { value: 'lg', label: 'Besar' },
];

interface AssetRegisterViewProps {
  assets: Asset[];
  vendors: Vendor[];
  userRole: UserRole;
  stageFilter: LifecycleStage | 'semua';
  selectedAsset: Asset | null;
  onSelectAsset: (asset: Asset | null) => void;
  onClearStageFilter: () => void;
  onAddAsset: (asset: Asset) => void;
  onDeleteAsset: (id: string) => void;
  onOpenScanner: () => void;
  onCreateWorkOrderForAsset: (asset: Asset) => void;
  onLocateOnMap: (asset: Asset) => void;
}

const STAGE_LABEL: Record<LifecycleStage, string> = {
  akuisisi: 'Akuisisi',
  penandaan: 'Penandaan',
  operasi: 'Operasi',
  monitoring: 'Monitoring IoT',
  pemeliharaan: 'Pemeliharaan',
  disposal: 'Disposal',
};

export function AssetRegisterView({
  assets,
  vendors,
  userRole,
  stageFilter,
  selectedAsset,
  onSelectAsset,
  onClearStageFilter,
  onAddAsset,
  onDeleteAsset,
  onOpenScanner,
  onCreateWorkOrderForAsset,
  onLocateOnMap,
}: AssetRegisterViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | AssetStatus>('Semua');
  const [showAddModal, setShowAddModal] = useState(false);
  const [detailLabelFormat, setDetailLabelFormat] = useState<LabelFormat>('qr');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printFormat, setPrintFormat] = useState<LabelFormat>('qr');
  const [printSize, setPrintSize] = useState<LabelSize>('md');
  const [printAssetIds, setPrintAssetIds] = useState<string[]>([]);
  const [printTargetMode, setPrintTargetMode] = useState<'drawer' | 'modal'>('modal');

  useEffect(() => {
    const cleanup = () => {
      document.body.classList.remove('printing-labels');
    };
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  const triggerLabelPrint = (target: 'drawer' | 'modal') => {
    setPrintTargetMode(target);
    document.body.classList.add('printing-labels');
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove('printing-labels');
      }, 500);
    }, 60);
  };

  const openBulkPrintModal = (initialAssetId?: string) => {
    setPrintFormat(detailLabelFormat);
    setPrintSize('md');
    setPrintAssetIds(initialAssetId ? [initialAssetId] : assets.map((a) => a.id));
    setShowPrintModal(true);
  };

  const togglePrintAsset = (id: string) => {
    setPrintAssetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const selectedPrintAssets = assets.filter((a) => printAssetIds.includes(a.id));

  const renderLabelCard = (asset: Asset, format: LabelFormat, size: LabelSize) => {
    const qrPx = size === 'sm' ? 76 : size === 'lg' ? 128 : 98;
    const barH = size === 'sm' ? 32 : size === 'lg' ? 52 : 42;
    const barW = size === 'sm' ? 1.15 : size === 'lg' ? 1.65 : 1.4;
    const padClass = size === 'sm' ? 'p-3' : size === 'lg' ? 'p-5' : 'p-4';

    return (
      <div
        key={asset.id}
        className={`label-card-item flex flex-col justify-between rounded-lg border border-slate-300 bg-white ${padClass}`}
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="min-w-0">
            <div className="font-display text-[10px] font-bold tracking-wider text-teal-800 uppercase">
              NusaEAM
            </div>
            <div className="truncate font-mono text-xs font-semibold text-slate-900">
              {asset.assetCode}
            </div>
          </div>
          <span className="shrink-0 text-right font-mono text-[10px] text-slate-500">
            {/^SN[-\s]/i.test(asset.serialNumber) ? asset.serialNumber : `SN: ${asset.serialNumber}`}
          </span>
        </div>

        <div className="py-2">
          <div className="truncate text-xs font-semibold text-slate-900">{asset.name}</div>
          <div className="truncate text-[10px] text-slate-500">
            {asset.site} · {asset.locationDetail}
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          {(format === 'qr' || format === 'all') && (
            <div className="flex flex-col items-center gap-1 rounded-md border border-slate-100 bg-white py-2">
              <QrCodeSvg value={asset.barcodeValue} size={qrPx} margin={1} />
              <span className="font-mono text-[10px] font-medium text-slate-700">
                {asset.barcodeValue}
              </span>
            </div>
          )}

          {(format === 'barcode' || format === 'all') && (
            <div className="flex justify-center rounded-md border border-slate-100 bg-white px-2 py-1.5">
              <BarcodeSvg value={asset.barcodeValue} height={barH} width={barW} />
            </div>
          )}

          {(format === 'rfid' || format === 'all') && (
            <div className="flex flex-col gap-0.5 rounded-md border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-[10px]">
              <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                <Radio className="h-3 w-3 shrink-0 text-teal-700" /> RFID EPC Gen2
              </span>
              <span className="font-mono font-semibold text-slate-900 break-all">
                {asset.rfidEpc}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Add Asset Form State
  const [assetCode, setAssetCode] = useState(`AST-2026-${String(assets.length + 1).padStart(3, '0')}`);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Mesin Produksi');
  const [serialNumber, setSerialNumber] = useState('');
  const [site, setSite] = useState('Plant Karawang Barat');
  const [locationDetail, setLocationDetail] = useState('Gedung A · Area 1');
  const [department, setDepartment] = useState('Produksi');
  const [custodian, setCustodian] = useState('');
  const [vendorId, setVendorId] = useState(vendors[0]?.id ?? '');
  const [criticality, setCriticality] = useState<AssetCriticality>('Sedang');
  const [purchaseValue, setPurchaseValue] = useState('500000000');
  const [lat, setLat] = useState('-6.3227');
  const [lng, setLng] = useState('107.2896');
  const [formError, setFormError] = useState<string | null>(null);

  const canCreate = hasPermission(userRole, 'create');
  const canDelete = hasPermission(userRole, 'delete');

  const previewBarcode = generateBarcodeValue(assetCode || 'AST-NEW');
  const previewRfid = generateRfidEpc(assetCode || 'AST-NEW', assets.length + 1);

  const filteredAssets = assets.filter((a) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.assetCode.toLowerCase().includes(q) ||
      a.barcodeValue.toLowerCase().includes(q) ||
      a.rfidEpc.toLowerCase().includes(q) ||
      a.site.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'Semua' || a.status === statusFilter;
    const matchesStage = stageFilter === 'semua' || a.lifecycleStage === stageFilter;
    return matchesSearch && matchesStatus && matchesStage;
  });

  const handleOpenAdd = () => {
    setAssetCode(`AST-2026-${String(assets.length + 1).padStart(3, '0')}`);
    setName('');
    setSerialNumber('');
    setCustodian('');
    setFormError(null);
    setShowAddModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetCode.trim() || !name.trim()) {
      setFormError('Kode aset dan nama aset wajib diisi.');
      return;
    }
    const cleanCode = assetCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '-');
    const numericValue = Number(purchaseValue) || 0;
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    const temp = 56.0;
    const vib = 2.2;
    const press = 6.2;
    const health = calculateHealthScore({ temperatureC: temp, vibrationMmS: vib, pressureBar: press });

    const nowLabel = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const newAsset: Asset = {
      id: `ast-${Date.now()}`,
      assetCode: cleanCode,
      name: name.trim(),
      category,
      serialNumber: serialNumber.trim() || `SN-${Date.now().toString().slice(-6)}`,
      barcodeValue: generateBarcodeValue(cleanCode),
      rfidEpc: generateRfidEpc(cleanCode, assets.length + 1),
      lifecycleStage: 'penandaan',
      status: deriveAssetStatus(health, 'Aktif'),
      criticality,
      site,
      locationDetail: locationDetail.trim() || 'Area Utama',
      department,
      custodian: custodian.trim() || 'Belum ditentukan',
      vendorId,
      purchaseDate: new Date().toISOString().slice(0, 10),
      purchaseValue: Math.max(0, numericValue),
      usefulLifeYears: 10,
      healthScore: health,
      rulDays: estimateRemainingUsefulLife(health, criticality),
      temperatureC: temp,
      vibrationMmS: vib,
      pressureBar: press,
      powerKw: 0,
      lat: Number.isFinite(parsedLat) ? parsedLat : -6.3227,
      lng: Number.isFinite(parsedLng) ? parsedLng : 107.2896,
      geofenceStatus: 'Di Dalam Zona',
      lastPing: 'Baru didaftarkan',
      sensorHistory: [
        { time: nowLabel, temperatureC: temp, vibrationMmS: vib, pressureBar: press, powerKw: 0 },
      ],
    };

    onAddAsset(newAsset);
    setShowAddModal(false);
    onSelectAsset(newAsset);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">Data Induk · Barcode, QR Code & RFID</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">Daftar Aset</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={assets.length === 0}
            title={assets.length === 0 ? 'Daftarkan minimal satu aset untuk mencetak label' : undefined}
            onClick={() => openBulkPrintModal()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 whitespace-nowrap hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4" /> Cetak Label
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 whitespace-nowrap hover:bg-slate-50"
          >
            <ScanBarcode className="h-4 w-4" /> Pindai Barcode / QR / RFID
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#13283F]"
            >
              <Plus className="h-4 w-4" /> Daftarkan Aset
            </button>
          )}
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
            aria-label="Cari aset berdasarkan nama, kode, barcode, atau RFID"
            placeholder="Cari nama, kode aset, barcode, RFID..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {stageFilter !== 'semua' && (
            <button
              type="button"
              onClick={onClearStageFilter}
              className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-medium text-teal-800"
            >
              Tahap: {STAGE_LABEL[stageFilter]} <X className="h-3 w-3" />
            </button>
          )}
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {(['Semua', 'Aktif', 'Peringatan', 'Kritis', 'Pemeliharaan'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === status ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Aset & Identitas</th>
                <th className="px-4 py-3">Barcode & RFID EPC</th>
                <th className="px-4 py-3">Lokasi & Tahap</th>
                <th className="px-4 py-3 text-right">Nilai Aset</th>
                <th className="px-4 py-3 text-right">Kesehatan</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    {assets.length === 0
                      ? 'Belum ada aset terdaftar. Klik "Daftarkan Aset" atau unggah file Excel untuk mulai mengisi register.'
                      : 'Tidak ada aset yang cocok dengan filter pencarian.'}
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => (
                  <tr
                    key={asset.id}
                    onClick={() => onSelectAsset(asset)}
                    className={`cursor-pointer transition-colors hover:bg-slate-50/80 ${
                      selectedAsset?.id === asset.id ? 'bg-teal-50/50' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{asset.name}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">{asset.assetCode}</span> · {asset.category} · Kritikalitas {asset.criticality}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-xs text-slate-800">{asset.barcodeValue}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">RFID: {asset.rfidEpc}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-xs font-medium text-slate-800">{asset.site}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {STAGE_LABEL[asset.lifecycleStage]} · {asset.custodian}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                      {formatCurrencyIDR(asset.purchaseValue)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums">
                      <div className="flex items-center justify-end gap-2">
                        <div className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-slate-100 sm:block">
                          <div
                            className={`h-full rounded-full ${
                              asset.healthScore < 55
                                ? 'bg-rose-600'
                                : asset.healthScore < 78
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-600'
                            }`}
                            style={{ width: `${Math.max(4, Math.min(100, asset.healthScore))}%` }}
                          />
                        </div>
                        <span
                          className={
                            asset.healthScore < 55
                              ? 'text-rose-700'
                              : asset.healthScore < 78
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }
                        >
                          {asset.healthScore}%
                        </span>
                      </div>
                      <div className="mt-0.5 font-normal text-[11px] text-slate-500">Sisa {asset.rulDays} hari</div>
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Asset Detail & Printable Barcode/RFID Label */}
      {selectedAsset && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Aset ${selectedAsset.name}`}
          onClick={() => onSelectAsset(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <p className="font-mono text-xs text-slate-500">{selectedAsset.assetCode} · SN {selectedAsset.serialNumber}</p>
                <h2 className="mt-0.5 text-lg font-semibold text-slate-900">{selectedAsset.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectAsset(null)}
                aria-label="Tutup detail aset"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 p-6">
              {selectedAsset.imageUrl && (
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                  <img
                    src={selectedAsset.imageUrl}
                    alt={selectedAsset.name}
                    referrerPolicy="no-referrer"
                    className="h-44 w-full object-cover"
                  />
                </div>
              )}

              {/* Printable QR Code, Barcode & RFID Tag Card */}
              <div className="rounded-lg border border-slate-300 bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <QrCode className="h-3.5 w-3.5 text-teal-700" />
                    Label Aset
                  </span>
                  <div className="no-print flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openBulkPrintModal(selectedAsset.id)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Atur Cetak
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerLabelPrint('drawer')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                    >
                      <Printer className="h-3.5 w-3.5" /> Cetak Label
                    </button>
                  </div>
                </div>

                <div className="no-print mb-3 flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
                  {LABEL_FORMAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDetailLabelFormat(opt.value)}
                      className={`flex-1 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                        detailLabelFormat === opt.value
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className={printTargetMode === 'drawer' ? 'print-label-sheet' : ''}>
                  {renderLabelCard(selectedAsset, detailLabelFormat, 'md')}
                </div>
              </div>

              {/* Sensor Telemetry Snapshot */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Kesehatan</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">{selectedAsset.healthScore}%</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Suhu</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">{selectedAsset.temperatureC.toFixed(1)}°C</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Getaran</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">{selectedAsset.vibrationMmS.toFixed(1)}</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Sisa Pakai</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">{selectedAsset.rulDays} hr</p>
                </div>
              </div>

              {/* Key Attributes */}
              <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-xs">
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-slate-500">Lokasi Fasilitas</dt>
                  <dd className="font-medium text-slate-900">{selectedAsset.site}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-slate-500">Area Spesifik</dt>
                  <dd className="font-medium text-slate-900">{selectedAsset.locationDetail}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-slate-500">Koordinat GPS</dt>
                  <dd className="font-mono text-slate-900">{selectedAsset.lat.toFixed(4)}, {selectedAsset.lng.toFixed(4)}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-slate-500">Status Geofence</dt>
                  <dd className={selectedAsset.geofenceStatus === 'Di Luar Zona' ? 'font-medium text-amber-700' : 'font-medium text-emerald-700'}>
                    {selectedAsset.geofenceStatus}
                  </dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-slate-500">Penanggung Jawab</dt>
                  <dd className="font-medium text-slate-900">{selectedAsset.custodian}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-slate-500">Nilai Perolehan</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">{formatCurrencyIDR(selectedAsset.purchaseValue)}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-slate-500">Vendor Terkait</dt>
                  <dd className="font-medium text-slate-900">
                    {vendors.find((v) => v.id === selectedAsset.vendorId)?.name || 'Internal'}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onCreateWorkOrderForAsset(selectedAsset)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0C1A2A] px-4 py-2.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]"
                >
                  <Wrench className="h-4 w-4" /> Buat Work Order
                </button>
                <button
                  type="button"
                  onClick={() => onLocateOnMap(selectedAsset)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <MapPin className="h-4 w-4" /> Lacak di Peta GPS
                </button>
              </div>
              {canDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAsset(selectedAsset.id);
                    onSelectAsset(null);
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Hapus Aset dari Register
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Asset Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Daftarkan Aset Baru"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Registrasi Aset Baru & Label QR/Barcode/RFID</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup form registrasi aset"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{formError}</div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="asset-code-field" className="mb-1 block text-xs font-medium text-slate-700">Kode Aset *</label>
                  <input
                    id="asset-code-field"
                    type="text"
                    required
                    value={assetCode}
                    onChange={(e) => setAssetCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="asset-name-field" className="mb-1 block text-xs font-medium text-slate-700">Nama Aset *</label>
                  <input
                    id="asset-name-field"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Pompa Sirkulasi Sentrifugal P-12"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="asset-cat-field" className="mb-1 block text-xs font-medium text-slate-700">Kategori</label>
                  <select
                    id="asset-cat-field"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Mesin Produksi">Mesin Produksi</option>
                    <option value="Pembangkit & Utilitas">Pembangkit & Utilitas</option>
                    <option value="Material Handling">Material Handling</option>
                    <option value="HVAC & Pendingin">HVAC & Pendingin</option>
                    <option value="IT & Instrumentasi">IT & Instrumentasi</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="asset-crit-field" className="mb-1 block text-xs font-medium text-slate-700">Kritikalitas</label>
                  <select
                    id="asset-crit-field"
                    value={criticality}
                    onChange={(e) => setCriticality(e.target.value as AssetCriticality)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Tinggi">Tinggi</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Rendah">Rendah</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="asset-site-field" className="mb-1 block text-xs font-medium text-slate-700">Lokasi Fasilitas</label>
                  <select
                    id="asset-site-field"
                    value={site}
                    onChange={(e) => setSite(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Plant Karawang Barat">Plant Karawang Barat</option>
                    <option value="Plant Cikarang Timur">Plant Cikarang Timur</option>
                    <option value="Hub Logistik Jakarta Utara">Hub Logistik Jakarta Utara</option>
                    <option value="Depot Surabaya Rungkut">Depot Surabaya Rungkut</option>
                    <option value="Fasilitas Balikpapan">Fasilitas Balikpapan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="asset-detail-field" className="mb-1 block text-xs font-medium text-slate-700">Area / Gedung</label>
                  <input
                    id="asset-detail-field"
                    type="text"
                    value={locationDetail}
                    onChange={(e) => setLocationDetail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="asset-serial-field" className="mb-1 block text-xs font-medium text-slate-700">Nomor Seri OEM</label>
                  <input
                    id="asset-serial-field"
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="Otomatis jika dikosongkan"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="asset-vendor-field" className="mb-1 block text-xs font-medium text-slate-700">Vendor Pemeliharaan</label>
                  <select
                    id="asset-vendor-field"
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
                <div>
                  <label htmlFor="asset-dept-field" className="mb-1 block text-xs font-medium text-slate-700">Departemen</label>
                  <input
                    id="asset-dept-field"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="asset-pic-field" className="mb-1 block text-xs font-medium text-slate-700">Penanggung Jawab (PIC)</label>
                  <input
                    id="asset-pic-field"
                    type="text"
                    value={custodian}
                    onChange={(e) => setCustodian(e.target.value)}
                    placeholder="Nama teknisi / supervisor"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="asset-value-field" className="mb-1 block text-xs font-medium text-slate-700">Nilai Perolehan (Rp)</label>
                  <input
                    id="asset-value-field"
                    type="number"
                    min="0"
                    value={purchaseValue}
                    onChange={(e) => setPurchaseValue(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="asset-lat-field" className="mb-1 block text-xs font-medium text-slate-700">Latitude GPS</label>
                    <input
                      id="asset-lat-field"
                      type="text"
                      value={lat}
                      onChange={(e) => setLat(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="asset-lng-field" className="mb-1 block text-xs font-medium text-slate-700">Longitude GPS</label>
                    <input
                      id="asset-lng-field"
                      type="text"
                      value={lng}
                      onChange={(e) => setLng(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Live QR Code + Barcode + RFID Generation Preview */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="mb-3 text-xs font-medium text-slate-700">
                  Pratinjau Otomatis QR Code, Barcode & Tag RFID EPC
                </p>
                <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="rounded border border-slate-200 bg-white p-1.5">
                      <QrCodeSvg value={previewBarcode} size={64} margin={1} />
                    </div>
                    <div className="rounded border border-slate-200 bg-white px-2 py-1">
                      <BarcodeSvg value={previewBarcode} height={42} width={1.25} />
                    </div>
                  </div>
                  <div className="min-w-0 text-center sm:text-right">
                    <div className="text-xs text-slate-500">Kode EPC Gen2 (96-bit Hex)</div>
                    <div className="mt-1 font-mono text-[11px] font-semibold text-slate-900 break-words sm:whitespace-nowrap">
                      {previewRfid}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]"
                >
                  Simpan & Buat Label
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk / Configurable Print Label Modal */}
      {showPrintModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Cetak Label Aset"
          onClick={() => setShowPrintModal(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Cetak Label Aset (QR Code, Barcode & RFID)
                </h2>
                <p className="text-xs text-slate-500">
                  Pilih jenis label, ukuran cetak, dan aset yang ingin dicetak.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                aria-label="Tutup jendela cetak label"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="no-print flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 px-6 py-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                  {LABEL_FORMAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPrintFormat(opt.value)}
                      className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                        printFormat === opt.value
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                  {LABEL_SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPrintSize(opt.value)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                        printSize === opt.value
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setPrintAssetIds(assets.map((a) => a.id))}
                  className="font-medium text-teal-700 hover:text-teal-800"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => setPrintAssetIds([])}
                  className="font-medium text-slate-600 hover:text-slate-900"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
              {/* Asset Selection List */}
              <div className="no-print max-h-56 overflow-y-auto border-b border-slate-200 divide-y divide-slate-100 lg:col-span-4 lg:max-h-none lg:border-r lg:border-b-0">
                {assets.map((asset) => {
                  const checked = printAssetIds.includes(asset.id);
                  return (
                    <label
                      key={asset.id}
                      className={`flex cursor-pointer items-start gap-3 px-4 py-3 text-xs transition-colors ${
                        checked ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePrintAsset(asset.id)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900">{asset.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{asset.assetCode}</div>
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Printable Label Preview Sheet */}
              <div
                className={`overflow-y-auto bg-slate-100/70 p-5 lg:col-span-8 ${
                  printTargetMode === 'modal' ? 'print-label-sheet' : ''
                }`}
              >
                {selectedPrintAssets.length === 0 ? (
                  <div className="flex h-full min-h-[200px] items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-6 text-center text-xs text-slate-500">
                    Pilih minimal satu aset di daftar samping untuk melihat pratinjau label.
                  </div>
                ) : (
                  <div
                    className={`grid gap-4 ${
                      printSize === 'sm'
                        ? 'grid-cols-2 sm:grid-cols-3'
                        : printSize === 'lg'
                          ? 'grid-cols-1 sm:grid-cols-2'
                          : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                  >
                    {selectedPrintAssets.map((asset) =>
                      renderLabelCard(asset, printFormat, printSize),
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="no-print flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-3.5">
              <span className="text-xs text-slate-600">
                <strong className="font-mono text-slate-900">{selectedPrintAssets.length}</strong> label siap dicetak
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={selectedPrintAssets.length === 0}
                  onClick={() => triggerLabelPrint('modal')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1A2A] px-4 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#13283F] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Printer className="h-3.5 w-3.5" /> Cetak Sekarang
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
