import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';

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

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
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

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'POST' && urlPath === '/api/send-invoice-email') {
    handleSendInvoiceEmail(req, res);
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
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Makeupartist.byagnayu listening on port ${port}`);
});
