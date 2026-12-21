import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateHealthScore,
  deriveAssetStatus,
  calculateRpn,
  getRiskBand,
  generateBarcodeValue,
  generateRfidEpc,
  calculateDowntimeReductionPct,
  hasPermission,
  mapExcelRowToAsset,
} from './eamLogic';

test('calculateHealthScore penalizes critical temperature and vibration', () => {
  const nominal = calculateHealthScore({ temperatureC: 58, vibrationMmS: 2.1, pressureBar: 6.5 });
  assert.equal(nominal, 100);

  const degraded = calculateHealthScore({ temperatureC: 91, vibrationMmS: 8.2, pressureBar: 10.2 });
  assert.ok(degraded < 45, `Expected degraded score < 45, got ${degraded}`);
});

test('deriveAssetStatus maps health score accurately while preserving Tidak Aktif', () => {
  assert.equal(deriveAssetStatus(90, 'Aktif'), 'Aktif');
  assert.equal(deriveAssetStatus(68, 'Aktif'), 'Peringatan');
  assert.equal(deriveAssetStatus(42, 'Aktif'), 'Kritis');
  assert.equal(deriveAssetStatus(42, 'Tidak Aktif'), 'Tidak Aktif');
});

test('calculateRpn and getRiskBand follow FMEA thresholds', () => {
  const rpn = calculateRpn(4, 5, 3);
  assert.equal(rpn, 60);
  assert.equal(getRiskBand(rpn), 'Kritis');
  assert.equal(getRiskBand(calculateRpn(2, 3, 2)), 'Rendah');
});

test('generateBarcodeValue and generateRfidEpc produce deterministic properly formatted IDs', () => {
  const barcode = generateBarcodeValue('AST-2026-001');
  assert.match(barcode, /^NEAM-AST2026001-\d{2}$/);
  assert.equal(barcode, generateBarcodeValue('AST-2026-001'));

  const epc = generateRfidEpc('AST-2026-001', 1);
  assert.equal(epc.split(' ').length, 6);
  assert.match(epc, /^E280 1170 [0-9A-F]{4} [0-9A-F]{4} [0-9A-F]{4} [0-9A-F]{4}$/);
});

test('calculateDowntimeReductionPct measures predictive savings up to 50%+', () => {
  assert.equal(calculateDowntimeReductionPct(120, 58), 51.7);
  assert.equal(calculateDowntimeReductionPct(0, 10), 0);
});

test('hasPermission enforces RBAC matrix properly', () => {
  assert.equal(hasPermission('admin', 'delete'), true);
  assert.equal(hasPermission('manager', 'delete'), false);
  assert.equal(hasPermission('manager', 'configure_alerts'), true);
  assert.equal(hasPermission('technician', 'edit'), true);
  assert.equal(hasPermission('technician', 'export'), false);
  assert.equal(hasPermission('auditor', 'create'), false);
  assert.equal(hasPermission('auditor', 'export'), true);
});

test('mapExcelRowToAsset parses Indonesian headers and computes health metrics', () => {
  const parsed = mapExcelRowToAsset(
    {
      'Kode Aset': 'AST-BLR-09',
      'Nama Aset': 'Boiler Tekanan Tinggi B2',
      Kategori: 'Utilitas',
      Suhu: 89,
      Getaran: 7.4,
      Tekanan: 9.8,
      Kritikalitas: 'Tinggi',
      Lokasi: 'Plant Surabaya',
    },
    0,
  );
  assert.ok(parsed);
  assert.equal(parsed.assetCode, 'AST-BLR-09');
  assert.equal(parsed.status, 'Kritis');
  assert.equal(parsed.criticality, 'Tinggi');
  assert.ok(parsed.rfidEpc && parsed.rfidEpc.startsWith('E280 1170'));
});
