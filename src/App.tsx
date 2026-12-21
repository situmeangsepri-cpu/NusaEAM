import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Activity,
  BarChart3,
  Bell,
  Box,
  Building2,
  FileSpreadsheet,
  GitBranch,
  LayoutDashboard,
  LogIn,
  MapPin,
  Menu,
  Package,
  ScanBarcode,
  ShieldAlert,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  INITIAL_ASSETS,
  INITIAL_NOTIFICATION_RULES,
  INITIAL_NOTIFICATIONS,
  INITIAL_RISKS,
  INITIAL_SPARE_PARTS,
  INITIAL_USERS,
  INITIAL_VENDORS,
  INITIAL_WORK_ORDERS,
} from './data/seedData';
import type {
  ActiveView,
  AppUserRecord,
  Asset,
  LifecycleStage,
  NotificationLog,
  NotificationRuleConfig,
  RiskAssessment,
  SparePart,
  UserRole,
  Vendor,
  WorkOrder,
  WorkOrderStatus,
} from './types/eam';
import { ROLE_LABELS } from './utils/eamLogic';
import { auth, googleProvider, testFirestoreConnection } from './lib/firebase';
import { DashboardView } from './components/DashboardView';
import { ProcessView } from './components/ProcessView';
import { AssetRegisterView } from './components/AssetRegisterView';
import { MaintenanceView } from './components/MaintenanceView';
import { SparePartsView } from './components/SparePartsView';
import { IotAiView } from './components/IotAiView';
import { GpsTrackingView } from './components/GpsTrackingView';
import { RiskManagementView } from './components/RiskManagementView';
import { VendorsView } from './components/VendorsView';
import { ExcelUploadView } from './components/ExcelUploadView';
import { NotificationsView } from './components/NotificationsView';
import { ReportsView } from './components/ReportsView';
import { UsersRbacView } from './components/UsersRbacView';
import { ScannerModal } from './components/ScannerModal';

const STORAGE_KEY = 'nusaeam_prod_v1';
const LEGACY_STORAGE_KEYS = ['nusaeam_state_v1', 'nusaeam_state_v2'];

interface NavItem {
  id: ActiveView;
  label: string;
  icon: typeof LayoutDashboard;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Utama' },
  { id: 'proses', label: 'Alur Pengelolaan', icon: GitBranch, group: 'Utama' },
  { id: 'aset', label: 'Daftar Aset', icon: Box, group: 'Operasional' },
  { id: 'pemeliharaan', label: 'Work Order', icon: Wrench, group: 'Operasional' },
  { id: 'sukucadang', label: 'Suku Cadang', icon: Package, group: 'Operasional' },
  { id: 'iot-ai', label: 'Sensor & Anomali', icon: Activity, group: 'Operasional' },
  { id: 'gps', label: 'Lokasi GPS', icon: MapPin, group: 'Operasional' },
  { id: 'risiko', label: 'Risiko', icon: ShieldAlert, group: 'Risiko & Vendor' },
  { id: 'vendor', label: 'Vendor', icon: Building2, group: 'Risiko & Vendor' },
  { id: 'excel', label: 'Impor Excel', icon: FileSpreadsheet, group: 'Data & Laporan' },
  { id: 'laporan', label: 'Laporan', icon: BarChart3, group: 'Data & Laporan' },
  { id: 'notifikasi', label: 'Notifikasi', icon: Bell, group: 'Sistem' },
  { id: 'pengguna', label: 'Pengguna & Akses', icon: Users, group: 'Sistem' },
];

const VIEW_TITLES: Record<ActiveView, string> = {
  dashboard: 'Dashboard',
  proses: 'Alur Pengelolaan Aset',
  aset: 'Daftar Aset',
  pemeliharaan: 'Jadwal & Work Order',
  sukucadang: 'Suku Cadang (Spare Part)',
  'iot-ai': 'Sensor IoT & Cek Anomali',
  gps: 'Lokasi Aset (GPS)',
  risiko: 'Risiko Kerusakan (FMEA)',
  vendor: 'Vendor & Kontrak',
  excel: 'Impor Data Excel',
  notifikasi: 'Notifikasi Email & SMS',
  laporan: 'Laporan Berkala',
  pengguna: 'Pengguna & Akses',
};

function loadInitialState() {
  try {
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(legacyKey);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        assets: Array.isArray(parsed.assets) ? (parsed.assets as Asset[]) : INITIAL_ASSETS,
        workOrders: Array.isArray(parsed.workOrders) ? (parsed.workOrders as WorkOrder[]) : INITIAL_WORK_ORDERS,
        spareParts: Array.isArray(parsed.spareParts) ? (parsed.spareParts as SparePart[]) : INITIAL_SPARE_PARTS,
        vendors: Array.isArray(parsed.vendors) ? (parsed.vendors as Vendor[]) : INITIAL_VENDORS,
        risks: Array.isArray(parsed.risks) ? (parsed.risks as RiskAssessment[]) : INITIAL_RISKS,
        notifications: Array.isArray(parsed.notifications) ? (parsed.notifications as NotificationLog[]) : INITIAL_NOTIFICATIONS,
        rules: (parsed.rules as NotificationRuleConfig) || INITIAL_NOTIFICATION_RULES,
        users: Array.isArray(parsed.users) && parsed.users.length ? (parsed.users as AppUserRecord[]) : INITIAL_USERS,
      };
    }
  } catch {
    // ignore corrupted localStorage cleanly
  }
  return {
    assets: INITIAL_ASSETS,
    workOrders: INITIAL_WORK_ORDERS,
    spareParts: INITIAL_SPARE_PARTS,
    vendors: INITIAL_VENDORS,
    risks: INITIAL_RISKS,
    notifications: INITIAL_NOTIFICATIONS,
    rules: INITIAL_NOTIFICATION_RULES,
    users: INITIAL_USERS,
  };
}

export default function App() {
  const [initial] = useState(loadInitialState);
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [assets, setAssets] = useState<Asset[]>(initial.assets);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>(initial.workOrders);
  const [spareParts, setSpareParts] = useState<SparePart[]>(initial.spareParts);
  const [vendors, setVendors] = useState<Vendor[]>(initial.vendors);
  const [risks, setRisks] = useState<RiskAssessment[]>(initial.risks);
  const [notifications, setNotifications] = useState<NotificationLog[]>(initial.notifications);
  const [rules, setRules] = useState<NotificationRuleConfig>(initial.rules);
  const [users, setUsers] = useState<AppUserRecord[]>(initial.users);

  const [stageFilter, setStageFilter] = useState<LifecycleStage | 'semua'>('semua');
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [presetWoAssetId, setPresetWoAssetId] = useState<string | null>(null);
  const [focusMapAssetId, setFocusMapAssetId] = useState<string | null>(null);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('admin');
  const [authError, setAuthError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  // Boot Firestore connection check & Auth state
  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user) {
        setActiveRole(user.email === 'situmeangsepri@gmail.com' ? 'admin' : 'manager');
      }
    });
    return unsub;
  }, []);

  // Google Maps Platform quota-exceeded event listener
  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Persist workspace state cleanly to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ assets, workOrders, spareParts, vendors, risks, notifications, rules, users }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [assets, workOrders, spareParts, vendors, risks, notifications, rules, users]);

  const unreadAlerts = notifications.filter((n) => !n.acknowledged).length;
  const lowStockPartsCount = spareParts.filter((p) => p.stockQty <= p.minStock).length;

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Berhasil masuk dengan akun Google.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      showToast('Sesi akun telah keluar.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal keluar dari akun.');
    }
  };

  const handleNavigate = (view: ActiveView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const handleTriggerAlert = async (
    asset: Asset,
    title: string,
    message: string,
    severity: 'Kritis' | 'Peringatan',
  ) => {
    const channels: Array<'Email' | 'SMS'> = [];
    if (rules.emailEnabled) channels.push('Email');
    if (rules.smsEnabled) channels.push('SMS');
    if (channels.length === 0) channels.push('Email');
    const emailRecipients = rules.emailRecipients.split(',').map((s) => s.trim()).filter((s) => s.includes('@'));
    const smsRecipients = rules.smsRecipients.split(',').map((s) => s.trim()).filter((s) => s.length >= 8);

    try {
      const res = await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetCode: asset.assetCode,
          assetName: asset.name,
          severity,
          channels,
          emailRecipients,
          smsRecipients,
          title,
          message,
        }),
      });
      const data = await res.json();
      const newLog: NotificationLog = {
        id: data.dispatchId || `ntf-${Date.now()}`,
        assetId: asset.id,
        assetCode: asset.assetCode,
        assetName: asset.name,
        severity,
        channel: channels.length === 2 ? 'Email & SMS' : channels[0],
        recipients: [...emailRecipients, ...smsRecipients].join(', '),
        title,
        message,
        deliveryStatus: data.overallStatus === 'Terkirim' ? 'Terkirim' : 'Simulasi',
        acknowledged: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [newLog, ...prev]);
      showToast(`Notifikasi ${newLog.channel} dicatat (${newLog.deliveryStatus}).`);
    } catch {
      showToast('Gagal mengirim notifikasi ke server.');
    }
  };

  const handleCreateWoForAsset = (asset: Asset) => {
    setPresetWoAssetId(asset.id);
    setSelectedAsset(null);
    setActiveView('pemeliharaan');
  };

  const handleLocateOnMap = (asset: Asset) => {
    setFocusMapAssetId(asset.id);
    setSelectedAsset(null);
    setActiveView('gps');
  };

  const handleUpdateWorkOrderStatus = (id: string, status: WorkOrderStatus) => {
    setWorkOrders((prev) => prev.map((w) => (w.id === id ? { ...w, status } : w)));
    showToast(`Status Work Order diperbarui ke ${status}.`);
  };

  const navGroups = ['Utama', 'Operasional', 'Risiko & Vendor', 'Data & Laporan', 'Sistem'];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#0C1A2A] text-slate-300">
      <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-5">
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="inline-flex items-center gap-2.5 text-left whitespace-nowrap group"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs transition-colors group-hover:bg-teal-500">
            <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
              <path
                d="M12 3L4 7.5v9L12 21l8-4.5v-9L12 3z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M12 12l8-4.5M12 12v9M12 12L4 7.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white">NusaEAM</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Tutup menu navigasi"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navigasi Utama">
        {navGroups.map((group) => (
          <div key={group} className="mb-5 last:mb-0">
            <p className="mb-1.5 px-3 text-[11px] font-medium tracking-wide text-slate-400/80">{group}</p>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#16324A] text-white shadow-[inset_0_0_0_1px_rgba(45,212,191,0.22)]'
                        : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-teal-400' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'sukucadang' && lowStockPartsCount > 0 && (
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums ${
                          active ? 'text-amber-300' : 'text-amber-400'
                        }`}
                      >
                        {lowStockPartsCount}
                      </span>
                    )}
                    {item.id === 'notifikasi' && unreadAlerts > 0 && (
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums ${
                          active ? 'text-teal-300' : 'text-rose-400'
                        }`}
                      >
                        {unreadAlerts}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.08] p-3.5">
        <button
          type="button"
          onClick={() => handleNavigate('pengguna')}
          className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-white/[0.06]"
        >
          {currentUser?.photoURL ? (
            <img
              src={currentUser.photoURL}
              alt="Foto profil pengguna"
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
            />
          ) : currentUser ? (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-teal-700/80 font-mono text-xs font-semibold text-white">
              {(currentUser.displayName || currentUser.email || 'U').slice(0, 2).toUpperCase()}
            </span>
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-teal-300">
              <LogIn className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-white">
              {currentUser?.displayName || 'Belum Masuk'}
            </div>
            <div className="truncate text-[11px] text-slate-400">
              {currentUser ? ROLE_LABELS[activeRole] : 'Masuk dengan Google'}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F2F4F7] text-[#0F172A]">
      {mapsQuotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-xs md:text-sm">
          <span>
            Kuota Google Maps Platform tercapai. Jika Anda pemilik aplikasi, kunjungi{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              situs pengembang Google Maps
            </a>{' '}
            untuk petunjuk memperbarui akun Anda.
          </span>
        </div>
      )}

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
          {renderSidebarContent()}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]" onClick={() => setMobileMenuOpen(false)} />
            <aside className="relative z-10 h-full w-64 max-w-[82vw] shadow-2xl">
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0 truncate text-sm">
                <span className="hidden text-slate-400 sm:inline">NusaEAM / </span>
                <span className="font-display font-semibold text-slate-900">{VIEW_TITLES[activeView]}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 whitespace-nowrap shadow-[0_1px_2px_rgba(12,26,42,0.04)] transition-colors hover:border-teal-600/40 hover:bg-teal-50/40 hover:text-teal-800"
              >
                <ScanBarcode className="h-4 w-4 text-teal-700" />
                <span className="hidden sm:inline">Pindai Barcode</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('notifikasi')}
                aria-label={`Notifikasi (${unreadAlerts} belum dibaca)`}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-700 shadow-[0_1px_2px_rgba(12,26,42,0.04)] transition-colors hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {unreadAlerts > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-bold text-white">
                    {unreadAlerts}
                  </span>
                )}
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
            {activeView === 'dashboard' && (
              <DashboardView
                assets={assets}
                workOrders={workOrders}
                vendors={vendors}
                risks={risks}
                notifications={notifications}
                onNavigate={handleNavigate}
                onOpenScanner={() => setScannerOpen(true)}
                onSelectAsset={(asset) => {
                  setSelectedAsset(asset);
                  setActiveView('aset');
                }}
              />
            )}

            {activeView === 'proses' && (
              <ProcessView
                assets={assets}
                workOrders={workOrders}
                risks={risks}
                vendors={vendors}
                notifications={notifications}
                onNavigate={handleNavigate}
                onFilterAssetsByStage={(stage) => {
                  setStageFilter(stage);
                  setActiveView('aset');
                }}
              />
            )}

            {activeView === 'aset' && (
              <AssetRegisterView
                assets={assets}
                vendors={vendors}
                userRole={activeRole}
                stageFilter={stageFilter}
                selectedAsset={selectedAsset}
                onSelectAsset={setSelectedAsset}
                onClearStageFilter={() => setStageFilter('semua')}
                onAddAsset={(asset) => {
                  setAssets((prev) => [asset, ...prev]);
                  showToast(`Aset ${asset.assetCode} berhasil didaftarkan.`);
                }}
                onDeleteAsset={(id) => {
                  setAssets((prev) => prev.filter((a) => a.id !== id));
                  showToast('Aset dihapus dari register.');
                }}
                onOpenScanner={() => setScannerOpen(true)}
                onCreateWorkOrderForAsset={handleCreateWoForAsset}
                onLocateOnMap={handleLocateOnMap}
              />
            )}

            {activeView === 'pemeliharaan' && (
              <MaintenanceView
                assets={assets}
                workOrders={workOrders}
                vendors={vendors}
                spareParts={spareParts}
                userRole={activeRole}
                presetAssetId={presetWoAssetId}
                onClearPresetAsset={() => setPresetWoAssetId(null)}
                onAddWorkOrder={(wo) => {
                  setWorkOrders((prev) => [wo, ...prev]);
                  showToast(`Work Order ${wo.woCode} berhasil dibuat.`);
                }}
                onUpdateWorkOrderStatus={handleUpdateWorkOrderStatus}
                onConsumeSparePart={(partId, qty) => {
                  setSpareParts((prev) =>
                    prev.map((p) =>
                      p.id === partId ? { ...p, stockQty: Math.max(0, p.stockQty - qty) } : p,
                    ),
                  );
                }}
              />
            )}

            {activeView === 'sukucadang' && (
              <SparePartsView
                spareParts={spareParts}
                vendors={vendors}
                workOrders={workOrders}
                userRole={activeRole}
                onAddSparePart={(part) => {
                  setSpareParts((prev) => [part, ...prev]);
                  showToast(`Suku cadang ${part.partCode} berhasil ditambahkan.`);
                }}
                onAdjustStock={(id, delta) => {
                  setSpareParts((prev) =>
                    prev.map((p) =>
                      p.id === id
                        ? {
                            ...p,
                            stockQty: Math.max(0, p.stockQty + delta),
                            lastRestocked:
                              delta > 0 ? new Date().toISOString().slice(0, 10) : p.lastRestocked,
                          }
                        : p,
                    ),
                  );
                  showToast(delta > 0 ? 'Stok suku cadang ditambah.' : 'Stok suku cadang dikurangi.');
                }}
              />
            )}

            {activeView === 'iot-ai' && (
              <IotAiView
                assets={assets}
                onNavigate={handleNavigate}
                onEscalateToWorkOrder={handleCreateWoForAsset}
                onTriggerAlert={handleTriggerAlert}
              />
            )}

            {activeView === 'gps' && (
              <GpsTrackingView
                assets={assets}
                focusAssetId={focusMapAssetId}
                onSelectAsset={(asset) => {
                  setSelectedAsset(asset);
                  setActiveView('aset');
                }}
                onCreateWorkOrder={handleCreateWoForAsset}
              />
            )}

            {activeView === 'risiko' && (
              <RiskManagementView
                assets={assets}
                risks={risks}
                userRole={activeRole}
                onAddRisk={(risk) => {
                  setRisks((prev) => [risk, ...prev]);
                  showToast(`Risiko ${risk.riskCode} berhasil ditambahkan.`);
                }}
                onUpdateRiskStatus={(id, status) => {
                  setRisks((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
                  showToast(`Status risiko diperbarui ke ${status}.`);
                }}
                onEscalateToWorkOrder={handleCreateWoForAsset}
              />
            )}

            {activeView === 'vendor' && (
              <VendorsView
                vendors={vendors}
                assets={assets}
                userRole={activeRole}
                onAddVendor={(vendor) => {
                  setVendors((prev) => [vendor, ...prev]);
                  showToast(`Vendor ${vendor.name} berhasil ditambahkan.`);
                }}
              />
            )}

            {activeView === 'excel' && (
              <ExcelUploadView
                userRole={activeRole}
                onImportAssets={(imported) => {
                  setAssets((prev) => [...imported, ...prev]);
                  showToast(`${imported.length} aset diimpor dari Excel.`);
                }}
              />
            )}

            {activeView === 'notifikasi' && (
              <NotificationsView
                assets={assets}
                notifications={notifications}
                rules={rules}
                userRole={activeRole}
                onUpdateRules={setRules}
                onAcknowledge={(id) => {
                  setNotifications((prev) =>
                    prev.map((n) => (n.id === id ? { ...n, acknowledged: true } : n)),
                  );
                }}
                onDispatchNotification={(log) => {
                  setNotifications((prev) => [log, ...prev]);
                }}
              />
            )}

            {activeView === 'laporan' && (
              <ReportsView
                assets={assets}
                workOrders={workOrders}
                spareParts={spareParts}
                vendors={vendors}
                risks={risks}
              />
            )}

            {activeView === 'pengguna' && (
              <UsersRbacView
                currentUser={currentUser}
                activeRole={activeRole}
                users={users}
                onSwitchDemoRole={(role) => {
                  setActiveRole(role);
                  showToast(`Pratinjau peran beralih ke ${ROLE_LABELS[role]}.`);
                }}
                onUpdateUserRole={(uid, role) => {
                  setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, role } : u)));
                  showToast(`Peran pengguna diperbarui ke ${ROLE_LABELS[role]}.`);
                }}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                authError={authError}
              />
            )}
          </main>
        </div>
      </div>

      {/* Scanner Modal */}
      <ScannerModal
        open={scannerOpen}
        assets={assets}
        onClose={() => setScannerOpen(false)}
        onAssetFound={(asset) => {
          setSelectedAsset(asset);
          setActiveView('aset');
          showToast(`Aset ditemukan: ${asset.assetCode}`);
        }}
      />

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
