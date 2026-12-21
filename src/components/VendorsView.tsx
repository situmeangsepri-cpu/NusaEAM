import { useState } from 'react';
import { Plus, Star, X } from 'lucide-react';
import type { Asset, UserRole, Vendor } from '../types/eam';
import { formatCompactIDR, hasPermission } from '../utils/eamLogic';

interface VendorsViewProps {
  vendors: Vendor[];
  assets: Asset[];
  userRole: UserRole;
  onAddVendor: (vendor: Vendor) => void;
}

export function VendorsView({ vendors, assets, userRole, onAddVendor }: VendorsViewProps) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Turbin & Kompresor');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Jakarta');
  const [slaCompliance, setSlaCompliance] = useState('95');

  const canManage = hasPermission(userRole, 'create');
  const avgSla = vendors.length
    ? (vendors.reduce((acc, v) => acc + v.slaCompliance, 0) / vendors.length).toFixed(1)
    : '0';
  const totalSpend = vendors.reduce((acc, v) => acc + v.totalSpend, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddVendor({
      id: `vnd-${Date.now()}`,
      vendorCode: `VND-2026-${String(vendors.length + 1).padStart(3, '0')}`,
      name: name.trim(),
      category,
      contactName: contactName.trim() || '-',
      email: email.trim() || '-',
      phone: phone.trim() || '-',
      city: city.trim() || '-',
      slaCompliance: Math.min(100, Math.max(0, Number(slaCompliance) || 90)),
      avgResponseHours: 0,
      activeContracts: 1,
      totalSpend: 0,
      rating: 5.0,
      status: 'Aktif',
    });
    setName('');
    setContactName('');
    setEmail('');
    setPhone('');
    setShowModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">Daftar Rekanan & Kontrak Servis</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">Vendor & Kontrak</h1>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#13283F] sm:self-auto"
          >
            <Plus className="h-4 w-4" /> Tambah Vendor
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] p-4">
          <p className="text-xs text-slate-500">Total Vendor Terdaftar</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{vendors.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] p-4">
          <p className="text-xs text-slate-500">Rata-Rata Kepatuhan SLA</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">{avgSla}%</p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] p-4">
          <p className="text-xs text-slate-500">Total Nilai Kontrak</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{formatCompactIDR(totalSpend)}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Vendor & Kategori</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3 text-right">Aset Tertaut</th>
                <th className="px-4 py-3 text-right">Kepatuhan SLA</th>
                <th className="px-4 py-3 text-right">Waktu Respon</th>
                <th className="px-4 py-3 text-right">Nilai Belanja</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vendors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-sm text-slate-500">
                    Belum ada mitra vendor terdaftar. Klik "Tambah Vendor" untuk mencatat rekanan dan SLA servis.
                  </td>
                </tr>
              ) : (
                vendors.map((vendor) => {
                const assetCount = assets.filter((a) => a.vendorId === vendor.id).length;
                return (
                  <tr key={vendor.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{vendor.name}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">{vendor.vendorCode}</span> · {vendor.category} · {vendor.city}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-medium text-slate-800">{vendor.contactName}</div>
                      <div className="text-slate-500">{vendor.email} · {vendor.phone}</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                      {assetCount} unit
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums">
                      <span className={vendor.slaCompliance >= 93 ? 'text-emerald-700' : 'text-amber-700'}>
                        {vendor.slaCompliance.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {vendor.avgResponseHours.toFixed(1)} jam
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                      <div>{formatCompactIDR(vendor.totalSpend)}</div>
                      <div className="mt-0.5 inline-flex items-center justify-end gap-0.5 text-[11px] text-slate-500">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {vendor.rating.toFixed(1)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium">
                      <span className={vendor.status === 'Aktif' ? 'text-emerald-700' : vendor.status === 'Evaluasi' ? 'text-amber-700' : 'text-slate-500'}>
                        {vendor.status}
                      </span>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Vendor Baru"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Tambah Mitra Vendor</h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Tutup form vendor" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div>
                <label htmlFor="vnd-name" className="mb-1 block text-xs font-medium text-slate-700">Nama Perusahaan *</label>
                <input id="vnd-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vnd-cat" className="mb-1 block text-xs font-medium text-slate-700">Spesialisasi</label>
                  <input id="vnd-cat" type="text" value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="vnd-city" className="mb-1 block text-xs font-medium text-slate-700">Kota</label>
                  <input id="vnd-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vnd-contact" className="mb-1 block text-xs font-medium text-slate-700">Nama PIC</label>
                  <input id="vnd-contact" type="text" value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="vnd-sla" className="mb-1 block text-xs font-medium text-slate-700">Target SLA (%)</label>
                  <input id="vnd-sla" type="number" min={0} max={100} value={slaCompliance} onChange={(e) => setSlaCompliance(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
                </div>
              </div>
              <div>
                <label htmlFor="vnd-email" className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                <input id="vnd-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label htmlFor="vnd-phone" className="mb-1 block text-xs font-medium text-slate-700">Telepon</label>
                <input id="vnd-phone" type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Batal
                </button>
                <button type="submit" className="rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]">
                  Simpan Vendor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
