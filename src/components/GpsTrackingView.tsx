import { useEffect, useState } from 'react';
import { APIProvider, AdvancedMarker, InfoWindow, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { AlertTriangle, MapPin, Wrench } from 'lucide-react';
import type { Asset } from '../types/eam';

interface GpsTrackingViewProps {
  assets: Asset[];
  focusAssetId?: string | null;
  onSelectAsset: (asset: Asset) => void;
  onCreateWorkOrder: (asset: Asset) => void;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

export function GpsTrackingView({
  assets,
  focusAssetId,
  onSelectAsset,
  onCreateWorkOrder,
}: GpsTrackingViewProps) {
  const [siteFilter, setSiteFilter] = useState('Semua');
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(focusAssetId || assets[0]?.id || null);
  const [center, setCenter] = useState<{ lat: number; lng: number }>(() =>
    assets[0] ? { lat: assets[0].lat, lng: assets[0].lng } : { lat: -2.5489, lng: 118.0149 },
  );
  const [zoom, setZoom] = useState(() => (assets[0] ? 10 : 5));

  useEffect(() => {
    if (!focusAssetId) return;
    const found = assets.find((a) => a.id === focusAssetId);
    if (found) {
      setActiveMarkerId(found.id);
      setCenter({ lat: found.lat, lng: found.lng });
      setZoom(12);
    }
  }, [focusAssetId, assets]);

  const sites = ['Semua', ...Array.from(new Set(assets.map((a) => a.site)))];
  const visibleAssets = assets.filter((a) => siteFilter === 'Semua' || a.site === siteFilter);
  const activeAsset = visibleAssets.find((a) => a.id === activeMarkerId) ?? null;

  const focusAsset = (asset: Asset) => {
    setActiveMarkerId(asset.id);
    setCenter({ lat: asset.lat, lng: asset.lng });
    setZoom(13);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <p className="text-xs font-medium text-slate-500">Peta & Area Kerja · Google Maps Platform</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Lokasi Aset (GPS)
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {sites.map((site) => (
            <button
              key={site}
              type="button"
              onClick={() => {
                setSiteFilter(site);
                const first = assets.find((a) => site === 'Semua' || a.site === site);
                if (first) {
                  setCenter({ lat: first.lat, lng: first.lng });
                  setZoom(site === 'Semua' ? 6 : 12);
                  setActiveMarkerId(first.id);
                }
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                siteFilter === site
                  ? 'bg-[#0C1A2A] text-white shadow-xs'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {site === 'Semua' ? 'Semua Lokasi' : site}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Asset Coordinates Sidebar */}
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Daftar Aset ({visibleAssets.length})</h2>
            <p className="text-xs text-slate-500">Pilih aset untuk mengarahkan peta</p>
          </div>
          <div className="max-h-[500px] divide-y divide-slate-100 overflow-y-auto">
            {visibleAssets.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-500">
                {assets.length === 0
                  ? 'Belum ada aset dengan koordinat GPS. Tambahkan aset di Daftar Aset atau melalui Impor Excel.'
                  : 'Tidak ada aset pada lokasi yang dipilih.'}
              </div>
            ) : (
              visibleAssets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => focusAsset(asset)}
                  className={`flex w-full items-start justify-between gap-2 px-4 py-3 text-left transition-colors ${
                    activeMarkerId === asset.id ? 'bg-teal-50/70' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">{asset.name}</div>
                    <div className="text-xs text-slate-500">{asset.site}</div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                      {asset.lat.toFixed(4)}, {asset.lng.toFixed(4)} · {asset.lastPing}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`text-[11px] font-medium ${
                        asset.geofenceStatus === 'Di Luar Zona' ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {asset.geofenceStatus === 'Di Luar Zona' ? 'Luar Zona' : 'Dalam Zona'}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Google Map Viewport */}
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)] lg:col-span-2">
          <div className="h-[540px] w-full">
            {MAPS_API_KEY ? (
              <APIProvider apiKey={MAPS_API_KEY} language="id" region="ID">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  center={center}
                  zoom={zoom}
                  onCameraChanged={(ev) => {
                    setCenter(ev.detail.center);
                    setZoom(ev.detail.zoom);
                  }}
                  gestureHandling="greedy"
                  className="h-full w-full"
                >
                  {visibleAssets.map((asset) => {
                    const bg =
                      asset.status === 'Kritis'
                        ? '#DC2626'
                        : asset.status === 'Peringatan' || asset.geofenceStatus === 'Di Luar Zona'
                          ? '#D97706'
                          : '#0F766E';
                    return (
                      <AdvancedMarker
                        key={asset.id}
                        position={{ lat: asset.lat, lng: asset.lng }}
                        title={`${asset.assetCode} - ${asset.name}`}
                        onClick={() => setActiveMarkerId(asset.id)}
                      >
                        <Pin background={bg} borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                      </AdvancedMarker>
                    );
                  })}

                  {activeAsset && (
                    <InfoWindow
                      position={{ lat: activeAsset.lat, lng: activeAsset.lng }}
                      onCloseClick={() => setActiveMarkerId(null)}
                    >
                      <div className="min-w-[210px] max-w-[250px] space-y-1 p-1.5 text-slate-900">
                        <p className="font-mono text-[11px] text-slate-500">{activeAsset.assetCode}</p>
                        <p className="text-sm font-semibold leading-snug">{activeAsset.name}</p>
                        <p className="text-xs text-slate-600">{activeAsset.locationDetail}</p>
                        <p className="font-mono text-[11px] text-slate-700">
                          Kondisi {activeAsset.healthScore}% · {activeAsset.geofenceStatus}
                        </p>
                        <div className="flex items-center gap-3 pt-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectAsset(activeAsset)}
                            className="text-xs font-semibold text-teal-700 hover:underline"
                          >
                            Lihat Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => onCreateWorkOrder(activeAsset)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-800 hover:underline"
                          >
                            <Wrench className="h-3 w-3" /> Buat WO
                          </button>
                        </div>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </APIProvider>
            ) : (
              <div className="flex h-full flex-col items-center justify-center bg-slate-50 p-6 text-center">
                <AlertTriangle className="mb-3 h-8 w-8 text-amber-600" />
                <h3 className="text-base font-semibold text-slate-900">Peta Google Maps Belum Terkonfigurasi</h3>
                <p className="mt-1 max-w-sm text-xs text-slate-600">
                  Kunci <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> belum tersedia. Koordinat GPS aset tetap tersedia pada daftar di samping.
                </p>
                <MapPin className="mt-4 h-5 w-5 text-slate-400" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
