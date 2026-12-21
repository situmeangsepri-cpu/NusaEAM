import type { Asset, AssetStatus, UserRole } from '../types/eam';

export interface SensorThresholds {
  tempWarning: number;
  tempCritical: number;
  vibWarning: number;
  vibCritical: number;
  pressureWarning: number;
}

export const DEFAULT_THRESHOLDS: SensorThresholds = {
  tempWarning: 72,
  tempCritical: 85,
  vibWarning: 4.5,
  vibCritical: 7.0,
  pressureWarning: 9.2,
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function calculateHealthScore(
  metrics: { temperatureC: number; vibrationMmS: number; pressureBar: number },
  thresholds: SensorThresholds = DEFAULT_THRESHOLDS,
): number {
  let score = 100;

  if (metrics.temperatureC > thresholds.tempCritical) {
    score -= 28 + Math.min(20, (metrics.temperatureC - thresholds.tempCritical) * 1.8);
  } else if (metrics.temperatureC > thresholds.tempWarning) {
    score -= ((metrics.temperatureC - thresholds.tempWarning) / (thresholds.tempCritical - thresholds.tempWarning)) * 22;
  }

  if (metrics.vibrationMmS > thresholds.vibCritical) {
    score -= 30 + Math.min(25, (metrics.vibrationMmS - thresholds.vibCritical) * 6);
  } else if (metrics.vibrationMmS > thresholds.vibWarning) {
    score -= ((metrics.vibrationMmS - thresholds.vibWarning) / (thresholds.vibCritical - thresholds.vibWarning)) * 24;
  }

  if (metrics.pressureBar > thresholds.pressureWarning) {
    score -= Math.min(18, (metrics.pressureBar - thresholds.pressureWarning) * 6.5);
  }

  return Math.round(clamp(score, 12, 100));
}

export function deriveAssetStatus(healthScore: number, currentStatus: AssetStatus): AssetStatus {
  if (currentStatus === 'Tidak Aktif' || currentStatus === 'Pemeliharaan') {
    return currentStatus;
  }
  if (healthScore < 55) return 'Kritis';
  if (healthScore < 78) return 'Peringatan';
  return 'Aktif';
}

export function estimateRemainingUsefulLife(healthScore: number, criticality: 'Tinggi' | 'Sedang' | 'Rendah'): number {
  const factor = criticality === 'Tinggi' ? 0.85 : criticality === 'Sedang' ? 1.15 : 1.5;
  if (healthScore < 45) return Math.max(2, Math.round(healthScore * 0.16 * factor));
  if (healthScore < 75) return Math.max(7, Math.round((healthScore - 25) * 0.75 * factor));
  return Math.round((healthScore - 15) * 2.2 * factor);
}

export function calculateRpn(likelihood: number, impact: number, detection: number): number {
  const l = clamp(Math.round(likelihood), 1, 5);
  const i = clamp(Math.round(impact), 1, 5);
  const d = clamp(Math.round(detection), 1, 5);
  return l * i * d;
}

export function getRiskBand(rpn: number): 'Kritis' | 'Tinggi' | 'Sedang' | 'Rendah' {
  if (rpn >= 60) return 'Kritis';
  if (rpn >= 36) return 'Tinggi';
  if (rpn >= 18) return 'Sedang';
  return 'Rendah';
}

export function generateBarcodeValue(assetCode: string): string {
  const clean = assetCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let checksum = 0;
  for (let i = 0; i < clean.length; i += 1) {
    checksum = (checksum + clean.charCodeAt(i) * (i + 1)) % 97;
  }
  return `NEAM-${clean}-${String(checksum).padStart(2, '0')}`;
}

export function generateRfidEpc(assetCode: string, sequence = 1): string {
  const header = 'E2801170';
  let hash = 0;
  for (let i = 0; i < assetCode.length; i += 1) {
    hash = ((hash << 5) - hash + assetCode.charCodeAt(i)) >>> 0;
  }
  const bodyHex = hash.toString(16).toUpperCase().padStart(8, '0').slice(0, 8);
  const seqHex = Math.max(1, Math.round(sequence)).toString(16).toUpperCase().padStart(8, '0').slice(0, 8);
  const raw = `${header}${bodyHex}${seqHex}`;
  return `${raw.slice(0, 4)} ${raw.slice(4, 8)} ${raw.slice(8, 12)} ${raw.slice(12, 16)} ${raw.slice(16, 20)} ${raw.slice(20, 24)}`;
}

export function calculateDowntimeReductionPct(reactiveHours: number, predictiveHours: number): number {
  if (reactiveHours <= 0) return 0;
  const saved = reactiveHours - predictiveHours;
  return Math.round(clamp((saved / reactiveHours) * 100, 0, 100) * 10) / 10;
}

export function formatCurrencyIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactIDR(amount: number): string {
  if (amount >= 1_000_000_000) return `Rp ${(amount / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  if (amount >= 1_000_000) return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  return formatCurrencyIDR(amount);
}

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'export' | 'manage_users' | 'configure_alerts';

const ROLE_MATRIX: Record<UserRole, PermissionAction[]> = {
  admin: ['view', 'create', 'edit', 'delete', 'export', 'manage_users', 'configure_alerts'],
  manager: ['view', 'create', 'edit', 'export', 'configure_alerts'],
  technician: ['view', 'create', 'edit'],
  auditor: ['view', 'export'],
};

export function hasPermission(role: UserRole, action: PermissionAction): boolean {
  return ROLE_MATRIX[role].includes(action);
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator EAM',
  manager: 'Manajer Pemeliharaan',
  technician: 'Teknisi Lapangan',
  auditor: 'Auditor / Viewer',
};

export function mapExcelRowToAsset(
  row: Record<string, unknown>,
  index: number,
): Partial<Asset> | null {
  const getString = (...keys: string[]): string => {
    for (const k of keys) {
      const foundKey = Object.keys(row).find((rk) => rk.trim().toLowerCase() === k.toLowerCase());
      if (foundKey && row[foundKey] !== undefined && row[foundKey] !== null && String(row[foundKey]).trim() !== '') {
        return String(row[foundKey]).trim();
      }
    }
    return '';
  };

  const getNumber = (fallback: number, ...keys: string[]): number => {
    const raw = getString(...keys).replace(/[^\d.,-]/g, '');
    if (!raw) return fallback;
    const normalized = raw.includes(',') && !raw.includes('.') ? raw.replace(',', '.') : raw.replace(/,/g, '');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const name = getString('name', 'nama', 'nama aset', 'asset name', 'equipment');
  if (!name) return null;

  const rawCode = getString('assetCode', 'kode', 'kode aset', 'asset code', 'id');
  const assetCode = (rawCode || `AST-XLS-${String(index + 1).padStart(3, '0')}`)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '-');
  const temperatureC = getNumber(62, 'temperatureC', 'suhu', 'temperature', 'temp');
  const vibrationMmS = getNumber(2.8, 'vibrationMmS', 'getaran', 'vibration', 'vib');
  const pressureBar = getNumber(6.8, 'pressureBar', 'tekanan', 'pressure');
  const powerKw = getNumber(45, 'powerKw', 'daya', 'power');
  const healthScore = calculateHealthScore({ temperatureC, vibrationMmS, pressureBar });
  const criticalityRaw = getString('criticality', 'kritikalitas');
  const criticality: 'Tinggi' | 'Sedang' | 'Rendah' =
    criticalityRaw.toLowerCase().includes('tinggi') || criticalityRaw.toLowerCase() === 'high'
      ? 'Tinggi'
      : criticalityRaw.toLowerCase().includes('rendah') || criticalityRaw.toLowerCase() === 'low'
        ? 'Rendah'
        : 'Sedang';

  return {
    assetCode,
    name,
    category: getString('category', 'kategori') || 'Mesin Produksi',
    serialNumber: getString('serialNumber', 'serial', 'no seri') || `SN-${Date.now().toString().slice(-5)}-${index}`,
    barcodeValue: generateBarcodeValue(assetCode),
    rfidEpc: generateRfidEpc(assetCode, index + 100),
    lifecycleStage: 'operasi',
    status: deriveAssetStatus(healthScore, 'Aktif'),
    criticality,
    site: getString('site', 'lokasi', 'plant', 'cabang') || 'Plant Karawang Barat',
    locationDetail: getString('locationDetail', 'area', 'gedung', 'ruang') || 'Line Produksi Umum',
    department: getString('department', 'departemen', 'divisi') || 'Operasional',
    custodian: getString('custodian', 'pic', 'penanggung jawab') || 'Tim Pemeliharaan',
    purchaseValue: getNumber(250_000_000, 'purchaseValue', 'nilai', 'harga', 'value'),
    healthScore,
    rulDays: estimateRemainingUsefulLife(healthScore, criticality),
    temperatureC,
    vibrationMmS,
    pressureBar,
    powerKw,
    lat: getNumber(-6.3227, 'lat', 'latitude'),
    lng: getNumber(107.2896, 'lng', 'longitude'),
  };
}
