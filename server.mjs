import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { jsPDF } from 'jspdf';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');
const port = Number(process.env.PORT || 8080);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const MAX_BODY_BYTES = 5 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function handleSendInvoiceEmail(req, res) {
  const gmailUser = (process.env.GMAIL_USER || 'makeupartistbyagungayu@gmail.com').trim();
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

  if (!gmailAppPassword) {
    return sendJson(res, 503, {
      error:
        'Gmail App Password belum dikonfigurasi di server. Simpan GMAIL_APP_PASSWORD terlebih dahulu.',
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
  }

  const to = String(body?.to || '').trim();
  const subject = String(body?.subject || 'Invoice - Makeupartist.byagnayu').trim();
  const text = String(body?.text || '').trim();
  const filenameRaw = String(body?.filename || 'invoice.pdf').trim();
  const filename = filenameRaw.replace(/[^a-zA-Z0-9._-]/g, '_') || 'invoice.pdf';
  const pdfBase64 = String(body?.pdfBase64 || '').trim();

  if (!EMAIL_RE.test(to)) {
    return sendJson(res, 400, { error: 'Alamat email klien tidak valid.' });
  }
  if (!pdfBase64) {
    return sendJson(res, 400, { error: 'Lampiran PDF invoice kosong.' });
  }

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    await transporter.sendMail({
      from: `"Makeupartist.byagnayu" <${gmailUser}>`,
      to,
      subject,
      text,
      attachments: [
        {
          filename,
          content: Buffer.from(pdfBase64, 'base64'),
          contentType: 'application/pdf',
        },
      ],
    });

    return sendJson(res, 200, { ok: true, to, filename });
  } catch (err) {
    console.error('Failed to send invoice email:', err);
    return sendJson(res, 500, {
      error:
        err instanceof Error
          ? `Gagal mengirim email: ${err.message}`
          : 'Gagal mengirim email invoice.',
    });
  }
}

const COA_PROMPT_LIST = [
  '1-101 Kas Tunai Studio (Aset, Debit)',
  '1-102 Bank Mandiri / Rekening Usaha (Aset, Debit)',
  '1-103 Piutang Usaha Klien (Aset, Debit)',
  '1-104 Persediaan Kosmetik & Pro-Kit (Aset, Debit)',
  '1-105 Perlengkapan Studio Habis Pakai (Aset, Debit)',
  '1-106 Sewa Dibayar Dimuka (Aset, Debit)',
  '1-107 PPN Masukan / Pajak Dibayar Dimuka (Aset, Debit)',
  '1-201 Peralatan Makeup & Studio (Aset Tetap, Debit)',
  '1-202 Akumulasi Penyusutan Peralatan (Kontra Aset, Kredit)',
  '1-203 Kendaraan / Operasional (Aset Tetap, Debit)',
  '2-101 Pendapatan Diterima Dimuka / DP Klien (Liabilitas, Kredit)',
  '2-102 Utang Usaha Supplier (Liabilitas, Kredit)',
  '2-103 Utang Gaji / Fee Asisten (Liabilitas, Kredit)',
  '2-104 Utang Pajak PPh (Liabilitas, Kredit)',
  '2-105 PPN Keluaran / Utang PPN (Liabilitas, Kredit)',
  '2-201 Utang Bank / Pinjaman Jangka Panjang (Liabilitas, Kredit)',
  '3-101 Modal Pemilik (Ekuitas, Kredit)',
  '3-102 Prive Pemilik (Ekuitas, Debit)',
  '3-103 Laba Ditahan (Ekuitas, Kredit)',
  '4-101 Pendapatan Jasa Bridal Makeup (Pendapatan, Kredit)',
  '4-102 Pendapatan Jasa Editorial / Event / Party (Pendapatan, Kredit)',
  '4-103 Pendapatan Jasa Home Service & Transport (Pendapatan, Kredit)',
  '4-104 Pendapatan Lain-lain (Pendapatan, Kredit)',
  '5-101 Beban Restock Kosmetik & Produk (Beban, Debit)',
  '5-102 Beban Peralatan & Perawatan Alat (Beban, Debit)',
  '5-103 Beban Transportasi & Akomodasi (Beban, Debit)',
  '5-104 Beban Pemasaran, Iklan & Endorsement (Beban, Debit)',
  '5-105 Beban Sewa Studio (Beban, Debit)',
  '5-106 Beban Listrik, Air & Internet (Beban, Debit)',
  '5-107 Beban Gaji / Fee Asisten MUA (Beban, Debit)',
  '5-108 Beban Administrasi Bank (Beban, Debit)',
  '5-109 Beban Penyusutan Peralatan (Beban, Debit)',
  '5-110 Beban Operasional Lain-lain (Beban, Debit)',
].join('\n');

const VALID_COA_SET = new Set(
  COA_PROMPT_LIST.split('\n').map((line) => line.split(' ')[0].trim())
);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function handleSuggestJournal(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
  }

  const prompt = String(body?.prompt || '').trim();
  const receiptImage = String(body?.receiptImage || '').trim();
  if (!prompt && !receiptImage) {
    return sendJson(res, 400, { error: 'Masukkan deskripsi transaksi atau lampirkan bukti foto.' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    if (receiptImage && !prompt) {
      return sendJson(res, 200, {
        fallback: true,
        needsVisionApiKey: true,
        error:
          'Scan bukti foto otomatis membutuhkan GEMINI_API_KEY di server Cloud Run. Bukti tetap terlampir—silakan aktifkan GEMINI_API_KEY atau ketik keterangan transaksi di kolom AI.',
      });
    }
    return sendJson(res, 200, { fallback: true });
  }

  const systemInstruction = `Kamu adalah akuntan profesional Indonesia (standar SAK EMKM & Coretax PPN) untuk studio Make-Up Artist "Make Up Artist Byagnayu".
Tugasmu: baca foto bukti transaksi / struk / nota / bukti transfer / faktur pajak atau keterangan teks, lalu ubah menjadi Jurnal Umum berpasangan (boleh majemuk >2 baris) yang SEIMBANG (Total Debit = Total Kredit).
Aturan ketat:
1. HANYA gunakan kode akun dari daftar COA berikut:
${COA_PROMPT_LIST}
2. Ekstrak tanggal transaksi dari bukti ke format ISO "YYYY-MM-DD" (contoh: "29 Des 2026" -> "2026-12-29"). Jika tanggal tidak terlihat jelas di bukti, isi "".
3. Pisahkan Kas Tunai (1-101) dan Bank Mandiri (1-102). Jika bukti adalah transfer bank/QRIS/debit/rekening, gunakan 1-102; jika struk tunai/cash, gunakan 1-101; default jika tidak jelas: 1-102.
4. HANYA gunakan 1-107 (PPN Masukan) atau 2-105 (PPN Keluaran) jika di bukti/teks tertulis secara eksplisit ada PPN / VAT / Faktur Pajak.
5. Semua nominal harus bilangan bulat Rupiah (tanpa koma/simbol). Setiap baris hanya boleh mengisi debit > 0 ATAU credit > 0 (salah satunya 0). Total debit HARUS sama persis dengan total credit.
6. Balas HANYA JSON valid tanpa markdown fence dengan struktur:
{"date":"2026-12-29","description":"ringkasan singkat nama toko/klien & item","lines":[{"accountCode":"5-101","debit":100000,"credit":0},{"accountCode":"1-102","debit":0,"credit":100000}],"explanation":"penjelasan singkat 1-2 kalimat dalam bahasa Indonesia","taxInvoiceNumber":"","taxCounterparty":""}`;

  const parts = [];
  if (prompt && receiptImage) {
    parts.push({
      text: `Analisa bukti foto transaksi ini bersama keterangan tambahan berikut dan buat jurnal umum seimbang: ${prompt}`,
    });
  } else if (receiptImage) {
    parts.push({
      text: 'Baca foto bukti transaksi / struk / bukti transfer ini dengan teliti (tanggal, nama toko/lawan transaksi, rincian barang/jasa, PPN jika ada, metode bayar, dan total nominal) lalu buat entri jurnal umumnya yang seimbang.',
    });
  } else {
    parts.push({ text: `Transaksi: ${prompt}` });
  }

  const imgMatch = receiptImage.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (imgMatch) {
    parts.push({
      inline_data: {
        mime_type: imgMatch[1],
        data: imgMatch[2],
      },
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
    clearTimeout(timer);

    if (!geminiRes.ok) {
      return sendJson(res, 200, {
        fallback: true,
        ...(receiptImage && !prompt
          ? { error: 'Gagal membaca foto bukti dari layanan AI. Silakan coba foto lebih jelas atau isi manual.' }
          : {}),
      });
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText);
    if (!parsed || !Array.isArray(parsed.lines) || parsed.lines.length < 2) {
      return sendJson(res, 200, { fallback: true });
    }

    const cleanLines = parsed.lines
      .filter((l) => l && typeof l.accountCode === 'string' && VALID_COA_SET.has(l.accountCode))
      .map((l) => ({
        accountCode: l.accountCode,
        debit: Math.max(0, Math.round(Number(l.debit) || 0)),
        credit: Math.max(0, Math.round(Number(l.credit) || 0)),
      }))
      .filter((l) => l.debit > 0 || l.credit > 0);

    if (cleanLines.length < 2) {
      return sendJson(res, 200, { fallback: true });
    }

    const rawDate = String(parsed.date || '').trim();
    const cleanDate = ISO_DATE_RE.test(rawDate) ? rawDate : '';

    return sendJson(res, 200, {
      date: cleanDate,
      description: String(parsed.description || prompt || 'Transaksi Jurnal').trim(),
      lines: cleanLines,
      explanation: String(parsed.explanation || 'Rekomendasi akun SAK EMKM dari Asisten AI.'),
      taxInvoiceNumber: parsed.taxInvoiceNumber ? String(parsed.taxInvoiceNumber).trim() : '',
      taxCounterparty: parsed.taxCounterparty ? String(parsed.taxCounterparty).trim() : '',
      source: 'gemini',
    });
  } catch (err) {
    console.error('AI journal suggestion fallback:', err);
    return sendJson(res, 200, {
      fallback: true,
      ...(receiptImage && !prompt
        ? { error: 'Koneksi analisis foto bukti gagal. Coba unggah ulang atau ketik manual.' }
        : {}),
    });
  }
}

async function handleAiAssistant(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
  }

  const message = String(body?.message || '').trim();
  const mode = body?.mode === 'studio' ? 'studio' : 'public';
  const lang = body?.lang === 'en' ? 'en' : 'id';
  const history = Array.isArray(body?.history) ? body.history.slice(-8) : [];
  const ctx = body?.context && typeof body.context === 'object' ? body.context : {};
  const attachment =
    body?.attachment && typeof body.attachment === 'object' ? body.attachment : null;

  if (!message && !attachment) {
    return sendJson(res, 400, { error: 'Empty message' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return sendJson(res, 200, { fallback: true });
  }

  const pkgSummary = Array.isArray(ctx.packages)
    ? ctx.packages
        .slice(0, 12)
        .map((p) => `- ${p.name}: ${p.price}${p.duration ? ` (${p.duration})` : ''}`)
        .join('\n')
    : '';

  const studioInfo = [
    `Brand: ${ctx.brandName || 'Make Up Artist Byagnayu'}`,
    ctx.phone ? `WhatsApp: ${ctx.phone}` : '',
    ctx.instagram ? `Instagram: ${ctx.instagram}` : '',
    ctx.address ? `Address: ${ctx.address}` : '',
    ctx.hours ? `Hours: ${ctx.hours}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const systemInstruction =
    mode === 'studio'
      ? `You are the built-in AI Studio Assistant for "${ctx.brandName || 'Make Up Artist Byagnayu'}" Studio Admin.
Reply concisely, helpfully, and clearly in ${lang === 'en' ? 'English' : 'Indonesian'}.
You can also analyze uploaded photos/screenshots, PDF/text files, and voice messages from the user.
Help the studio owner troubleshoot and use Studio Admin features:
- Bookings: create bookings, automatic double-booking schedule conflict check, DP 50% & Final Payment status, Invoice PDF & WhatsApp send, manual "Posting" button to Finance Journal.
- Inventory: stock tracking, restock alert when stock reaches 0 (min 1 pcs), PDF inventory report.
- Finance (SAK EMKM): General Journal (double-entry Debit=Credit + AI receipt/journal helper), General Ledger, Client Ledger, Trial Balance, Balance Sheet, Profit & Loss, Cash Flow (separate Cash 1-101 & Bank Mandiri 1-102), Tax & Fiscal (PP 55/2022 0.5% & Coretax VAT 1-107/2-105), and PDF export. Note: Client DP 50% is recorded in 2-101 (Unearned Revenue / Liability) so it appears in Cash Flow & Balance Sheet, and moves to 4-1xx Revenue in Profit & Loss once Final Payment is posted.
- Edit (CMS): Edit Header/Hero, Portfolio, Pro-Kit, Packages & Pricelist PDF, Reviews, Profile & Certificates, 2 Languages (ID/EN), Background Music (4 built-in presets or paste a YouTube link), and Print Format settings.
- Profile: Google Sign-In, Cloud Sync (Firestore byagnayu-mua-db), Download/Restore .json database backup, and Company Contact.
${studioInfo}`
      : `You are the luxury virtual concierge AI Assistant for "${ctx.brandName || 'Make Up Artist Byagnayu'}".
Reply warmly, concisely, and professionally in ${lang === 'en' ? 'English' : 'Indonesian'}.
You can also analyze uploaded makeup inspiration photos, documents, or voice messages from visitors.
Help website visitors with:
- Services & Packages:
${pkgSummary || '(Available on the Services section of this website)'}
- Booking policy: 50% Down Payment (DP) required to lock a slot (non-refundable upon cancellation); final settlement due H-1 before 17:00 WIB; Bank Mandiri transfer (I Gusti Agung Ayu Iswara · 1450015803519).
- Double-booking protection: If a date & time slot is already booked, the reservation form automatically prevents conflict and asks to pick another time.
- Navigation & controls: Portfolio, Pro Kit, Services, Reviews, Profile (with certificates & Google Maps), ID/EN language switcher, and background music toggle at top right.
${studioInfo}`;

  const userParts = [];
  const defaultPrompt = attachment
    ? lang === 'en'
      ? `Please inspect this attached file (${attachment.name || 'attachment'}) and help me with it.`
      : `Tolong periksa lampiran ini (${attachment.name || 'lampiran'}) dan bantu jelaskan atau selesaikan kendala saya.`
    : '';
  const combinedText = [
    message || defaultPrompt,
    attachment?.textContent
      ? `\n\n[Attached File: ${String(attachment.name || 'file')}]\n${String(attachment.textContent).slice(0, 12000)}`
      : '',
  ]
    .filter(Boolean)
    .join('');

  if (combinedText) {
    userParts.push({ text: combinedText.slice(0, 14000) });
  }

  if (attachment?.dataUrl && typeof attachment.dataUrl === 'string') {
    const dataMatch = attachment.dataUrl.match(
      /^data:((?:image|audio)\/[a-zA-Z0-9.+-]+|application\/pdf);base64,(.+)$/
    );
    if (dataMatch) {
      userParts.push({
        inline_data: {
          mime_type: dataMatch[1],
          data: dataMatch[2],
        },
      });
    }
  }

  const contents = [
    ...history
      .filter((h) => h && typeof h.text === 'string' && h.text.trim())
      .map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(h.text).slice(0, 1200) }],
      })),
    { role: 'user', parts: userParts },
  ];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 450,
          },
        }),
      }
    );
    clearTimeout(timer);

    if (!geminiRes.ok) {
      return sendJson(res, 200, { fallback: true });
    }
    const geminiJson = await geminiRes.json();
    const reply = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!reply) {
      return sendJson(res, 200, { fallback: true });
    }
    return sendJson(res, 200, { reply, source: 'gemini' });
  } catch {
    return sendJson(res, 200, { fallback: true });
  }
}

// Temporary in-memory media store (15 min TTL) so Meta Instagram Graph API can fetch uploaded photos/videos over HTTPS
const tempMediaStore = new Map();

function cleanupTempMedia() {
  const now = Date.now();
  for (const [id, item] of tempMediaStore.entries()) {
    if (now - item.createdAt > 15 * 60 * 1000) {
      tempMediaStore.delete(id);
    }
  }
}

function handleGetTempMedia(req, res, mediaId) {
  cleanupTempMedia();
  const item = tempMediaStore.get(mediaId);
  if (!item) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': item.mimeType,
    'Content-Length': item.buffer.length,
    'Cache-Control': 'public, max-age=300',
  });
  res.end(item.buffer);
}

function handleIgStatus(_req, res) {
  const hasEnv = Boolean(
    (process.env.IG_USER_ID || '').trim() && (process.env.IG_ACCESS_TOKEN || '').trim()
  );
  return sendJson(res, 200, { serverConfigured: hasEnv });
}

async function handleInstagramPublish(req, res) {
  let body;
  try {
    body = await readJsonBody(req, 25 * 1024 * 1024);
  } catch (err) {
    return sendJson(res, 400, {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid request payload',
    });
  }

  const igUserId = String(body?.igUserId || process.env.IG_USER_ID || '').trim();
  const igAccessToken = String(body?.igAccessToken || process.env.IG_ACCESS_TOKEN || '').trim();
  const mediaType = body?.mediaType === 'REELS' ? 'REELS' : 'IMAGE';
  const caption = String(body?.caption || '').trim().slice(0, 2200);
  const rawMediaUrl = String(body?.mediaUrl || '').trim();

  if (!igUserId || !igAccessToken) {
    return sendJson(res, 200, {
      ok: false,
      needsConnection: true,
      error:
        'Akun Instagram Business belum terhubung. Masukkan Instagram Business Account ID & Meta Access Token di panel Koneksi Instagram.',
    });
  }

  if (!rawMediaUrl) {
    return sendJson(res, 400, { ok: false, error: 'Media foto/video belum dipilih.' });
  }

  let publicMediaUrl = rawMediaUrl;
  let tempId = null;

  if (rawMediaUrl.startsWith('data:')) {
    const match = rawMediaUrl.match(/^data:((?:image|video)\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Format media tidak didukung. Gunakan foto (.jpg/.png) atau video (.mp4).',
      });
    }
    cleanupTempMedia();
    const mimeType = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    tempId = `ig-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    tempMediaStore.set(tempId, { mimeType, buffer, createdAt: Date.now() });

    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
    const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
    if (!host || host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
      return sendJson(res, 400, {
        ok: false,
        error:
          'Upload langsung ke Instagram memerlukan domain HTTPS publik (Cloud Run) atau URL media publik.',
      });
    }
    publicMediaUrl = `${proto}://${host}/api/temp-media/${encodeURIComponent(tempId)}`;
  }

  try {
    // Step 1: Create IG Media Container
    const createParams = new URLSearchParams();
    createParams.set('access_token', igAccessToken);
    if (caption) createParams.set('caption', caption);
    if (mediaType === 'REELS') {
      createParams.set('media_type', 'REELS');
      createParams.set('video_url', publicMediaUrl);
      createParams.set('share_to_feed', 'true');
    } else {
      createParams.set('image_url', publicMediaUrl);
    }

    const createRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: createParams.toString(),
      }
    );
    const createJson = await createRes.json();
    if (!createRes.ok || !createJson?.id) {
      const msg =
        createJson?.error?.message ||
        'Gagal membuat container media di Instagram Graph API.';
      return sendJson(res, 200, { ok: false, error: msg });
    }

    const creationId = String(createJson.id);

    // Step 2: Poll processing status (especially important for Reels/Video)
    const maxAttempts = mediaType === 'REELS' ? 18 : 6;
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((r) => setTimeout(r, mediaType === 'REELS' ? 2500 : 1200));
      const statusRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(creationId)}?fields=status_code,status&access_token=${encodeURIComponent(igAccessToken)}`
      );
      const statusJson = await statusRes.json();
      const code = String(statusJson?.status_code || '').toUpperCase();
      if (code === 'FINISHED' || code === 'PUBLISHED') break;
      if (code === 'ERROR' || code === 'EXPIRED') {
        return sendJson(res, 200, {
          ok: false,
          error: `Instagram gagal memproses media (${statusJson?.status || code}). Pastikan format JPG/MP4 sesuai standar IG.`,
        });
      }
    }

    // Step 3: Publish Container
    const pubParams = new URLSearchParams();
    pubParams.set('creation_id', creationId);
    pubParams.set('access_token', igAccessToken);

    const pubRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media_publish`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: pubParams.toString(),
      }
    );
    const pubJson = await pubRes.json();
    if (!pubRes.ok || !pubJson?.id) {
      return sendJson(res, 200, {
        ok: false,
        error: pubJson?.error?.message || 'Gagal mempublikasikan konten ke Instagram.',
      });
    }

    const igMediaId = String(pubJson.id);
    let igPermalink = '';
    try {
      const linkRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(igMediaId)}?fields=permalink&access_token=${encodeURIComponent(igAccessToken)}`
      );
      const linkJson = await linkRes.json();
      if (linkJson?.permalink) igPermalink = String(linkJson.permalink);
    } catch {
      // Optional permalink lookup
    }

    return sendJson(res, 200, { ok: true, igMediaId, igPermalink });
  } catch (err) {
    return sendJson(res, 200, {
      ok: false,
      error: err instanceof Error ? err.message : 'Koneksi ke Instagram Graph API gagal.',
    });
  }
}

// =========================================================
// LIVE BILINGUAL PRICELIST PDF & WHATSAPP AUTO-REPLY WEBHOOK
// =========================================================
const DEFAULT_WA_PACKAGES = [
  {
    name: 'Signature Bridal',
    tag: 'Bridal',
    price: 7500000,
    duration: '3.5 – 4 Jam · Akad & Resepsi',
    sampleImage: '/images/look-kebaya.jpg',
    features: [
      'Skin prep luxury (hydrating mask & lymphatic massage)',
      'Full complexion waterproof tahan hingga 14 jam',
      'Retouch 1x saat pergantian busana / resepsi',
      'Bulu mata premium custom & hairdo / hijab styling',
      'Konsultasi moodboard & shade matching H-14',
    ],
  },
  {
    name: 'Engagement & Editorial',
    tag: 'Soft Glam',
    price: 2500000,
    duration: '2 – 2.5 Jam',
    sampleImage: '/images/look-soft-glam.jpg',
    features: [
      'Skin prep menyesuaikan jenis kulit & pencahayaan kamera',
      'Pilihan look: Korean Dewy, Soft Glam, atau Classic Bold',
      'Bulu mata natural-fluffy & hairdo / hijabdo modern',
      'Produk high-end (Armani, Dior, Charlotte Tilbury)',
      'Mini touch-up kit untuk klien',
    ],
  },
  {
    name: 'Graduation & Party',
    tag: 'Fresh & Long-Wear',
    price: 1200000,
    duration: '1.5 Jam',
    sampleImage: '/images/look-graduation.jpg',
    features: [
      'Complexion ringan & foto-friendly (zero flashback)',
      'Bentuk alis presisi natural & blush merona sehat',
      'Lip combo tahan makan & minum',
      'Include simple hair styling / hijab rapi',
      'Tersedia layanan home service area kota',
    ],
  },
];

const waRuntimeConfig = {
  enabled: true,
  phoneNumberId: (process.env.WA_PHONE_NUMBER_ID || '').trim(),
  accessToken: (process.env.WA_ACCESS_TOKEN || '').trim(),
  verifyToken: (process.env.WA_VERIFY_TOKEN || 'byagnayu-wa-verify').trim(),
  brandName: 'Makeupartist.Byagnayu',
  publicBaseUrl: 'https://makeupartist-byagnayu.cloud.run',
  footerPhone: '+62 851 1058 1099',
  footerInstagram: '@makeupartist.byagnayu',
  footerThreads: '@makeupartist.byagnayu',
  footerEmail: 'makeupartistbyagungayu@gmail.com',
  customGreeting: '',
  packages: DEFAULT_WA_PACKAGES,
};

const waReplyCooldown = new Map();
const WA_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours per sender

function buildDefaultWaGreetingText(baseUrl) {
  const cleanOrigin = (baseUrl || waRuntimeConfig.publicBaseUrl).replace(/\/+$/, '');
  return [
    `Halo, terima kasih telah menghubungi *Makeupartist.Byagnayu* 🤍`,
    `Silakan kunjungi informasi lengkap layanan kami di bawah ini:`,
    ``,
    `🌐 *Website & Portofolio:*`,
    cleanOrigin,
    ``,
    `📅 *Link Reservasi Jadwal:*`,
    `${cleanOrigin}/?reserve=1`,
    ``,
    `📄 *Daftar Paket & Layanan :*`,
    `${cleanOrigin}/api/pricelist.pdf`,
    ``,
    `Kami akan segera membalas pesan Anda.`,
    `——————————————`,
    ``,
    `Hello, thank you for contacting *Makeupartist.Byagnayu* 🤍`,
    `Please explore our full portfolio, booking link, and bilingual rate card below:`,
    ``,
    `🌐 *Website & Portfolio:*`,
    cleanOrigin,
    ``,
    `📅 *Direct Reservation Link:*`,
    `${cleanOrigin}/?reserve=1`,
    ``,
    `📄 *Service Packages & Rate Card :*`,
    `${cleanOrigin}/api/pricelist.pdf`,
    ``,
    `We will reply to your message shortly.`,
  ].join('\n');
}

const PRICELIST_ID_TO_EN = {
  '3.5 – 4 Jam · Akad & Resepsi': '3.5 - 4 Hours · Ceremony & Reception',
  '3.5 - 4 Jam · Akad & Resepsi': '3.5 - 4 Hours · Ceremony & Reception',
  '2 – 2.5 Jam': '2 - 2.5 Hours',
  '2 - 2.5 Jam': '2 - 2.5 Hours',
  '1.5 Jam': '1.5 Hours',
  'Skin prep luxury (hydrating mask & lymphatic massage)':
    'Luxury skin prep (hydrating mask & lymphatic massage)',
  'Luxury skin prep (hydrating mask & lymphatic massage)':
    'Luxury skin prep (hydrating mask & lymphatic massage)',
  'Full complexion waterproof tahan hingga 14 jam':
    'Full waterproof complexion lasting up to 14 hours',
  'Full waterproof complexion tahan hingga 14 jam':
    'Full waterproof complexion lasting up to 14 hours',
  'Retouch 1x saat pergantian busana / resepsi':
    '1x touch-up during outfit change / reception',
  '1x touch-up saat ganti busana / resepsi':
    '1x touch-up during outfit change / reception',
  'Bulu mata premium custom & hairdo / hijab styling':
    'Custom premium lashes & hairdo / hijab styling',
  'Custom premium lashes & hairdo / hijab styling':
    'Custom premium lashes & hairdo / hijab styling',
  'Konsultasi moodboard & shade matching H-14':
    'Moodboard consultation & shade matching (D-14)',
  'Konsultasi moodboard & shade matching (H-14)':
    'Moodboard consultation & shade matching (D-14)',
  'Skin prep menyesuaikan jenis kulit & pencahayaan kamera':
    'Tailored skin prep matched to skin type & camera lighting',
  'Skin prep khusus sesuai jenis kulit & pencahayaan kamera':
    'Tailored skin prep matched to skin type & camera lighting',
  'Pilihan look: Korean Dewy, Soft Glam, atau Classic Bold':
    'Look options: Korean Dewy, Soft Glam, or Classic Bold',
  'Bulu mata natural-fluffy & hairdo / hijabdo modern':
    'Natural-fluffy lashes & modern hairdo / hijab styling',
  'Lashes natural-fluffy & hairdo / hijab modern':
    'Natural-fluffy lashes & modern hairdo / hijab styling',
  'Produk high-end (Armani, Dior, Charlotte Tilbury)':
    'High-end luxury products (Armani, Dior, Charlotte Tilbury)',
  'Produk high-end luxury (Armani, Dior, Charlotte Tilbury)':
    'High-end luxury products (Armani, Dior, Charlotte Tilbury)',
  'Mini touch-up kit untuk klien':
    'Complimentary mini touch-up kit for client',
  'Free mini touch-up kit untuk klien':
    'Complimentary mini touch-up kit for client',
  'Complexion ringan & foto-friendly (zero flashback)':
    'Lightweight, photo-friendly complexion (zero flashback)',
  'Complexion ringan & tahan kamera (anti flashback)':
    'Lightweight, photo-friendly complexion (zero flashback)',
  'Bentuk alis presisi natural & blush merona sehat':
    'Natural precision brows & healthy radiant blush',
  'Alis natural presisi & blush glowing sehat':
    'Natural precision brows & healthy radiant blush',
  'Lip combo tahan makan & minum':
    'Transfer-resistant lip combo (food & drink proof)',
  'Transfer-resistant lip combo':
    'Transfer-resistant lip combo',
  'Include simple hair styling / hijab rapi':
    'Includes simple hair styling / neat hijab styling',
  'Termasuk hair styling simple / hijab rapi':
    'Includes simple hair styling / neat hijab styling',
  'Tersedia layanan home service area kota':
    'In-city home service available',
  'Tersedia layanan home service dalam kota':
    'In-city home service available',
};

function translatePricelistLineToEn(text) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (PRICELIST_ID_TO_EN[clean]) return PRICELIST_ID_TO_EN[clean];
  // Normalize dashes/spaces for fallback lookup
  const norm = clean.replace(/\s+/g, ' ').replace(/[–—]/g, '-');
  for (const [k, v] of Object.entries(PRICELIST_ID_TO_EN)) {
    if (k.replace(/\s+/g, ' ').replace(/[–—]/g, '-').toLowerCase() === norm.toLowerCase()) {
      return v;
    }
  }
  if (/\bJam\b/i.test(clean)) return clean.replace(/\bJam\b/gi, 'Hours');
  return '';
}

function loadServerImageDataUri(sampleImage, pkgIndex) {
  const fallbackPaths = [
    '/images/look-kebaya.jpg',
    '/images/look-soft-glam.jpg',
    '/images/look-graduation.jpg',
    '/images/look-evening.jpg',
    '/images/hero-bridal.jpg',
  ];
  const src = String(sampleImage || '').trim() || fallbackPaths[pkgIndex % fallbackPaths.length];

  if (src.startsWith('data:image/')) {
    const fmt = src.startsWith('data:image/png') ? 'PNG' : 'JPEG';
    return { dataUri: src, format: fmt };
  }

  const rel = src.replace(/^\/+/, '');
  const candidates = [
    path.join(distDir, rel),
    path.join(__dirname, 'public', rel),
    path.join(distDir, fallbackPaths[pkgIndex % fallbackPaths.length].replace(/^\/+/, '')),
    path.join(__dirname, 'public', fallbackPaths[pkgIndex % fallbackPaths.length].replace(/^\/+/, '')),
  ];

  for (const filePath of candidates) {
    if (fs.existsSync(filePath) && !fs.statSync(filePath).isDirectory()) {
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.jpg' || ext === '.jpeg' || ext === '.png') {
        const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
        const fmt = ext === '.png' ? 'PNG' : 'JPEG';
        const b64 = fs.readFileSync(filePath).toString('base64');
        return { dataUri: `data:${mime};base64,${b64}`, format: fmt };
      }
    }
  }
  return null;
}

const FIRESTORE_SITE_CONTENT_URL =
  'https://firestore.googleapis.com/v1/projects/adept-shelter-1vg3r/databases/byagnayu-mua-db/documents/siteContent/main';

function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return arr.map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const out = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchLiveSiteContentFromFirestore() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const resp = await fetch(FIRESTORE_SITE_CONTENT_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const json = await resp.json();
    const fields = json?.fields;
    if (!fields || typeof fields !== 'object') return null;

    const rawPackages = decodeFirestoreValue(fields.packages);
    const packages = Array.isArray(rawPackages)
      ? rawPackages
          .filter((p) => p && typeof p === 'object' && String(p.name || '').trim())
          .map((p) => ({
            name: String(p.name || '').trim(),
            price: Number(p.price) || 0,
            duration: String(p.duration || '').trim(),
            sampleImage: String(p.sampleImage || '').trim(),
            features: Array.isArray(p.features)
              ? p.features.map((f) => String(f || '').trim()).filter(Boolean)
              : [],
          }))
      : [];

    return {
      brandName: String(decodeFirestoreValue(fields.brandName) || '').trim(),
      footerPhone: String(decodeFirestoreValue(fields.footerPhone) || '').trim(),
      footerInstagram: String(decodeFirestoreValue(fields.footerInstagram) || '').trim(),
      footerThreads: String(decodeFirestoreValue(fields.footerThreads) || '').trim(),
      footerEmail: String(decodeFirestoreValue(fields.footerEmail) || '').trim(),
      packages,
    };
  } catch {
    return null;
  }
}

function buildBilingualPricelistPdfBuffer(_origin, liveSite = null) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentW = pageW - marginX * 2;
  const year = new Date().getFullYear();

  const brandName =
    liveSite?.brandName || waRuntimeConfig.brandName || 'Makeupartist.Byagnayu';
  const footerPhone =
    liveSite?.footerPhone || waRuntimeConfig.footerPhone || '';
  const footerInstagram =
    liveSite?.footerInstagram || waRuntimeConfig.footerInstagram || '';
  const footerThreads =
    liveSite?.footerThreads || waRuntimeConfig.footerThreads || '';
  const footerEmail =
    liveSite?.footerEmail || waRuntimeConfig.footerEmail || '';

  const drawEditorialMasthead = () => {
    // Minimalist white editorial masthead with subtle top hairline
    doc.setFillColor(17, 17, 17);
    doc.rect(0, 0, pageW, 2.2, 'F');

    doc.setFont('times', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(17, 17, 17);
    doc.text(brandName.toUpperCase(), marginX, 15.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(115, 115, 115);
    doc.text('PROFESSIONAL  ·  CERTIFICATED  ·  OFFICIAL RATE CARD', marginX, 20.8);

    // Right-aligned edition + bilingual price validity notice
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(17, 17, 17);
    doc.text(`EDITION ${year}`, marginX + contentW, 11.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.0);
    doc.setTextColor(40, 40, 40);
    doc.text(`Harga berlaku mulai 1 Januari ${year}`, marginX + contentW, 16.2, {
      align: 'right',
    });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.6);
    doc.setTextColor(115, 115, 115);
    doc.text(`Prices valid starting January 1, ${year}`, marginX + contentW, 20.4, {
      align: 'right',
    });

    doc.setDrawColor(20, 20, 20);
    doc.setLineWidth(0.35);
    doc.line(marginX, 24.5, marginX + contentW, 24.5);
  };

  drawEditorialMasthead();
  let y = 31;

  const pkgs =
    Array.isArray(liveSite?.packages) && liveSite.packages.length > 0
      ? liveSite.packages
      : Array.isArray(waRuntimeConfig.packages) && waRuntimeConfig.packages.length > 0
      ? waRuntimeConfig.packages
      : DEFAULT_WA_PACKAGES;

  const photoW = 45;
  const photoH = 60;
  const gapX = 7;
  const rightX = marginX + photoW + gapX;
  const rightW = contentW - photoW - gapX;

  pkgs.forEach((pkg, idx) => {
    const feats = Array.isArray(pkg.features)
      ? pkg.features.filter((f) => String(f || '').trim())
      : [];
    const estTextH = 18 + feats.length * 7.4;
    const cardH = Math.max(photoH, estTextH);

    if (y + cardH > pageH - 36) {
      doc.addPage();
      drawEditorialMasthead();
      y = 30;
    }

    // Left: Exact 3:4 Portrait Portfolio Photo with whisper-thin editorial border
    const imgInfo = loadServerImageDataUri(pkg.sampleImage, idx);
    if (imgInfo) {
      try {
        doc.addImage(imgInfo.dataUri, imgInfo.format, marginX, y, photoW, photoH, undefined, 'FAST');
      } catch {
        doc.setFillColor(242, 242, 242);
        doc.rect(marginX, y, photoW, photoH, 'F');
      }
    } else {
      doc.setFillColor(242, 242, 242);
      doc.rect(marginX, y, photoW, photoH, 'F');
    }
    doc.setDrawColor(228, 228, 228);
    doc.setLineWidth(0.25);
    doc.rect(marginX, y, photoW, photoH, 'S');

    // Right: Minimalist Editorial Typography
    let ty = y + 5.5;

    // Package Title (Editorial Serif) + Price (Right-aligned)
    doc.setFont('times', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(17, 17, 17);
    doc.text(String(pkg.name || 'Service Package'), rightX, ty);

    const priceStr = `IDR ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(
      Number(pkg.price) || 0
    )}`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(17, 17, 17);
    doc.text(priceStr, rightX + rightW, ty, { align: 'right' });
    ty += 4.2;

    // Duration (ID / EN)
    if (pkg.duration) {
      const durId = String(pkg.duration).trim().replace(/[–—]/g, '-');
      const durEn = translatePricelistLineToEn(pkg.duration).replace(/[–—]/g, '-');
      const durLine =
        durEn && durEn !== durId && !durId.includes('/') ? `${durId}  |  ${durEn}` : durId;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(105, 105, 105);
      doc.text(durLine, rightX, ty);
      ty += 3.2;
    }

    // Subtle Hairline Divider
    doc.setDrawColor(232, 232, 232);
    doc.setLineWidth(0.25);
    doc.line(rightX, ty, rightX + rightW, ty);
    ty += 4.0;

    // Features (ID + EN paired cleanly, iOS-safe ASCII bullets)
    feats.forEach((f) => {
      const idText = String(f).trim();
      const enText = translatePricelistLineToEn(idText);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(26, 26, 26);
      const idLines = doc.splitTextToSize(`-  ${idText}`, rightW);
      doc.text(idLines, rightX, ty);
      ty += idLines.length * 3.3;

      if (enText && enText !== idText) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(6.8);
        doc.setTextColor(115, 115, 115);
        const enLines = doc.splitTextToSize(`   ${enText}`, rightW);
        doc.text(enLines, rightX, ty);
        ty += enLines.length * 3.0;
      }
      ty += 1.0;
    });

    y += Math.max(photoH, ty - y) + 6.0;

    if (idx < pkgs.length - 1) {
      doc.setDrawColor(236, 236, 236);
      doc.setLineWidth(0.25);
      doc.line(marginX, y - 3.0, marginX + contentW, y - 3.0);
    }
  });

  // Minimalist Editorial Payment, Terms & Contact Footer (aligned with Invoice)
  const footerH = 48;
  if (y + footerH > pageH - 8) {
    doc.addPage();
    drawEditorialMasthead();
    y = 32;
  } else {
    y = Math.max(y + 2, pageH - footerH - 8);
  }

  doc.setDrawColor(20, 20, 20);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, marginX + contentW, y);
  y += 3.5;

  // Payment Method Strip (matching Invoice)
  doc.setFillColor(247, 247, 247);
  doc.setDrawColor(228, 228, 228);
  doc.setLineWidth(0.2);
  doc.rect(marginX, y, contentW, 11.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(90, 90, 90);
  doc.text('METODE PEMBAYARAN / PAYMENT METHOD (BANK TRANSFER)', marginX + 3.5, y + 4.3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(17, 17, 17);
  doc.text(
    'Bank Mandiri  ·  a.n. I Gusti Agung Ayu Iswara  ·  No. Rek / Acc No: 1450015803519',
    marginX + 3.5,
    y + 9.0
  );
  y += 15.5;

  const colW = (contentW - 8) / 2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.0);
  doc.setTextColor(17, 17, 17);
  doc.text('SYARAT & KETENTUAN (ID)', marginX, y);
  doc.text('TERMS & CONDITIONS (EN)', marginX + colW + 8, y);
  y += 3.8;

  const termsId = [
    '- Slot dikunci setelah pembayaran DP 50%.',
    '- Pembatalan menyebabkan DP hangus (non-refundable).',
    '- Pelunasan paling lambat H-1 pukul 17:00 WIB.',
    '- Tersedia home service & tambahan makeup keluarga.',
  ];
  const termsEn = [
    '- Slot is secured upon receipt of a 50% down payment (DP).',
    '- Cancellations result in forfeiture of the DP (non-refundable).',
    '- Final payment is due no later than D-1 at 17:00 WIB.',
    '- Home service & additional family makeup available.',
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.9);
  doc.setTextColor(75, 75, 75);
  let tyId = y;
  termsId.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, colW);
    doc.text(wrapped, marginX, tyId);
    tyId += wrapped.length * 3.4;
  });
  let tyEn = y;
  termsEn.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, colW);
    doc.text(wrapped, marginX + colW + 8, tyEn);
    tyEn += wrapped.length * 3.4;
  });

  y = Math.max(tyId, tyEn) + 2.5;
  doc.setDrawColor(235, 235, 235);
  doc.setLineWidth(0.2);
  doc.line(marginX, y, marginX + contentW, y);
  y += 4.3;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.0);
  doc.setTextColor(35, 35, 35);
  const contactLine = [
    footerPhone ? `WA: ${footerPhone}` : '',
    footerInstagram ? `IG: ${footerInstagram}` : '',
    footerThreads ? `Threads: ${footerThreads}` : '',
    footerEmail ? `Email: ${footerEmail}` : '',
  ]
    .filter(Boolean)
    .join('   ·   ');
  doc.text(contactLine, pageW / 2, y, { align: 'center' });

  const arrayBuf = doc.output('arraybuffer');
  return Buffer.from(arrayBuf);
}

async function handleGetPricelistPdf(req, res) {
  try {
    const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
    const host = String(req.headers.host || 'makeupartist-byagnayu.cloud.run');
    const origin = host.includes('localhost') ? waRuntimeConfig.publicBaseUrl : `${proto}://${host}`;
    const liveSite = await fetchLiveSiteContentFromFirestore();
    const pdfBuf = buildBilingualPricelistPdfBuffer(origin, liveSite);
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="Pricelist-MakeUp-Artist-Byagnayu.pdf"',
      'Cache-Control': 'no-cache, max-age=0, must-revalidate',
      'Content-Length': pdfBuf.length,
    });
    res.end(pdfBuf);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to generate pricelist PDF',
    });
  }
}

function handleGetWaConfig(_req, res) {
  return sendJson(res, 200, {
    enabled: waRuntimeConfig.enabled,
    configured: Boolean(waRuntimeConfig.phoneNumberId && waRuntimeConfig.accessToken),
    verifyToken: waRuntimeConfig.verifyToken,
    webhookUrl: `${waRuntimeConfig.publicBaseUrl}/api/whatsapp/webhook`,
    pricelistPdfUrl: `${waRuntimeConfig.publicBaseUrl}/api/pricelist.pdf`,
  });
}

async function handleSaveWaConfig(req, res) {
  try {
    const body = await readJsonBody(req);
    if (typeof body.enabled === 'boolean') waRuntimeConfig.enabled = body.enabled;
    if (typeof body.phoneNumberId === 'string' && body.phoneNumberId.trim()) {
      waRuntimeConfig.phoneNumberId = body.phoneNumberId.trim();
    }
    if (typeof body.accessToken === 'string' && body.accessToken.trim()) {
      waRuntimeConfig.accessToken = body.accessToken.trim();
    }
    if (typeof body.verifyToken === 'string' && body.verifyToken.trim()) {
      waRuntimeConfig.verifyToken = body.verifyToken.trim();
    }
    if (typeof body.brandName === 'string' && body.brandName.trim()) {
      waRuntimeConfig.brandName = body.brandName.trim();
    }
    if (typeof body.footerPhone === 'string') waRuntimeConfig.footerPhone = body.footerPhone.trim();
    if (typeof body.footerInstagram === 'string') waRuntimeConfig.footerInstagram = body.footerInstagram.trim();
    if (typeof body.footerThreads === 'string') waRuntimeConfig.footerThreads = body.footerThreads.trim();
    if (typeof body.footerEmail === 'string') waRuntimeConfig.footerEmail = body.footerEmail.trim();
    if (typeof body.customGreeting === 'string') waRuntimeConfig.customGreeting = body.customGreeting.trim();
    if (Array.isArray(body.packages) && body.packages.length > 0) {
      waRuntimeConfig.packages = body.packages.slice(0, 30);
    }
    return sendJson(res, 200, {
      ok: true,
      configured: Boolean(waRuntimeConfig.phoneNumberId && waRuntimeConfig.accessToken),
      webhookUrl: `${waRuntimeConfig.publicBaseUrl}/api/whatsapp/webhook`,
      pricelistPdfUrl: `${waRuntimeConfig.publicBaseUrl}/api/pricelist.pdf`,
    });
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Invalid payload' });
  }
}

function handleWaWebhookVerify(req, res) {
  const fullUrl = new URL(req.url || '/', 'http://localhost');
  const mode = fullUrl.searchParams.get('hub.mode');
  const token = fullUrl.searchParams.get('hub.verify_token');
  const challenge = fullUrl.searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === waRuntimeConfig.verifyToken && challenge) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(challenge);
    return;
  }
  res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Forbidden');
}

async function handleWaWebhookIncoming(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  // Always acknowledge Meta webhook immediately with 200 OK
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ received: true }));

  if (!waRuntimeConfig.enabled || !waRuntimeConfig.phoneNumberId || !waRuntimeConfig.accessToken) {
    return;
  }

  try {
    const entries = Array.isArray(body?.entry) ? body.entry : [];
    const now = Date.now();
    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const ch of changes) {
        const messages = Array.isArray(ch?.value?.messages) ? ch.value.messages : [];
        for (const msg of messages) {
          const from = String(msg?.from || '').trim();
          if (!from) continue;

          const lastSent = waReplyCooldown.get(from) || 0;
          if (now - lastSent < WA_COOLDOWN_MS) continue;
          waReplyCooldown.set(from, now);

          const textBody =
            waRuntimeConfig.customGreeting ||
            buildDefaultWaGreetingText(waRuntimeConfig.publicBaseUrl);
          const apiUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(
            waRuntimeConfig.phoneNumberId
          )}/messages`;

          // 1. Send Bilingual Welcome Message (Website + Reservation Link + PDF Link)
          await fetch(apiUrl, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${waRuntimeConfig.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: from,
              type: 'text',
              text: { preview_url: true, body: textBody },
            }),
          });

          // 2. Send Direct Bilingual Service Packages PDF Attachment
          await fetch(apiUrl, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${waRuntimeConfig.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: from,
              type: 'document',
              document: {
                link: `${waRuntimeConfig.publicBaseUrl}/api/pricelist.pdf`,
                filename: 'Pricelist-MakeUp-Artist-Byagnayu-ID-EN.pdf',
                caption: 'Daftar Paket & Layanan / Service Packages & Rate Card (ID & EN)',
              },
            }),
          });
        }
      }
    }
  } catch (err) {
    console.warn('WA auto-reply webhook error:', err instanceof Error ? err.message : String(err));
  }
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'POST' && urlPath === '/api/send-invoice-email') {
    handleSendInvoiceEmail(req, res);
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/suggest-journal') {
    handleSuggestJournal(req, res);
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/ai-assistant') {
    handleAiAssistant(req, res);
    return;
  }

  if (req.method === 'GET' && urlPath === '/api/ig-status') {
    handleIgStatus(req, res);
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/instagram/publish') {
    handleInstagramPublish(req, res);
    return;
  }

  if (req.method === 'GET' && urlPath === '/api/pricelist.pdf') {
    handleGetPricelistPdf(req, res);
    return;
  }

  if (req.method === 'GET' && urlPath === '/api/whatsapp/config') {
    handleGetWaConfig(req, res);
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/whatsapp/config') {
    handleSaveWaConfig(req, res);
    return;
  }

  if (req.method === 'GET' && urlPath === '/api/whatsapp/webhook') {
    handleWaWebhookVerify(req, res);
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/whatsapp/webhook') {
    handleWaWebhookIncoming(req, res);
    return;
  }

  if (req.method === 'GET' && urlPath.startsWith('/api/temp-media/')) {
    const mediaId = decodeURIComponent(urlPath.slice('/api/temp-media/'.length));
    handleGetTempMedia(req, res, mediaId);
    return;
  }

  let filePath = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath);

  if (!filePath.startsWith(distDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Makeupartist.byagnayu listening on port ${port}`);
});
