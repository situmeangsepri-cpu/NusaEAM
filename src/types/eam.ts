export type UserRole = 'admin' | 'manager' | 'technician' | 'auditor';

export type LifecycleStage =
  | 'akuisisi'
  | 'penandaan'
  | 'operasi'
  | 'monitoring'
  | 'pemeliharaan'
  | 'disposal';

export type AssetStatus = 'Aktif' | 'Peringatan' | 'Kritis' | 'Pemeliharaan' | 'Tidak Aktif';

export type AssetCriticality = 'Tinggi' | 'Sedang' | 'Rendah';

export type WorkOrderType = 'PM' | 'CBM' | 'PdM' | 'CM';

export type WorkOrderStatus = 'Terjadwal' | 'Dalam Pengerjaan' | 'Menunggu Suku Cadang' | 'Selesai';

export type SeverityLevel = 'Kritis' | 'Peringatan' | 'Info';

export type NotificationChannel = 'Email' | 'SMS' | 'Email & SMS' | 'Aplikasi';

export interface SensorPoint {
  time: string;
  temperatureC: number;
  vibrationMmS: number;
  pressureBar: number;
  powerKw: number;
}

export interface Asset {
  id: string;
  assetCode: string;
  name: string;
  category: string;
  serialNumber: string;
  barcodeValue: string;
  rfidEpc: string;
  lifecycleStage: LifecycleStage;
  status: AssetStatus;
  criticality: AssetCriticality;
  site: string;
  locationDetail: string;
  department: string;
  custodian: string;
  vendorId: string;
  purchaseDate: string;
  purchaseValue: number;
  usefulLifeYears: number;
  healthScore: number;
  rulDays: number;
  temperatureC: number;
  vibrationMmS: number;
  pressureBar: number;
  powerKw: number;
  lat: number;
  lng: number;
  geofenceStatus: 'Di Dalam Zona' | 'Di Luar Zona';
  lastPing: string;
  imageUrl?: string;
  sensorHistory: SensorPoint[];
}

export interface WorkOrder {
  id: string;
  woCode: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  type: WorkOrderType;
  priority: 'Kritis' | 'Tinggi' | 'Sedang' | 'Rendah';
  status: WorkOrderStatus;
  title: string;
  description: string;
  assignee: string;
  vendorId: string;
  estimatedCost: number;
  actualCost: number;
  downtimeSavedHours: number;
  dueDate: string;
  createdAt: string;
  sparePartsUsed?: SparePartUsage[];
}

export interface SparePartUsage {
  partId: string;
  partCode: string;
  partName: string;
  qty: number;
}

export interface SparePart {
  id: string;
  partCode: string;
  name: string;
  category: string;
  compatibleAssetCategory: string;
  stockQty: number;
  minStock: number;
  unit: string;
  unitCost: number;
  location: string;
  vendorId: string;
  leadTimeDays: number;
  lastRestocked: string;
}

export interface Vendor {
  id: string;
  vendorCode: string;
  name: string;
  category: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  slaCompliance: number;
  avgResponseHours: number;
  activeContracts: number;
  totalSpend: number;
  rating: number;
  status: 'Aktif' | 'Evaluasi' | 'Nonaktif';
}

export interface RiskAssessment {
  id: string;
  riskCode: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  failureMode: string;
  effect: string;
  likelihood: number; // 1-5
  impact: number; // 1-5
  detection: number; // 1-5
  rpn: number; // L * I * D (1-125)
  mitigationPlan: string;
  targetDate: string;
  owner: string;
  status: 'Terbuka' | 'Dalam Mitigasi' | 'Terkendali';
}

export interface NotificationLog {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  severity: SeverityLevel;
  channel: NotificationChannel;
  recipients: string;
  title: string;
  message: string;
  deliveryStatus: 'Terkirim' | 'Simulasi' | 'Tertunda' | 'Gagal';
  acknowledged: boolean;
  createdAt: string;
}

export interface NotificationRuleConfig {
  emailEnabled: boolean;
  smsEnabled: boolean;
  tempThresholdC: number;
  vibrationThresholdMmS: number;
  healthThresholdPct: number;
  emailRecipients: string;
  smsRecipients: string;
}

export interface AppUserRecord {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  role: UserRole;
  department: string;
  site: string;
  active: boolean;
  lastActive: string;
}

export interface AIAnomalyItem {
  assetCode: string;
  assetName: string;
  severity: 'Kritis' | 'Tinggi' | 'Sedang' | 'Rendah';
  metricTriggered: string;
  rootCause: string;
  failureProbabilityPct: number;
  recommendedAction: string;
  estimatedDowntimeSavedHours: number;
}

export interface AIAnomalyReport {
  analyzedAt: string;
  model: string;
  summary: string;
  overallRiskLevel: 'Rendah' | 'Sedang' | 'Tinggi' | 'Kritis';
  estimatedTotalDowntimeSavedHours: number;
  anomalies: AIAnomalyItem[];
}

export interface AIExcelReport {
  analyzedAt: string;
  model: string;
  executiveSummary: string;
  dataQualityScore: number;
  projectedDowntimeReductionPct: number;
  detectedFindings: Array<{
    item: string;
    category: 'Anomali' | 'Risiko' | 'Biaya' | 'Kualitas Data';
    severity: 'Kritis' | 'Tinggi' | 'Sedang' | 'Rendah';
    detail: string;
    recommendation: string;
  }>;
}

export type ActiveView =
  | 'dashboard'
  | 'proses'
  | 'aset'
  | 'pemeliharaan'
  | 'sukucadang'
  | 'iot-ai'
  | 'gps'
  | 'risiko'
  | 'vendor'
  | 'excel'
  | 'notifikasi'
  | 'laporan'
  | 'pengguna';
