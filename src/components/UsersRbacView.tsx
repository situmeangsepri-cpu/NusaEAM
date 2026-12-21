import { Check, LogIn, LogOut, Minus, Shield } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppUserRecord, UserRole } from '../types/eam';
import { ROLE_LABELS, hasPermission, type PermissionAction } from '../utils/eamLogic';

interface UsersRbacViewProps {
  currentUser: User | null;
  activeRole: UserRole;
  users: AppUserRecord[];
  onSwitchDemoRole: (role: UserRole) => void;
  onUpdateUserRole: (uid: string, role: UserRole) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  authError: string | null;
}

const PERMISSION_ROWS: Array<{ key: PermissionAction; label: string }> = [
  { key: 'view', label: 'Melihat Dashboard, Aset & Laporan' },
  { key: 'create', label: 'Menambah Aset, Vendor & Impor Excel' },
  { key: 'edit', label: 'Mengubah Work Order & Risiko FMEA' },
  { key: 'export', label: 'Ekspor Laporan Excel & PDF' },
  { key: 'configure_alerts', label: 'Mengatur Aturan Notifikasi Email/SMS' },
  { key: 'delete', label: 'Menghapus Aset & Dokumen Permanen' },
  { key: 'manage_users', label: 'Mengelola Peran & Hak Akses Pengguna' },
];

const ROLES: UserRole[] = ['admin', 'manager', 'technician', 'auditor'];

export function UsersRbacView({
  currentUser,
  activeRole,
  users,
  onSwitchDemoRole,
  onUpdateUserRole,
  onSignIn,
  onSignOut,
  authError,
}: UsersRbacViewProps) {
  const canManageUsers = hasPermission(activeRole, 'manage_users');

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">Peran & Izin Akses</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Pengguna & Akses
          </h1>
        </div>
        {currentUser ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 whitespace-nowrap hover:bg-slate-50 sm:self-auto"
          >
            <LogOut className="h-4 w-4" /> Keluar ({currentUser.email})
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#13283F] sm:self-auto"
          >
            <LogIn className="h-4 w-4" /> Masuk dengan Google
          </button>
        )}
      </div>

      {authError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{authError}</div>
      )}

      {/* Active Role Preview Switch */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)] sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Shield className="h-4 w-4 text-teal-700" />
            Peran Anda: {ROLE_LABELS[activeRole]}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {currentUser
              ? `Terautentikasi via Firebase Auth (${currentUser.email}). Sinkronisasi Firestore aktif.`
              : 'Belum masuk akun cloud. Masuk dengan Google untuk menyinkronkan peran dan akses pengguna.'}
          </p>
        </div>
        {!currentUser && (
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onSwitchDemoRole(r)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeRole === r ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ROLE_LABELS[r].split(' ')[0]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* RBAC Matrix */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Daftar Izin per Peran</h2>
          <p className="text-xs text-slate-500">Diterapkan di aplikasi dan dijaga oleh aturan keamanan Firestore</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Hak Akses Fitur</th>
                {ROLES.map((r) => (
                  <th key={r} className="px-4 py-3 text-center whitespace-nowrap">{ROLE_LABELS[r]}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSION_ROWS.map((perm) => (
                <tr key={perm.key}>
                  <td className="px-5 py-3 text-xs font-medium text-slate-800">{perm.label}</td>
                  {ROLES.map((r) => {
                    const allowed = hasPermission(r, perm.key);
                    return (
                      <td key={r} className="px-4 py-3 text-center">
                        {allowed ? (
                          <Check className="mx-auto h-4 w-4 text-emerald-700" aria-label="Diizinkan" />
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-slate-300" aria-label="Tidak diizinkan" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Directory */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Direktori Pengguna ({users.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Nama & Kontak</th>
                <th className="px-4 py-3">Departemen & Lokasi</th>
                <th className="px-4 py-3">Peran RBAC</th>
                <th className="px-5 py-3">Aktivitas Terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900">{u.displayName}</div>
                    <div className="text-xs text-slate-500">{u.email}{u.phone ? ` · ${u.phone}` : ''}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    <div>{u.department}</div>
                    <div className="text-slate-500">{u.site}</div>
                  </td>
                  <td className="px-4 py-3">
                    {canManageUsers ? (
                      <select
                        aria-label={`Ubah peran ${u.displayName}`}
                        value={u.role}
                        onChange={(e) => onUpdateUserRole(u.uid, e.target.value as UserRole)}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs font-medium text-slate-800">{ROLE_LABELS[u.role]}</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-500">{u.lastActive}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
