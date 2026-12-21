import { useState } from 'react';
import { Check, Loader2, Mail, MessageSquare, Send } from 'lucide-react';
import type { Asset, NotificationLog, NotificationRuleConfig, UserRole } from '../types/eam';
import { hasPermission } from '../utils/eamLogic';

interface NotificationsViewProps {
  assets: Asset[];
  notifications: NotificationLog[];
  rules: NotificationRuleConfig;
  userRole: UserRole;
  onUpdateRules: (rules: NotificationRuleConfig) => void;
  onAcknowledge: (id: string) => void;
  onDispatchNotification: (log: NotificationLog) => void;
}

export function NotificationsView({
  assets,
  notifications,
  rules,
  userRole,
  onUpdateRules,
  onAcknowledge,
  onDispatchNotification,
}: NotificationsViewProps) {
  const [draftRules, setDraftRules] = useState(rules);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [testAssetId, setTestAssetId] = useState(assets[0]?.id ?? '');
  const [dispatching, setDispatching] = useState(false);
  const [dispatchFeedback, setDispatchFeedback] = useState<string | null>(null);

  const canConfigure = hasPermission(userRole, 'configure_alerts');

  const handleSaveRules = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateRules(draftRules);
    setSavedMsg('Aturan notifikasi otomatis Email & SMS berhasil disimpan.');
    setTimeout(() => setSavedMsg(null), 4000);
  };

  const handleSendTestAlert = async () => {
    const asset = assets.find((a) => a.id === testAssetId) ?? assets[0];
    if (!asset) return;
    setDispatching(true);
    setDispatchFeedback(null);

    const channels: Array<'Email' | 'SMS'> = [];
    if (draftRules.emailEnabled) channels.push('Email');
    if (draftRules.smsEnabled) channels.push('SMS');
    if (channels.length === 0) {
      setDispatchFeedback('Aktifkan minimal satu kanal (Email atau SMS) terlebih dahulu.');
      setDispatching(false);
      return;
    }

    const emailList = draftRules.emailRecipients
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.includes('@'));
    const smsList = draftRules.smsRecipients
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 8);

    const title = `Peringatan Kritis Anomali pada ${asset.assetCode}`;
    const message = `Suhu ${asset.temperatureC.toFixed(1)}°C, Getaran ${asset.vibrationMmS.toFixed(2)} mm/s RMS, Skor Kesehatan ${asset.healthScore}%.`;

    try {
      const response = await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetCode: asset.assetCode,
          assetName: asset.name,
          severity: 'Kritis',
          channels,
          emailRecipients: emailList,
          smsRecipients: smsList,
          title,
          message,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal mengirim notifikasi.');

      onDispatchNotification({
        id: data.dispatchId || `ntf-${Date.now()}`,
        assetId: asset.id,
        assetCode: asset.assetCode,
        assetName: asset.name,
        severity: 'Kritis',
        channel: channels.length === 2 ? 'Email & SMS' : channels[0],
        recipients: [...emailList, ...smsList].join(', ') || 'Tidak ada penerima',
        title,
        message,
        deliveryStatus: data.overallStatus === 'Terkirim' ? 'Terkirim' : 'Simulasi',
        acknowledged: false,
        createdAt: data.timestamp || new Date().toISOString(),
      });

      setDispatchFeedback(
        data.overallStatus === 'Terkirim'
          ? 'Notifikasi berhasil dikirim melalui gateway Email/SMS.'
          : 'Notifikasi tercatat di riwayat sistem (gateway SMTP/SMS server belum dikonfigurasi untuk pengiriman eksternal).',
      );
    } catch (err) {
      setDispatchFeedback(err instanceof Error ? err.message : 'Gagal menghubungi endpoint notifikasi.');
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">Peringatan Email & SMS</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Notifikasi
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        {/* Rule Config */}
        <form
          onSubmit={handleSaveRules}
          className="space-y-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,42,0.04)] xl:col-span-2"
        >
          <h2 className="text-base font-semibold text-slate-900">Aturan Peringatan</h2>
          <p className="text-xs text-slate-500">
            Kirim Email atau SMS otomatis saat suhu, getaran, atau kondisi mesin melewati batas.
          </p>

          <div className="space-y-2.5 border-y border-slate-100 py-3">
            <label className="flex items-center justify-between text-sm text-slate-800">
              <span className="inline-flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-500" /> Notifikasi Email
              </span>
              <input
                type="checkbox"
                disabled={!canConfigure}
                checked={draftRules.emailEnabled}
                onChange={(e) => setDraftRules({ ...draftRules, emailEnabled: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700"
              />
            </label>
            <label className="flex items-center justify-between text-sm text-slate-800">
              <span className="inline-flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-slate-500" /> Notifikasi SMS
              </span>
              <input
                type="checkbox"
                disabled={!canConfigure}
                checked={draftRules.smsEnabled}
                onChange={(e) => setDraftRules({ ...draftRules, smsEnabled: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="rule-temp" className="mb-1 block text-[11px] font-medium text-slate-600">Suhu (°C)</label>
              <input id="rule-temp" type="number" disabled={!canConfigure} value={draftRules.tempThresholdC} onChange={(e) => setDraftRules({ ...draftRules, tempThresholdC: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs" />
            </div>
            <div>
              <label htmlFor="rule-vib" className="mb-1 block text-[11px] font-medium text-slate-600">Getaran (mm/s)</label>
              <input id="rule-vib" type="number" step="0.1" disabled={!canConfigure} value={draftRules.vibrationThresholdMmS} onChange={(e) => setDraftRules({ ...draftRules, vibrationThresholdMmS: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs" />
            </div>
            <div>
              <label htmlFor="rule-health" className="mb-1 block text-[11px] font-medium text-slate-600">Skor Min (%)</label>
              <input id="rule-health" type="number" disabled={!canConfigure} value={draftRules.healthThresholdPct} onChange={(e) => setDraftRules({ ...draftRules, healthThresholdPct: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs" />
            </div>
          </div>

          <div>
            <label htmlFor="rule-emails" className="mb-1 block text-xs font-medium text-slate-700">Daftar Email Penerima</label>
            <input id="rule-emails" type="text" disabled={!canConfigure} value={draftRules.emailRecipients} onChange={(e) => setDraftRules({ ...draftRules, emailRecipients: e.target.value })} placeholder="contoh: nama@perusahaan.co.id" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label htmlFor="rule-sms" className="mb-1 block text-xs font-medium text-slate-700">Daftar Nomor SMS</label>
            <input id="rule-sms" type="text" disabled={!canConfigure} value={draftRules.smsRecipients} onChange={(e) => setDraftRules({ ...draftRules, smsRecipients: e.target.value })} placeholder="contoh: +628123456789" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
          </div>

          {canConfigure && (
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]"
            >
              Simpan Aturan Notifikasi
            </button>
          )}
          {savedMsg && <p className="text-xs font-medium text-emerald-700">{savedMsg}</p>}

          {/* Test Dispatch */}
          <div className="border-t border-slate-200 pt-4">
            <label htmlFor="test-alert-asset" className="mb-1.5 block text-xs font-medium text-slate-700">
              Kirim Uji Peringatan Kritis
            </label>
            <div className="flex gap-2">
              <select
                id="test-alert-asset"
                disabled={assets.length === 0}
                value={testAssetId}
                onChange={(e) => setTestAssetId(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs disabled:bg-slate-50 disabled:text-slate-400"
              >
                {assets.length === 0 ? (
                  <option value="">Belum ada aset terdaftar</option>
                ) : (
                  assets.map((a) => (
                    <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>
                  ))
                )}
              </select>
              <button
                type="button"
                disabled={dispatching || assets.length === 0}
                title={assets.length === 0 ? 'Daftarkan minimal satu aset terlebih dahulu' : undefined}
                onClick={handleSendTestAlert}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {dispatching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Kirim
              </button>
            </div>
            {dispatchFeedback && <p className="mt-2 text-xs text-slate-700">{dispatchFeedback}</p>}
          </div>
        </form>

        {/* Log History */}
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] xl:col-span-3">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Riwayat Pengiriman Notifikasi ({notifications.length})</h2>
            <p className="text-xs text-slate-500">Status pengiriman Email, SMS, dan konfirmasi tindak lanjut</p>
          </div>
          <div className="divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                Belum ada riwayat notifikasi. Peringatan akan tercatat otomatis saat anomali terdeteksi atau saat Anda mengirim uji peringatan.
              </div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`font-semibold ${n.severity === 'Kritis' ? 'text-red-700' : n.severity === 'Peringatan' ? 'text-amber-700' : 'text-slate-700'}`}>
                        {n.severity}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono text-slate-600">{n.assetCode}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-600">{n.channel}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500">{n.deliveryStatus}</span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900">{n.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Penerima: {n.recipients} · {new Date(n.createdAt).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {n.acknowledged ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <Check className="h-3.5 w-3.5" /> Dikonfirmasi
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAcknowledge(n.id)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 whitespace-nowrap hover:bg-slate-50"
                      >
                        Konfirmasi
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
