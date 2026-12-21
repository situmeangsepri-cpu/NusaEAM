import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Radio, ScanBarcode, Search, X } from 'lucide-react';
import type { Asset } from '../types/eam';

interface ScannerModalProps {
  open: boolean;
  assets: Asset[];
  onClose: () => void;
  onAssetFound: (asset: Asset) => void;
}

export function ScannerModal({ open, assets, onClose, onAssetFound }: ScannerModalProps) {
  const [tab, setTab] = useState<'barcode' | 'rfid' | 'camera'>('barcode');
  const [manualInput, setManualInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    if (!open || tab !== 'camera') {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
      setCameraActive(false);
      return;
    }

    const regionId = 'nusaeam-qr-reader';
    const html5Qr = new Html5Qrcode(regionId);
    scannerRef.current = html5Qr;
    setErrorMsg(null);

    html5Qr
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 150 } },
        (decodedText) => {
          const match = assets.find(
            (a) =>
              a.barcodeValue.toLowerCase() === decodedText.toLowerCase() ||
              a.assetCode.toLowerCase() === decodedText.toLowerCase() ||
              a.rfidEpc.replace(/\s+/g, '').toLowerCase() === decodedText.replace(/\s+/g, '').toLowerCase(),
          );
          if (match) {
            html5Qr.stop().catch(() => {});
            onAssetFound(match);
            onClose();
          } else {
            setErrorMsg(`Kode "${decodedText}" tidak ditemukan di Register Aset.`);
          }
        },
        () => {},
      )
      .then(() => setCameraActive(true))
      .catch(() => {
        setCameraActive(false);
        setErrorMsg('Kamera tidak tersedia atau izin ditolak. Gunakan input Barcode USB / RFID di tab lain.');
      });

    return () => {
      html5Qr.stop().catch(() => {});
    };
  }, [open, tab, assets, onAssetFound, onClose]);

  if (!open) return null;

  const handleLookup = (rawCode?: string) => {
    const query = (rawCode ?? manualInput).trim().toLowerCase();
    if (!query) {
      setErrorMsg('Masukkan kode aset, nilai barcode, atau tag RFID EPC terlebih dahulu.');
      return;
    }
    const normalized = query.replace(/\s+/g, '');
    const match = assets.find(
      (a) =>
        a.assetCode.toLowerCase() === query ||
        a.barcodeValue.toLowerCase() === query ||
        a.serialNumber.toLowerCase() === query ||
        a.rfidEpc.replace(/\s+/g, '').toLowerCase() === normalized ||
        a.name.toLowerCase().includes(query),
    );
    if (match) {
      setErrorMsg(null);
      setManualInput('');
      onAssetFound(match);
      onClose();
    } else {
      setErrorMsg(`Aset dengan kode "${rawCode ?? manualInput}" tidak ditemukan.`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Pemindai Barcode dan RFID"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Pemindai Barcode & RFID</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemindai"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          <div className="mb-4 flex gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => { setTab('barcode'); setErrorMsg(null); }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'barcode' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ScanBarcode className="h-4 w-4" /> Barcode / Manual
            </button>
            <button
              type="button"
              onClick={() => { setTab('rfid'); setErrorMsg(null); }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'rfid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Radio className="h-4 w-4" /> Pembaca RFID
            </button>
            <button
              type="button"
              onClick={() => { setTab('camera'); setErrorMsg(null); }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'camera' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="h-4 w-4" /> Kamera
            </button>
          </div>

          {tab === 'barcode' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLookup();
              }}
              className="space-y-4"
            >
              <div>
                <label htmlFor="scanner-code-input" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Pindai dengan Barcode Scanner USB atau ketik Kode Aset
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="scanner-code-input"
                      type="text"
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      placeholder="Contoh: AST-2026-001 atau NEAM-..."
                      autoFocus
                      className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shadow-xs transition-colors hover:bg-[#13283F]"
                  >
                    Cari Aset
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                {assets.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada aset terdaftar untuk dipindai. Daftarkan aset terlebih dahulu atau impor dari Excel.
                  </p>
                ) : (
                  <>
                    <p className="mb-2 text-xs text-slate-500">Pilih cepat aset terdaftar:</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {assets.slice(0, 4).map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => handleLookup(a.barcodeValue)}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-left transition-colors hover:border-teal-500 hover:bg-teal-50/40"
                        >
                          <div className="font-mono text-xs font-medium text-slate-900">{a.assetCode}</div>
                          <div className="truncate text-xs text-slate-500">{a.name}</div>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </form>
          )}

          {tab === 'rfid' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Pilih tag RFID UHF (EPC Gen2) yang terdeteksi di jangkauan pembaca atau masukkan string EPC manual.
              </p>
              <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {assets.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500">
                    Belum ada tag RFID terdaftar. Tambahkan aset terlebih dahulu untuk menghasilkan kode EPC.
                  </div>
                ) : (
                  assets.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => handleLookup(a.rfidEpc)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900">{a.name}</div>
                        <div className="font-mono text-xs text-slate-500">{a.rfidEpc}</div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-teal-700">Baca Tag</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'camera' && (
            <div className="space-y-3">
              <div
                id="nusaeam-qr-reader"
                className="min-h-[220px] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
              />
              {cameraActive && (
                <p className="text-center text-xs text-slate-600">
                  Arahkan kamera ke label Barcode Code 128 atau QR Code aset.
                </p>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
