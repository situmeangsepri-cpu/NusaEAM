import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, FileSpreadsheet, Loader2, ScanSearch, Upload } from 'lucide-react';
import type { AIExcelReport, Asset, UserRole } from '../types/eam';
import { hasPermission, mapExcelRowToAsset } from '../utils/eamLogic';

interface ExcelUploadViewProps {
  userRole: UserRole;
  onImportAssets: (imported: Asset[]) => void;
}

export function ExcelUploadView({ userRole, onImportAssets }: ExcelUploadViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [sheetName, setSheetName] = useState<string>('');
  const [rows, setRows] = useState<Array<Record<string, string | number | boolean | null>>>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<AIExcelReport | null>(null);

  const canImport = hasPermission(userRole, 'create');

  const processFile = async (file: File) => {
    setParseError(null);
    setImportNotice(null);
    setAiReport(null);
    setAiError(null);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setParseError('File spreadsheet tidak memiliki sheet yang dapat dibaca.');
        return;
      }
      const worksheet = workbook.Sheets[firstSheet];
      const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });
      if (jsonRows.length === 0) {
        setParseError('Sheet pertama kosong. Pastikan terdapat baris header dan data.');
        return;
      }

      const normalized = jsonRows.map((row) => {
        const clean: Record<string, string | number | boolean | null> = {};
        for (const [k, v] of Object.entries(row)) {
          if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null) {
            clean[k] = v;
          } else {
            clean[k] = String(v);
          }
        }
        return clean;
      });

      setFileName(file.name);
      setSheetName(firstSheet);
      setColumns(Object.keys(normalized[0]));
      setRows(normalized);
    } catch {
      setParseError('Gagal membaca file Excel/CSV. Gunakan format .xlsx, .xls, atau .csv yang valid.');
    }
  };

  const handleDownloadTemplate = () => {
    const sampleData = [
      {
        'Kode Aset': 'AST-2026-201',
        'Nama Aset': 'Pompa Pendingin Sekunder P-14',
        Kategori: 'Mesin Produksi',
        Lokasi: 'Plant Karawang Barat',
        Area: 'Gedung B · Bay 3',
        Kritikalitas: 'Tinggi',
        Suhu: 84.5,
        Getaran: 6.4,
        Tekanan: 9.1,
        Daya: 55,
        Nilai: 640000000,
        Latitude: -6.3212,
        Longitude: 107.2914,
      },
      {
        'Kode Aset': 'AST-2026-202',
        'Nama Aset': 'Kompresor Udara Cadangan K-08',
        Kategori: 'Pembangkit & Utilitas',
        Lokasi: 'Plant Cikarang Timur',
        Area: 'Utility Room',
        Kritikalitas: 'Sedang',
        Suhu: 63.2,
        Getaran: 2.7,
        Tekanan: 7.2,
        Daya: 42,
        Nilai: 890000000,
        Latitude: -6.2869,
        Longitude: 107.1682,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'DataAset');
    XLSX.writeFile(wb, 'Template_Register_Aset_NusaEAM.xlsx');
  };

  const handleImportToRegister = () => {
    const mappedAssets: Asset[] = [];
    rows.forEach((row, idx) => {
      const partial = mapExcelRowToAsset(row, idx);
      if (!partial || !partial.assetCode || !partial.name) return;
      mappedAssets.push({
        id: `ast-xls-${Date.now()}-${idx}`,
        assetCode: partial.assetCode,
        name: partial.name,
        category: partial.category || 'Mesin Produksi',
        serialNumber: partial.serialNumber || `SN-XLS-${idx + 1}`,
        barcodeValue: partial.barcodeValue || partial.assetCode,
        rfidEpc: partial.rfidEpc || 'E280 1170 0000 0000 0000 0001',
        lifecycleStage: 'penandaan',
        status: partial.status || 'Aktif',
        criticality: partial.criticality || 'Sedang',
        site: partial.site || 'Kantor Pusat',
        locationDetail: partial.locationDetail || '-',
        department: partial.department || 'Operasional',
        custodian: partial.custodian || 'Belum ditentukan',
        vendorId: '',
        purchaseDate: new Date().toISOString().slice(0, 10),
        purchaseValue: partial.purchaseValue ?? 0,
        usefulLifeYears: 10,
        healthScore: partial.healthScore ?? 100,
        rulDays: partial.rulDays ?? 0,
        temperatureC: partial.temperatureC ?? 0,
        vibrationMmS: partial.vibrationMmS ?? 0,
        pressureBar: partial.pressureBar ?? 0,
        powerKw: partial.powerKw ?? 0,
        lat: partial.lat ?? -6.2088,
        lng: partial.lng ?? 106.8456,
        geofenceStatus: 'Di Dalam Zona',
        lastPing: 'Baru diimpor',
        sensorHistory: [
          {
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            temperatureC: partial.temperatureC ?? 0,
            vibrationMmS: partial.vibrationMmS ?? 0,
            pressureBar: partial.pressureBar ?? 0,
            powerKw: partial.powerKw ?? 0,
          },
        ],
      });
    });

    if (mappedAssets.length === 0) {
      setParseError('Tidak ada baris valid dengan kolom "Nama Aset" atau "name" untuk diimpor.');
      return;
    }

    onImportAssets(mappedAssets);
    setImportNotice(`${mappedAssets.length} aset berhasil diimpor ke Register Aset lengkap dengan Barcode & RFID EPC.`);
  };

  const handleAnalyzeWithAI = async () => {
    if (rows.length === 0 || !fileName) return;
    setAnalyzing(true);
    setAiError(null);
    try {
      const response = await fetch('/api/ai/analyze-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName,
          sheetName,
          totalRows: rows.length,
          sampleRows: rows.slice(0, 30),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gagal menganalisis file Excel dengan AI.');
      }
      setAiReport({
        analyzedAt: data.analyzedAt,
        model: data.model,
        ...data.result,
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menganalisis spreadsheet.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">Upload File Excel / CSV</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Impor Data Excel
          </h1>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 whitespace-nowrap hover:bg-slate-50 sm:self-auto"
        >
          <Download className="h-4 w-4" /> Unduh Template Excel
        </button>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) void processFile(file);
        }}
        className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center shadow-[0_1px_2px_rgba(12,26,42,0.04)] transition-colors hover:border-teal-400"
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <FileSpreadsheet className="h-6 w-6" />
        </div>
        <p className="text-sm font-medium text-slate-900">
          Tarik & lepaskan file Excel (<span className="font-mono">.xlsx, .xls, .csv</span>) di sini
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Upload file dari komputer untuk langsung dimasukkan ke Daftar Aset atau dicek kejanggalannya.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void processFile(file);
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0C1A2A] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]"
        >
          <Upload className="h-4 w-4" /> Pilih File dari Perangkat
        </button>
      </div>

      {parseError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{parseError}</div>
      )}
      {importNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {importNotice}
        </div>
      )}

      {/* Preview Table */}
      {rows.length > 0 && (
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Pratinjau Data: {fileName}</h2>
              <p className="text-xs text-slate-500">
                Sheet: {sheetName} · <span className="font-mono">{rows.length}</span> baris ·{' '}
                <span className="font-mono">{columns.length}</span> kolom
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canImport && (
                <button
                  type="button"
                  onClick={handleImportToRegister}
                  className="rounded-lg bg-[#0C1A2A] px-4 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#13283F]"
                >
                  Impor ke Register Aset
                </button>
              )}
              <button
                type="button"
                onClick={handleAnalyzeWithAI}
                disabled={analyzing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-teal-600 disabled:opacity-60"
              >
                {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanSearch className="h-3.5 w-3.5" />}
                {analyzing ? 'Memeriksa...' : 'Cek Kejanggalan Data'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 font-medium text-slate-500">
                  {columns.map((col) => (
                    <th key={col} className="whitespace-nowrap px-4 py-2.5">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.slice(0, 12).map((row, idx) => (
                  <tr key={idx}>
                    {columns.map((col) => (
                      <td key={col} className="whitespace-nowrap px-4 py-2 font-mono text-slate-800">
                        {String(row[col] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 12 && (
            <div className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">
              Menampilkan 12 baris pertama dari total {rows.length} baris.
            </div>
          )}
        </div>
      )}

      {aiError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{aiError}</div>
      )}

      {aiReport && (
        <section className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(12,26,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Hasil Pengecekan File Excel</h2>
              <p className="text-xs text-slate-500">
                Kualitas Data: <strong className="font-mono text-slate-900">{aiReport.dataQualityScore}/100</strong> · Perkiraan Penurunan Downtime:{' '}
                <strong className="font-mono text-emerald-700">{aiReport.projectedDowntimeReductionPct}%</strong>
              </p>
            </div>
          </div>
          <div className="p-5">
            <p className="mb-4 text-sm text-slate-700">{aiReport.executiveSummary}</p>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {aiReport.detectedFindings.map((f, idx) => (
                <div key={idx} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{f.item}</span>
                    <span className={`text-xs font-medium ${f.severity === 'Kritis' ? 'text-red-700' : f.severity === 'Tinggi' ? 'text-amber-700' : 'text-slate-600'}`}>
                      {f.category} · {f.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{f.detail}</p>
                  <p className="mt-1 text-xs font-semibold text-teal-800">Rekomendasi: {f.recommendation}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
