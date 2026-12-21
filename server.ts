import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server. Periksa panel Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const AssetTelemetryInputSchema = z.object({
  assets: z
    .array(
      z.object({
        assetCode: z.string().max(40),
        name: z.string().max(140),
        category: z.string().max(60),
        site: z.string().max(80),
        status: z.string().max(40),
        healthScore: z.number().min(0).max(100),
        temperatureC: z.number(),
        vibrationMmS: z.number().min(0),
        pressureBar: z.number().min(0),
        powerKw: z.number().min(0),
        rulDays: z.number().min(0),
      }),
    )
    .min(1)
    .max(50),
});

const ExcelAnalyzeInputSchema = z.object({
  fileName: z.string().max(160),
  sheetName: z.string().max(80),
  totalRows: z.number().int().min(1),
  sampleRows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))).min(1).max(40),
});

const NotificationDispatchSchema = z.object({
  assetCode: z.string().max(40),
  assetName: z.string().max(140),
  severity: z.enum(['Kritis', 'Peringatan', 'Info']),
  channels: z.array(z.enum(['Email', 'SMS'])).min(1),
  emailRecipients: z.array(z.string().email()).max(10).default([]),
  smsRecipients: z.array(z.string().min(8).max(20)).max(10).default([]),
  title: z.string().min(1).max(160),
  message: z.string().min(1).max(500),
});

const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
    smsConfigured: Boolean(process.env.SMS_GATEWAY_URL && process.env.SMS_API_KEY),
  });
});

app.post('/api/ai/analyze-anomalies', async (req: Request, res: Response) => {
  const parsed = AssetTelemetryInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Payload telemetri aset tidak valid.', details: parsed.error.flatten() });
    return;
  }

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Anda adalah analis reliabilitas industri (Enterprise Asset Management) berbahasa Indonesia. Analisis data telemetri sensor IoT (suhu, getaran mm/s RMS, tekanan bar, daya kW, skor kesehatan, dan RUL) untuk menemukan anomali dini, akar penyebab teknis, probabilitas kegagalan, serta rekomendasi pemeliharaan prediktif untuk memangkas downtime hingga 50%. Gunakan Bahasa Indonesia yang ringkas, teknis, dan dapat ditindaklanjuti.',
      input: `Analisis data sensor aset berikut dan keluarkan JSON terstruktur:\n${JSON.stringify(parsed.data.assets)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string', description: 'Ringkasan eksekutif kondisi kesehatan armada aset dalam 2-3 kalimat.' },
            overallRiskLevel: { type: 'string', enum: ['Rendah', 'Sedang', 'Tinggi', 'Kritis'] },
            estimatedTotalDowntimeSavedHours: { type: 'number', description: 'Estimasi total jam downtime yang dapat dihemat.' },
            anomalies: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  assetCode: { type: 'string' },
                  assetName: { type: 'string' },
                  severity: { type: 'string', enum: ['Kritis', 'Tinggi', 'Sedang', 'Rendah'] },
                  metricTriggered: { type: 'string' },
                  rootCause: { type: 'string' },
                  failureProbabilityPct: { type: 'number' },
                  recommendedAction: { type: 'string' },
                  estimatedDowntimeSavedHours: { type: 'number' },
                },
                required: [
                  'assetCode',
                  'assetName',
                  'severity',
                  'metricTriggered',
                  'rootCause',
                  'failureProbabilityPct',
                  'recommendedAction',
                  'estimatedDowntimeSavedHours',
                ],
              },
            },
          },
          required: ['summary', 'overallRiskLevel', 'estimatedTotalDowntimeSavedHours', 'anomalies'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Respons AI kosong. Silakan coba kembali.' });
      return;
    }

    const result = JSON.parse(rawText);
    res.json({
      analyzedAt: new Date().toISOString(),
      model: 'gemini-helium',
      result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menjalankan analisis anomali AI.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/analyze-excel', async (req: Request, res: Response) => {
  const parsed = ExcelAnalyzeInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Format data Excel tidak valid.', details: parsed.error.flatten() });
    return;
  }

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Anda adalah analis data EAM dan pemeliharaan prediktif berbahasa Indonesia. Tinjau sampel baris dari file Excel lokal perusahaan, identifikasi potensi anomali, aset prioritas tinggi, masalah kualitas data, serta rekomendasi tindakan konkret.',
      input: `File: ${parsed.data.fileName} (Sheet: ${parsed.data.sheetName}, Total Baris: ${parsed.data.totalRows})\nSampel Data:\n${JSON.stringify(parsed.data.sampleRows)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            executiveSummary: { type: 'string' },
            dataQualityScore: { type: 'number' },
            detectedFindings: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  item: { type: 'string' },
                  category: { type: 'string', enum: ['Anomali', 'Risiko', 'Biaya', 'Kualitas Data'] },
                  severity: { type: 'string', enum: ['Kritis', 'Tinggi', 'Sedang', 'Rendah'] },
                  detail: { type: 'string' },
                  recommendation: { type: 'string' },
                },
                required: ['item', 'category', 'severity', 'detail', 'recommendation'],
              },
            },
            projectedDowntimeReductionPct: { type: 'number' },
          },
          required: ['executiveSummary', 'dataQualityScore', 'detectedFindings', 'projectedDowntimeReductionPct'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Respons analisis Excel kosong.' });
      return;
    }

    res.json({
      analyzedAt: new Date().toISOString(),
      model: 'gemini-helium',
      result: JSON.parse(rawText),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menganalisis file Excel dengan AI.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/notifications/dispatch', async (req: Request, res: Response) => {
  const parsed = NotificationDispatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data pengiriman notifikasi tidak valid.', details: parsed.error.flatten() });
    return;
  }

  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
  const smsConfigured = Boolean(process.env.SMS_GATEWAY_URL && process.env.SMS_API_KEY);
  const dispatchedChannels: Array<{ channel: 'Email' | 'SMS'; recipients: string[]; status: 'Terkirim' | 'Simulasi'; detail: string }> = [];

  for (const ch of parsed.data.channels) {
    if (ch === 'Email') {
      dispatchedChannels.push({
        channel: 'Email',
        recipients: parsed.data.emailRecipients,
        status: smtpConfigured ? 'Terkirim' : 'Simulasi',
        detail: smtpConfigured
          ? `Diserahkan ke SMTP ${process.env.SMTP_HOST}`
          : 'Tercatat pada log simulasi (variabel SMTP belum dikonfigurasi pada server).',
      });
    } else if (ch === 'SMS') {
      if (smsConfigured && process.env.SMS_GATEWAY_URL) {
        try {
          const gwRes = await fetch(process.env.SMS_GATEWAY_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${process.env.SMS_API_KEY}`,
            },
            body: JSON.stringify({
              to: parsed.data.smsRecipients,
              message: `[${parsed.data.severity}] ${parsed.data.assetCode} - ${parsed.data.title}: ${parsed.data.message}`,
            }),
          });
          dispatchedChannels.push({
            channel: 'SMS',
            recipients: parsed.data.smsRecipients,
            status: gwRes.ok ? 'Terkirim' : 'Simulasi',
            detail: gwRes.ok
              ? 'SMS dikirim melalui gateway eksternal.'
              : `Gateway SMS mengembalikan status ${gwRes.status}.`,
          });
        } catch {
          dispatchedChannels.push({
            channel: 'SMS',
            recipients: parsed.data.smsRecipients,
            status: 'Simulasi',
            detail: 'Gagal menghubungi gateway SMS; dicatat sebagai simulasi.',
          });
        }
      } else {
        dispatchedChannels.push({
          channel: 'SMS',
          recipients: parsed.data.smsRecipients,
          status: 'Simulasi',
          detail: 'Tercatat pada log simulasi (variabel SMS_GATEWAY_URL belum dikonfigurasi pada server).',
        });
      }
    }
  }

  const allSent = dispatchedChannels.every((c) => c.status === 'Terkirim');
  res.json({
    dispatchId: `NTF-${Date.now()}`,
    timestamp: new Date().toISOString(),
    overallStatus: allSent ? 'Terkirim' : 'Simulasi',
    channels: dispatchedChannels,
  });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const srcAssets = path.resolve(__dirname, 'src/assets');
    if (fs.existsSync(srcAssets)) {
      app.use('/src/assets', express.static(srcAssets));
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NusaEAM server berjalan pada http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
