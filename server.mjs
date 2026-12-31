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
    price: 7500000,
    duration: '3.5 - 4 Jam · Akad & Resepsi / Ceremony & Reception',
    features: [
      'Luxury skin prep (hydrating mask & lymphatic massage)',
      'Full waterproof complexion tahan hingga 14 jam / up to 14 hrs',
      '1x touch-up saat ganti busana / outfit change',
      'Custom premium lashes & hairdo / hijab styling',
      'Konsultasi moodboard & shade matching (H-14 / D-14)',
    ],
  },
  {
    name: 'Editorial & Prewedding',
    price: 3800000,
    duration: '2 - 2.5 Jam / Hours',
    features: [
      'Skin prep khusus sesuai jenis kulit & pencahayaan kamera',
      'Pilihan look: Korean Dewy, Soft Glam, atau Classic Bold',
      'Lashes natural-fluffy & hairdo / hijab modern',
      'Produk high-end luxury (Armani, Dior, Charlotte Tilbury)',
      'Free mini touch-up kit untuk klien',
    ],
  },
  {
    name: 'Graduation & Engagement',
    price: 1850000,
    duration: '1.5 Jam / Hours',
    features: [
      'Complexion ringan & tahan kamera (anti flashback)',
      'Alis natural presisi & blush glowing sehat',
      'Transfer-resistant lip combo',
      'Termasuk hair styling simple / hijab rapi',
      'Tersedia layanan home service dalam kota',
    ],
  },
];

const waRuntimeConfig = {
  enabled: true,
  phoneNumberId: (process.env.WA_PHONE_NUMBER_ID || '').trim(),
  accessToken: (process.env.WA_ACCESS_TOKEN || '').trim(),
  verifyToken: (process.env.WA_VERIFY_TOKEN || 'byagnayu-wa-verify').trim(),
  brandName: 'Make Up Artist Byagnayu',
  publicBaseUrl: 'https://makeupartist-byagnayu.cloud.run',
  footerPhone: '+62 812-3456-7890',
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
  'Luxury skin prep (hydrating mask & lymphatic massage)':
    'Luxury skin prep (hydrating mask & lymphatic massage)',
  'Full waterproof complexion tahan hingga 14 jam':
    'Full waterproof complexion lasting up to 14 hours',
  '1x touch-up saat ganti busana / resepsi':
    '1x touch-up during outfit change / reception',
  'Custom premium lashes & hairdo / hijab styling':
    'Custom premium lashes & hairdo / hijab styling',
  'Konsultasi moodboard & shade matching (H-14)':
    'Moodboard consultation & shade matching (D-14)',
  'Skin prep khusus sesuai jenis kulit & pencahayaan kamera':
    'Tailored skin prep matched to skin type & camera lighting',
  'Pilihan look: Korean Dewy, Soft Glam, atau Classic Bold':
    'Look options: Korean Dewy, Soft Glam, or Classic Bold',
  'Lashes natural-fluffy & hairdo / hijab modern':
    'Natural-fluffy lashes & modern hairdo / hijab styling',
  'Produk high-end luxury (Armani, Dior, Charlotte Tilbury)':
    'High-end luxury products (Armani, Dior, Charlotte Tilbury)',
  'Free mini touch-up kit untuk klien':
    'Complimentary mini touch-up kit for client',
  'Complexion ringan & tahan kamera (anti flashback)':
    'Lightweight, photo-friendly complexion (zero flashback)',
  'Alis natural presisi & blush glowing sehat':
    'Natural precision brows & healthy radiant blush',
  'Transfer-resistant lip combo':
    'Transfer-resistant lip combo',
  'Termasuk hair styling simple / hijab rapi':
    'Includes simple hair styling / neat hijab styling',
  'Tersedia layanan home service dalam kota':
    'In-city home service available',
};

function translatePricelistLineToEn(text) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (PRICELIST_ID_TO_EN[clean]) return PRICELIST_ID_TO_EN[clean];
  if (/\bJam\b/i.test(clean)) return clean.replace(/\bJam\b/gi, 'Hours');
  return '';
}

function buildBilingualPricelistPdfBuffer(origin) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentW = pageW - marginX * 2;
  const year = new Date().getFullYear();
  const cleanOrigin = (origin || waRuntimeConfig.publicBaseUrl).replace(/\/+$/, '');

  const drawHeader = () => {
    doc.setFillColor(17, 17, 17);
    doc.rect(0, 0, pageW, 28, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text(waRuntimeConfig.brandName || 'Make Up Artist Byagnayu', marginX, 12.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(215, 215, 215);
    doc.text(`DAFTAR PAKET & LAYANAN  ·  SERVICE PACKAGES & RATE CARD (${year})`, marginX, 19);
    doc.setFontSize(7.4);
    doc.setTextColor(180, 180, 180);
    doc.text('BILINGUAL EDITION · BAHASA INDONESIA & ENGLISH', marginX, 24);
  };

  drawHeader();
  let y = 36;

  doc.setFillColor(246, 246, 246);
  doc.setDrawColor(220, 220, 220);
  doc.roundedRect(marginX, y, contentW, 17, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(17, 17, 17);
  doc.text('WEBSITE & PORTOFOLIO / PORTFOLIO:', marginX + 4, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.textWithLink(cleanOrigin, marginX + 64, y + 6, { url: cleanOrigin });
  doc.setFont('helvetica', 'bold');
  doc.text('RESERVASI LANGSUNG / DIRECT BOOKING:', marginX + 4, y + 12.5);
  doc.setFont('helvetica', 'normal');
  doc.textWithLink(`${cleanOrigin}/?reserve=1`, marginX + 68, y + 12.5, {
    url: `${cleanOrigin}/?reserve=1`,
  });
  y += 23;

  const pkgs = Array.isArray(waRuntimeConfig.packages) && waRuntimeConfig.packages.length > 0
    ? waRuntimeConfig.packages
    : DEFAULT_WA_PACKAGES;

  pkgs.forEach((pkg, idx) => {
    const feats = Array.isArray(pkg.features) ? pkg.features.filter((f) => String(f || '').trim()) : [];
    const estH = 24 + feats.length * 8.5;
    if (y + estH > pageH - 28) {
      doc.addPage();
      drawHeader();
      y = 36;
    }

    doc.setFillColor(20, 20, 20);
    doc.rect(marginX, y, contentW, 8.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(255, 255, 255);
    const num = String(idx + 1).padStart(2, '0');
    doc.text(`${num}  ·  ${String(pkg.name || 'Service Package')}`, marginX + 3.5, y + 5.8);
    const priceStr = `IDR ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(pkg.price) || 0)}`;
    doc.text(priceStr, marginX + contentW - 3.5, y + 5.8, { align: 'right' });
    y += 12.5;

    if (pkg.duration) {
      const durId = String(pkg.duration).trim();
      const durEn = translatePricelistLineToEn(durId);
      const durLine = durEn && durEn !== durId && !durId.includes('/') ? `${durId}  /  ${durEn}` : durId;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(85, 85, 85);
      doc.text(`Durasi / Duration: ${durLine}`, marginX + 2, y);
      y += 5.2;
    }

    feats.forEach((f) => {
      const idText = String(f).trim();
      const enText = translatePricelistLineToEn(idText);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(25, 25, 25);
      const lines = doc.splitTextToSize(`•  ${idText}`, contentW - 6);
      doc.text(lines, marginX + 3, y);
      y += lines.length * 4.1;

      if (enText && enText !== idText) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(105, 105, 105);
        const enLines = doc.splitTextToSize(`   ${enText}`, contentW - 6);
        doc.text(enLines, marginX + 3, y);
        y += enLines.length * 3.7;
      }
      y += 0.8;
    });

    y += 4;
    doc.setDrawColor(230, 230, 230);
    doc.line(marginX, y, marginX + contentW, y);
    y += 6;
  });

  if (y + 32 > pageH - 12) {
    doc.addPage();
    drawHeader();
    y = 36;
  }

  doc.setFillColor(248, 248, 248);
  doc.setDrawColor(220, 220, 220);
  doc.roundedRect(marginX, y, contentW, 28, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(17, 17, 17);
  doc.text('KETENTUAN RESERVASI  /  BOOKING POLICY', marginX + 4, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(55, 55, 55);
  doc.text(
    doc.splitTextToSize(
      'ID: DP 50% untuk mengunci tanggal acara (non-refundable). Pelunasan H-1 sebelum acara. Tersedia home service & makeup keluarga.',
      contentW - 8
    ),
    marginX + 4,
    y + 10.5
  );
  doc.text(
    doc.splitTextToSize(
      'EN: 50% down payment required to lock your event date (non-refundable). Balance due D-1. Home service & family makeup available.',
      contentW - 8
    ),
    marginX + 4,
    y + 18.5
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(17, 17, 17);
  const contactLine = [
    waRuntimeConfig.footerPhone ? `WA: ${waRuntimeConfig.footerPhone}` : '',
    waRuntimeConfig.footerInstagram ? `IG: ${waRuntimeConfig.footerInstagram}` : '',
    waRuntimeConfig.footerThreads ? `Threads: ${waRuntimeConfig.footerThreads}` : '',
    waRuntimeConfig.footerEmail ? `Email: ${waRuntimeConfig.footerEmail}` : '',
  ]
    .filter(Boolean)
    .join('  ·  ');
  doc.text(contactLine, marginX + 4, y + 25.5);

  const arrayBuf = doc.output('arraybuffer');
  return Buffer.from(arrayBuf);
}

function handleGetPricelistPdf(req, res) {
  try {
    const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
    const host = String(req.headers.host || 'makeupartist-byagnayu.cloud.run');
    const origin = host.includes('localhost') ? waRuntimeConfig.publicBaseUrl : `${proto}://${host}`;
    const pdfBuf = buildBilingualPricelistPdfBuffer(origin);
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="Pricelist-MakeUp-Artist-Byagnayu-ID-EN.pdf"',
      'Cache-Control': 'public, max-age=300',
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
