import { jsPDF } from 'jspdf';
import { formatIDR, type SiteContent } from '../data/studioData';
import { localizeCmsText } from './websiteI18n';

function esc(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatEditorialPrice(amount: number): string {
  const num = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(amount || 0);
  return `IDR ${num}`;
}

export function buildPricelistPrintHtml(content: SiteContent): string {
  const editionYear = new Date().getFullYear();
  const rowsHtml = content.packages
    .map((pkg, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const isReversed = idx % 2 === 1;
      const features = (pkg.features || []).filter((f) => f.trim());
      return `
      <article class="pl-row ${isReversed ? 'pl-row-rev' : ''} ${pkg.featured ? 'pl-row-featured' : ''}">
        <div class="pl-media">
          ${
            pkg.sampleImage
              ? `<img src="${esc(pkg.sampleImage)}" alt="${esc(pkg.name)}" />`
              : `<div class="pl-media-empty">${num}</div>`
          }
          ${pkg.featured ? `<span class="pl-featured-flag">Signature Selection</span>` : ''}
        </div>
        <div class="pl-copy">
          <div class="pl-meta-top">
            <span class="pl-num">${num}</span>
            <span class="pl-tag">${esc(pkg.tag || 'Service Package')}</span>
          </div>
          <div class="pl-title-row">
            <div>
              <h2 class="pl-name">${esc(pkg.name)}</h2>
              <div class="pl-duration">${esc(pkg.duration)}</div>
            </div>
            <div class="pl-price-wrap">
              <div class="pl-price-label">Investment</div>
              <div class="pl-price">${formatEditorialPrice(pkg.price)}</div>
            </div>
          </div>
          <div class="pl-rule"></div>
          <ul class="pl-list">
            ${features.map((f) => `<li><span class="pl-dash">&mdash;</span><span>${esc(f)}</span></li>`).join('')}
          </ul>
        </div>
      </article>`;
    })
    .join('');

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Rate Card — ${esc(content.brandName)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      background: #ececec;
      color: #111111;
      padding: 28px 18px 48px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .actions {
      max-width: 820px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .actions-hint {
      font-size: 11.5px;
      color: #555555;
      letter-spacing: 0.04em;
    }
    .actions-btns { display: flex; gap: 8px; }
    .btn {
      padding: 9px 18px;
      border: 1px solid #111111;
      background: #111111;
      color: #ffffff;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      cursor: pointer;
    }
    .btn-ghost {
      background: transparent;
      color: #111111;
      border-color: #b8b8b8;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto;
      background: #ffffff;
      padding: 52px 48px 44px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.08);
    }
    .masthead {
      display: grid;
      grid-template-columns: 1.45fr 1fr;
      gap: 24px;
      align-items: end;
      padding-bottom: 24px;
      border-bottom: 1.5px solid #111111;
    }
    .edition {
      font-size: 9.5px;
      font-weight: 600;
      letter-spacing: 0.28em;
      text-transform: uppercase;
      color: #666666;
      margin-bottom: 12px;
    }
    h1 {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 40px;
      font-weight: 500;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      line-height: 0.96;
      color: #111111;
    }
    .brand-sub {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 17px;
      color: #555555;
      margin-top: 8px;
    }
    .masthead-right {
      border-left: 1px solid #d4d4d4;
      padding-left: 22px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 10.5px;
      color: #444444;
      line-height: 1.5;
    }
    .masthead-right strong {
      font-size: 9px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #111111;
      margin-right: 6px;
    }
    .lead-line {
      padding: 16px 0 22px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 18px;
      border-bottom: 1px solid #e5e5e5;
      font-size: 11.5px;
      color: #555555;
      letter-spacing: 0.02em;
    }
    .lead-title {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #111111;
      white-space: nowrap;
    }
    .pl-rows {
      display: flex;
      flex-direction: column;
    }
    .pl-row {
      display: grid;
      grid-template-columns: 220px minmax(0, 1fr);
      gap: 32px;
      padding: 28px 0;
      border-bottom: 1px solid #dedede;
      align-items: start;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .pl-row-rev {
      grid-template-columns: minmax(0, 1fr) 220px;
    }
    .pl-row-rev .pl-media { order: 2; }
    .pl-row-rev .pl-copy { order: 1; }
    .pl-row-featured {
      position: relative;
      padding-left: 16px;
      border-left: 3px solid #111111;
    }
    .pl-media {
      position: relative;
      width: 100%;
      aspect-ratio: 3 / 4;
      background: #f2f2f2;
      overflow: hidden;
    }
    .pl-media img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .pl-media-empty {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 56px;
      color: #bbbbbb;
    }
    .pl-featured-flag {
      position: absolute;
      left: 0;
      bottom: 0;
      background: #111111;
      color: #ffffff;
      font-size: 8.5px;
      font-weight: 600;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      padding: 6px 10px;
    }
    .pl-copy {
      display: flex;
      flex-direction: column;
      padding-top: 2px;
    }
    .pl-meta-top {
      display: flex;
      align-items: baseline;
      gap: 12px;
      margin-bottom: 10px;
    }
    .pl-num {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 26px;
      font-weight: 400;
      color: #9a9a9a;
      line-height: 1;
    }
    .pl-tag {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #444444;
    }
    .pl-title-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
    }
    .pl-name {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 30px;
      font-weight: 600;
      line-height: 1.05;
      color: #111111;
    }
    .pl-duration {
      font-size: 10.5px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #777777;
      margin-top: 5px;
    }
    .pl-price-wrap { text-align: right; }
    .pl-price-label {
      font-size: 8.5px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #888888;
      margin-bottom: 2px;
    }
    .pl-price {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 19px;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: #111111;
      white-space: nowrap;
    }
    .pl-rule {
      height: 1px;
      background: #111111;
      margin: 16px 0 14px;
      width: 44px;
    }
    .pl-list {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 7px;
      font-size: 11.8px;
      line-height: 1.5;
      color: #333333;
      font-weight: 400;
    }
    .pl-list li {
      display: flex;
      align-items: flex-start;
      gap: 9px;
    }
    .pl-dash {
      color: #888888;
      flex-shrink: 0;
    }
    .pl-footer-grid {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 32px;
      margin-top: 26px;
      padding-top: 22px;
      border-top: 1.5px solid #111111;
      break-inside: avoid;
    }
    .foot-heading {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #111111;
      margin-bottom: 8px;
    }
    .foot-text {
      font-size: 10.8px;
      line-height: 1.65;
      color: #4a4a4a;
    }
    .foot-bottom {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid #e5e5e5;
      display: flex;
      justify-content: space-between;
      font-size: 9px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #888888;
    }
    @media (max-width: 700px) {
      body { padding: 14px 10px 30px; background: #ffffff; }
      .sheet { padding: 28px 18px 24px; box-shadow: none; }
      .masthead, .pl-row, .pl-row-rev, .pl-footer-grid { grid-template-columns: 1fr; gap: 16px; }
      .masthead-right { border-left: none; padding-left: 0; border-top: 1px solid #e5e5e5; padding-top: 12px; }
      .pl-row-rev .pl-media, .pl-row-rev .pl-copy { order: initial; }
      .pl-media { aspect-ratio: 4 / 3; }
      .pl-price-wrap { text-align: left; }
      h1 { font-size: 30px; }
      .lead-line { flex-direction: column; align-items: flex-start; gap: 6px; }
      .foot-bottom { flex-direction: column; gap: 4px; }
    }
    @media print {
      @page { size: A4 portrait; margin: 10mm; }
      body { background: #ffffff; padding: 0; }
      .actions { display: none !important; }
      .sheet { max-width: 100%; padding: 8px 10px; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="actions">
    <span class="actions-hint">Pratinjau Rate Card Editorial · A4</span>
    <div class="actions-btns">
      <button class="btn btn-ghost" onclick="window.close()">Tutup</button>
      <button class="btn" onclick="window.print()">Cetak / Simpan PDF</button>
    </div>
  </div>

  <main class="sheet">
    <header class="masthead">
      <div>
        <div class="edition">Official Rate Card &nbsp;·&nbsp; Edition ${editionYear}/${editionYear + 1}</div>
        <h1>${esc(content.brandName)}</h1>
        <div class="brand-sub">${esc(content.brandSub)}</div>
      </div>
      <div class="masthead-right">
        <div><strong>Atelier</strong>${esc(content.footerAddress)}</div>
        <div><strong>Hours</strong>${esc(content.footerHours)}</div>
        <div><strong>Instagram</strong>${esc(content.footerInstagram)}</div>
        ${content.footerPhone ? `<div><strong>Contact</strong>${esc(content.footerPhone)}</div>` : ''}
        <div><strong>Email</strong>${esc(content.footerEmail)}</div>
      </div>
    </header>

    <div class="lead-line">
      <span class="lead-title">Services &amp; Investment</span>
      <span>Kurasi tata rias editorial berstandar luxury—luminous, presisi, dan tahan lama sepanjang acara Anda.</span>
    </div>

    <section class="pl-rows">
      ${rowsHtml}
    </section>

    <footer class="pl-footer-grid">
      <div>
        <div class="foot-heading">Payment Method (Bank Transfer)</div>
        <p class="foot-text" style="font-weight:600;color:#111111;margin-bottom:8px;">
          Bank Mandiri · a.n. I Gusti Agung Ayu Iswara<br />
          No. Rek / Acc No: 1450015803519
        </p>
        <p class="foot-text">
          Tersedia layanan home service, destination wedding, serta tambahan makeup keluarga / bridesmaid berdasarkan permintaan dan ketersediaan jadwal.
        </p>
      </div>
      <div>
        <div class="foot-heading">Terms &amp; Conditions / Syarat &amp; Ketentuan</div>
        <p class="foot-text">
          • Slot dikunci setelah pembayaran DP 50% (<em>50% down payment to lock date</em>).<br />
          • Pembatalan menyebabkan DP hangus (<em>non-refundable</em>).<br />
          • Pelunasan paling lambat H-1 pukul 17:00 WIB (<em>final payment due D-1 at 17:00 WIB</em>).
        </p>
      </div>
    </footer>

    <div class="foot-bottom">
      <span>${esc(content.brandName)}</span>
      <span>Private Client Rate Card · ${editionYear}</span>
    </div>
  </main>
</body>
</html>`;
}

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  if (!src) return null;
  if (src.startsWith('data:image/')) return src;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('image load failed'));
      img.src = src;
    });
    const maxW = 540;
    const scale = Math.min(1, maxW / img.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    return null;
  }
}

export async function downloadPricelistPdf(content: SiteContent): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 16;
  const contentW = pageW - marginX * 2;
  const editionYear = new Date().getFullYear();

  const drawHeader = (yStart: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(110, 110, 110);
    doc.text(
      `OFFICIAL RATE CARD   ·   EDITION ${editionYear}/${editionYear + 1}`,
      marginX,
      yStart
    );

    doc.setFont('times', 'normal');
    doc.setFontSize(22);
    doc.setTextColor(17, 17, 17);
    doc.text((content.brandName || 'Makeupartist.byagnayu').toUpperCase(), marginX, yStart + 9);

    doc.setFont('times', 'italic');
    doc.setFontSize(10.5);
    doc.setTextColor(95, 95, 95);
    doc.text(content.brandSub || 'Professional - Certificated', marginX, yStart + 14.5);

    // Right column studio meta
    const rx = pageW - marginX - 66;
    doc.setDrawColor(210, 210, 210);
    doc.setLineWidth(0.25);
    doc.line(rx - 4, yStart, rx - 4, yStart + 16);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(75, 75, 75);
    const metaLines = [
      content.footerInstagram ? `IG  ${content.footerInstagram}` : '',
      content.footerPhone ? `WA  ${content.footerPhone}` : '',
      content.footerEmail ? `EMAIL  ${content.footerEmail}` : '',
      content.footerAddress ? content.footerAddress : '',
    ].filter(Boolean);
    let my = yStart + 2.5;
    metaLines.slice(0, 4).forEach((line) => {
      const wrapped = doc.splitTextToSize(line, 66);
      doc.text(wrapped[0], rx, my);
      my += 4.2;
    });

    const ruleY = yStart + 20;
    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.5);
    doc.line(marginX, ruleY, pageW - marginX, ruleY);
    return ruleY + 6;
  };

  let y = drawHeader(18);

  // Subtle lead strip
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(17, 17, 17);
  doc.text('SERVICES & INVESTMENT', marginX, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(95, 95, 95);
  doc.text(
    'Kurasi tata rias editorial berstandar luxury — luminous, presisi, dan tahan lama.',
    pageW - marginX,
    y,
    { align: 'right' }
  );
  y += 4;
  doc.setDrawColor(228, 228, 228);
  doc.setLineWidth(0.2);
  doc.line(marginX, y, pageW - marginX, y);
  y += 7;

  // Preload images in parallel
  const images = await Promise.all(
    content.packages.map((pkg) => loadImageAsDataUrl(pkg.sampleImage || ''))
  );

  content.packages.forEach((pkg, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const features = (pkg.features || []).filter((f) => f.trim());
    const imgData = images[idx];

    const imgW = 50;
    const imgH = 62;
    const copyW = contentW - imgW - 10;

    // Estimate row height
    let estCopyH = 26;
    features.forEach((f) => {
      const wrapped = doc.splitTextToSize(`—  ${f}`, copyW);
      estCopyH += wrapped.length * 4.2 + 0.8;
    });
    const rowH = Math.max(imgH, estCopyH) + 8;

    if (y + rowH > pageH - 36) {
      doc.addPage();
      y = 18;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(140, 140, 140);
      doc.text(`${(content.brandName || '').toUpperCase()}  ·  RATE CARD ${editionYear}`, marginX, y);
      y += 4;
      doc.setDrawColor(17, 17, 17);
      doc.setLineWidth(0.35);
      doc.line(marginX, y, pageW - marginX, y);
      y += 8;
    }

    const imgOnRight = idx % 2 === 1;
    const imgX = imgOnRight ? pageW - marginX - imgW : marginX;
    const copyX = imgOnRight ? marginX : marginX + imgW + 10;

    // Featured subtle obsidian side bar
    if (pkg.featured) {
      doc.setFillColor(17, 17, 17);
      doc.rect(marginX - 3, y, 1.2, rowH - 8, 'F');
    }

    // Editorial image frame (sharp corners, clean neutral fallback)
    if (imgData) {
      try {
        doc.addImage(imgData, 'JPEG', imgX, y, imgW, imgH, undefined, 'FAST');
      } catch {
        doc.setFillColor(240, 240, 240);
        doc.rect(imgX, y, imgW, imgH, 'F');
      }
    } else {
      doc.setFillColor(242, 242, 242);
      doc.rect(imgX, y, imgW, imgH, 'F');
      doc.setFont('times', 'normal');
      doc.setFontSize(28);
      doc.setTextColor(180, 180, 180);
      doc.text(num, imgX + imgW / 2, y + imgH / 2 + 4, { align: 'center' });
    }

    if (pkg.featured) {
      doc.setFillColor(17, 17, 17);
      doc.rect(imgX, y + imgH - 6.5, 34, 6.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.setTextColor(255, 255, 255);
      doc.text('SIGNATURE PICK', imgX + 17, y + imgH - 2.3, { align: 'center' });
    }

    // Editorial copy block
    let cy = y + 5;
    doc.setFont('times', 'normal');
    doc.setFontSize(14);
    doc.setTextColor(150, 150, 150);
    doc.text(num, copyX, cy);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(80, 80, 80);
    doc.text((pkg.tag || 'PACKAGE').toUpperCase(), copyX + 9, cy - 0.5);

    cy += 8;
    doc.setFont('times', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(17, 17, 17);
    doc.text(pkg.name || 'Package', copyX, cy);

    // Price right-aligned inside copy column
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(17, 17, 17);
    doc.text(formatIDR(pkg.price || 0).replace('Rp\u00a0', 'IDR ').replace('Rp', 'IDR '), copyX + copyW, cy, {
      align: 'right',
    });

    cy += 4.8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text((pkg.duration || '').toUpperCase(), copyX, cy);

    cy += 4;
    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.3);
    doc.line(copyX, cy, copyX + 14, cy);
    cy += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(55, 55, 55);
    features.forEach((f) => {
      const wrapped = doc.splitTextToSize(`—  ${f}`, copyW);
      doc.text(wrapped, copyX, cy);
      cy += wrapped.length * 4.2 + 0.8;
    });

    y += rowH;
    doc.setDrawColor(225, 225, 225);
    doc.setLineWidth(0.2);
    doc.line(marginX, y - 4, pageW - marginX, y - 4);
    y += 3;
  });

  // Footer reservation policy
  if (y + 28 > pageH - 12) {
    doc.addPage();
    y = 22;
  }
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.45);
  doc.line(marginX, y, pageW - marginX, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(17, 17, 17);
  doc.text('RESERVATION POLICY', marginX, y);
  doc.text('NOTES & SERVICE AREA', marginX + contentW * 0.54, y);
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(80, 80, 80);
  const leftPolicy = doc.splitTextToSize(
    'Tanggal acara dikunci setelah pembayaran down payment (DP) 50%. Pembatalan sepihak menyebabkan DP hangus (non-refundable). Pelunasan wajib H-1 pukul 17:00 WIB.',
    contentW * 0.48
  );
  const rightNotes = doc.splitTextToSize(
    'Tersedia layanan home service, destination wedding, serta tambahan makeup keluarga / bridesmaid berdasarkan ketersediaan jadwal.',
    contentW * 0.44
  );
  doc.text(leftPolicy, marginX, y);
  doc.text(rightNotes, marginX + contentW * 0.54, y);

  const safeBrand = (content.brandName || 'Makeupartist').replace(/[^a-zA-Z0-9]+/g, '-');
  const filename = `Rate-Card-${safeBrand}-${editionYear}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  if (isMobile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title: filename.replace(/\.pdf$/i, ''), files: [file] });
      return;
    } catch {
      // Fallback to direct download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Builds the default bilingual (Indonesian + English) WhatsApp auto-reply greeting
 * including Website link, Direct Reservation link (?reserve=1), and Live Bilingual PDF link.
 */
export function buildBilingualWhatsAppGreeting(
  _content: SiteContent,
  origin = 'https://makeupartist-byagnayu.cloud.run'
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const websiteUrl = cleanOrigin;
  const reserveUrl = `${cleanOrigin}/?reserve=1`;
  const pdfUrl = `${cleanOrigin}/api/pricelist.pdf`;

  return [
    `Halo, terima kasih telah menghubungi *Makeupartist.Byagnayu* 🤍`,
    `Silakan kunjungi informasi lengkap layanan kami di bawah ini:`,
    ``,
    `🌐 *Website & Portofolio:*`,
    websiteUrl,
    ``,
    `📅 *Link Reservasi Jadwal:*`,
    reserveUrl,
    ``,
    `📄 *Daftar Paket & Layanan :*`,
    pdfUrl,
    ``,
    `Kami akan segera membalas pesan Anda.`,
    `——————————————`,
    ``,
    `Hello, thank you for contacting *Makeupartist.Byagnayu* 🤍`,
    `Please explore our full portfolio, booking link, and bilingual rate card below:`,
    ``,
    `🌐 *Website & Portfolio:*`,
    websiteUrl,
    ``,
    `📅 *Direct Reservation Link:*`,
    reserveUrl,
    ``,
    `📄 *Service Packages & Rate Card :*`,
    pdfUrl,
    ``,
    `We will reply to your message shortly.`,
  ].join('\n');
}

async function loadBrowserImageDataUrl(
  src: string | undefined,
  fallbackIdx: number
): Promise<{ dataUrl: string; format: 'JPEG' | 'PNG' } | null> {
  const fallbacks = [
    '/images/look-kebaya.jpg',
    '/images/look-soft-glam.jpg',
    '/images/look-graduation.jpg',
    '/images/look-evening.jpg',
    '/images/hero-bridal.jpg',
  ];
  const url = (src || '').trim() || fallbacks[fallbackIdx % fallbacks.length];
  if (url.startsWith('data:image/')) {
    return {
      dataUrl: url,
      format: url.startsWith('data:image/png') ? 'PNG' : 'JPEG',
    };
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return {
      dataUrl,
      format: dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG',
    };
  } catch {
    return null;
  }
}

/**
 * Generates and downloads a luxury minimalist editorial Bilingual (ID & EN)
 * Service Packages & Rate Card PDF with matching portfolio photos per package.
 */
export async function downloadBilingualPricelistPdf(
  content: SiteContent,
  _origin = 'https://makeupartist-byagnayu.cloud.run'
): Promise<{ blob: Blob; filename: string }> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentW = pageW - marginX * 2;
  const editionYear = new Date().getFullYear();

  const drawEditorialMasthead = () => {
    doc.setFillColor(17, 17, 17);
    doc.rect(0, 0, pageW, 2.2, 'F');

    doc.setFont('times', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(17, 17, 17);
    doc.text((content.brandName || 'Makeupartist.Byagnayu').toUpperCase(), marginX, 15.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(115, 115, 115);
    doc.text('PROFESSIONAL  ·  CERTIFICATED  ·  OFFICIAL RATE CARD', marginX, 20.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(17, 17, 17);
    doc.text(`EDITION ${editionYear}`, marginX + contentW, 11.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.0);
    doc.setTextColor(40, 40, 40);
    doc.text(`Harga berlaku mulai 1 Januari ${editionYear}`, marginX + contentW, 16.2, {
      align: 'right',
    });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.6);
    doc.setTextColor(115, 115, 115);
    doc.text(`Prices valid starting January 1, ${editionYear}`, marginX + contentW, 20.4, {
      align: 'right',
    });

    doc.setDrawColor(20, 20, 20);
    doc.setLineWidth(0.35);
    doc.line(marginX, 24.5, marginX + contentW, 24.5);
  };

  drawEditorialMasthead();
  let y = 31;

  const packages = content.packages || [];
  const loadedImages = await Promise.all(
    packages.map((pkg, idx) => loadBrowserImageDataUrl(pkg.sampleImage, idx))
  );

  const photoW = 45;
  const photoH = 60;
  const gapX = 7;
  const rightX = marginX + photoW + gapX;
  const rightW = contentW - photoW - gapX;

  packages.forEach((pkg, idx) => {
    const features = (pkg.features || []).filter((f) => f.trim());
    const estTextH = 14 + features.length * 7.4;
    const cardH = Math.max(photoH, estTextH);

    if (y + cardH > pageH - 36) {
      doc.addPage();
      drawEditorialMasthead();
      y = 30;
    }

    const imgInfo = loadedImages[idx];
    if (imgInfo) {
      try {
        doc.addImage(imgInfo.dataUrl, imgInfo.format, marginX, y, photoW, photoH, undefined, 'FAST');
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

    let ty = y + 5.5;
    doc.setFont('times', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(17, 17, 17);
    doc.text(pkg.name, rightX, ty);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(17, 17, 17);
    doc.text(formatEditorialPrice(pkg.price), rightX + rightW, ty, { align: 'right' });
    ty += 4.2;

    const durId = (pkg.duration || '').replace(/[–—]/g, '-');
    const durEn = localizeCmsText(pkg.duration || '', 'en').replace(/[–—]/g, '-');
    const durLine = durEn && durEn !== durId ? `${durId}  |  ${durEn}` : durId;
    if (durLine) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(105, 105, 105);
      doc.text(durLine, rightX, ty);
      ty += 3.2;
    }

    doc.setDrawColor(232, 232, 232);
    doc.setLineWidth(0.25);
    doc.line(rightX, ty, rightX + rightW, ty);
    ty += 4.0;

    features.forEach((feat) => {
      const featEn = localizeCmsText(feat, 'en');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(26, 26, 26);
      const idLines = doc.splitTextToSize(`-  ${feat}`, rightW);
      doc.text(idLines, rightX, ty);
      ty += idLines.length * 3.3;

      if (featEn && featEn !== feat) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(6.8);
        doc.setTextColor(115, 115, 115);
        const enLines = doc.splitTextToSize(`   ${featEn}`, rightW);
        doc.text(enLines, rightX, ty);
        ty += enLines.length * 3.0;
      }
      ty += 1.0;
    });

    y += Math.max(photoH, ty - y) + 6.0;

    if (idx < packages.length - 1) {
      doc.setDrawColor(236, 236, 236);
      doc.setLineWidth(0.25);
      doc.line(marginX, y - 3.0, marginX + contentW, y - 3.0);
    }
  });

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
    content.footerPhone ? `WA: ${content.footerPhone}` : '',
    content.footerInstagram ? `IG: ${content.footerInstagram}` : '',
    content.footerThreads ? `Threads: ${content.footerThreads}` : '',
    content.footerEmail ? `Email: ${content.footerEmail}` : '',
  ]
    .filter(Boolean)
    .join('   ·   ');
  doc.text(contactLine, pageW / 2, y, { align: 'center' });

  const safeBrand = (content.brandName || 'Makeupartist-Byagnayu').replace(/[^a-zA-Z0-9]+/g, '-');
  const filename = `Pricelist-${safeBrand}-${editionYear}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  if (isMobile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title: filename.replace(/\.pdf$/i, ''), files: [file] });
      return { blob, filename };
    } catch {
      // Fallback to direct download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { blob, filename };
}
