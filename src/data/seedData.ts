import type {
  AppUserRecord,
  Asset,
  NotificationLog,
  NotificationRuleConfig,
  RiskAssessment,
  SparePart,
  Vendor,
  WorkOrder,
} from '../types/eam';

export const HERO_PLANT_IMAGE = '/src/assets/images/hero_smart_plant_1797858940808.jpg';
export const TURBINE_ASSET_IMAGE = '/src/assets/images/asset_industrial_turbine_1797858945106.jpg';
export const FORKLIFT_ASSET_IMAGE = '/src/assets/images/asset_fleet_forklift_1797858943462.jpg';
export const LEAD_AVATAR_IMAGE = '/src/assets/images/avatar_engineer_lead_1797858944674.jpg';

export const INITIAL_VENDORS: Vendor[] = [];

export const INITIAL_ASSETS: Asset[] = [];

export const INITIAL_WORK_ORDERS: WorkOrder[] = [];

export const INITIAL_SPARE_PARTS: SparePart[] = [];

export const INITIAL_RISKS: RiskAssessment[] = [];

export const INITIAL_NOTIFICATIONS: NotificationLog[] = [];

export const INITIAL_NOTIFICATION_RULES: NotificationRuleConfig = {
  emailEnabled: true,
  smsEnabled: false,
  tempThresholdC: 85,
  vibrationThresholdMmS: 7.0,
  healthThresholdPct: 55,
  emailRecipients: '',
  smsRecipients: '',
};

export const INITIAL_USERS: AppUserRecord[] = [
  {
    uid: 'usr-admin-01',
    displayName: 'Sepri Situmeang',
    email: 'situmeangsepri@gmail.com',
    phone: '',
    role: 'admin',
    department: 'Operasional Pusat',
    site: 'Kantor Pusat',
    active: true,
    lastActive: 'Akun Administrator',
  },
];

export const DOWNTIME_COMPARISON_SERIES: Array<{ month: string; reaktif: number; prediktif: number }> = [];

export const MAINTENANCE_COST_SERIES: Array<{
  month: string;
  pm: number;
  cbm: number;
  pdm: number;
  cm: number;
}> = [];
