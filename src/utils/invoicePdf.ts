import { jsPDF } from 'jspdf';
import {
  DEFAULT_PRINT_SETTINGS,
  formatIDR,
  getBookingPaymentBreakdown,
  type BookingItem,
  type InvoicePrintSettings,
} from '../data/studioData';

const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatEnglishDate(isoDate?: string): string {
  const raw = isoDate || getTodayIsoLocal();
  const parts = raw.split('-');
  if (parts.length !== 3) return raw;
  const year = parts[0];
  const monthIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
  const day = parseInt(parts[2], 10);
  if (Number.isNaN(day)) return raw;
  return `${String(day).padStart(2, '0')} ${EN_MONTHS[monthIdx]} ${year}`;
}

export function normalizeWaPhone(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export interface InvoiceStudioInfo {
  brandName?: string;
  email?: string;
  phone?: string;
  invoiceSettings?: Partial<InvoicePrintSettings>;
}

export function generateInvoicePdfBlob(
  b: BookingItem,
  bookingCode: string,
  stage: 'dp' | 'settlement',
  studio?: InvoiceStudioInfo
): { blob: Blob; filename: string; invNo: string; message: string; waPhone: string } {
  const studioBrand = (studio?.brandName || 'Makeupartist.byagnayu').trim();
  const studioEmail = (studio?.email || 'makeupartistbyagungayu@gmail.com').trim();
  const studioPhone = (studio?.phone || '').trim();
  const fmt: InvoicePrintSettings = {
    ...DEFAULT_PRINT_SETTINGS.invoice,
    ...(studio?.invoiceSettings || {}),
  };
  const isDp = stage === 'dp';
  const { dpPercent, settlementPercent, dpAmount, settlementAmount } =
    getBookingPaymentBreakdown(b);
  const termsLines = (fmt.termsLines || [])
    .map((line) => line.trim().replace(/\b50%\s+down\s+payment\b/gi, `${dpPercent}% down payment`))
    .filter(Boolean);
  const amount = isDp ? dpAmount : settlementAmount;
  const isPaid = isDp
    ? Boolean(b.dpLunas || b.dpPosted)
    : Boolean(b.settlementLunas || b.settlementPosted);
  const stageLabel = isDp
    ? `${dpPercent}% Down Payment (DP)`
    : `${settlementPercent}% Final Payment`;
  const stageShort = isDp
    ? `${dpPercent}% Down Payment`
    : `${settlementPercent}% Final Payment`;
  const invNo = `INV-${isDp ? 'DP' : 'LS'}-${bookingCode}`;
  const paymentDateEn = formatEnglishDate(isDp ? b.dpPaidDate : b.settlementPaidDate);
  const bookedDateEn = formatEnglishDate(b.bookingDate);
  const dpDateEn = formatEnglishDate(b.dpPaidDate);

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const left = 20;
  const right = 190;
  let y = 26;

  // Header
  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(17, 17, 17);
  doc.text(studioBrand.toUpperCase(), left, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(34, 34, 34);
  doc.text((fmt.docTitle || 'INVOICE').toUpperCase(), right, y, { align: 'right' });

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(85, 85, 85);
  if (fmt.studioTagline) {
    doc.text(fmt.studioTagline, left, y);
  }
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 17, 17);
  doc.text(invNo, right, y, { align: 'right' });

  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(85, 85, 85);
  doc.text(studioPhone ? `${studioEmail} · ${studioPhone}` : studioEmail, left, y);
  doc.text(`Payment Date: ${paymentDateEn}`, right, y, { align: 'right' });

  y += 8;
  doc.setDrawColor(226, 226, 226);
  doc.setLineWidth(0.4);
  doc.line(left, y, right, y);

  // Client & Booking grid
  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(122, 122, 122);
  doc.text((fmt.billedToLabel || 'BILLED TO').toUpperCase(), left, y);
  doc.text((fmt.scheduleLabel || 'BOOKING ID & SCHEDULE').toUpperCase(), right, y, { align: 'right' });

  y += 5.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(17, 17, 17);
  doc.text(b.clientName, left, y);
  doc.text(bookingCode, right, y, { align: 'right' });

  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(68, 68, 68);
  doc.text(b.phone || '-', left, y);
  doc.text(`Booked On: ${bookedDateEn}`, right, y, { align: 'right' });

  y += 5;
  doc.text(b.location || '-', left, y);
  doc.text(`Event: ${b.eventDate} · ${b.eventTime} WIB`, right, y, { align: 'right' });

  // Paid / Unpaid pill
  y += 6.5;
  const badgeText = isPaid ? fmt.paidLabel || 'PAID' : fmt.unpaidLabel || 'UNPAID';
  const badgeW = Math.max(18, badgeText.length * 2.5 + 8);
  if (isPaid) {
    doc.setFillColor(234, 244, 238);
    doc.setDrawColor(191, 216, 200);
    doc.setTextColor(36, 90, 58);
  } else {
    doc.setFillColor(245, 239, 230);
    doc.setDrawColor(224, 211, 190);
    doc.setTextColor(122, 92, 54);
  }
  doc.roundedRect(right - badgeW, y - 4, badgeW, 6.5, 3, 3, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(badgeText, right - badgeW / 2, y + 0.5, { align: 'center' });

  // Table header
  y += 14;
  doc.setFillColor(237, 237, 237);
  doc.rect(left, y - 5, right - left, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(68, 68, 68);
  doc.text((fmt.serviceColLabel || 'SERVICE DESCRIPTION').toUpperCase(), left + 4, y + 0.5);
  doc.text((fmt.amountColLabel || 'AMOUNT').toUpperCase(), right - 4, y + 0.5, { align: 'right' });

  // Line item
  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(17, 17, 17);
  doc.text(`${b.service} — ${stageLabel}`, left + 4, y);
  doc.text(formatIDR(amount), right - 4, y, { align: 'right' });

  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(85, 85, 85);
  doc.text(`Total package value: ${formatIDR(b.totalPrice)}`, left + 4, y);

  y += 6;
  doc.setDrawColor(232, 232, 232);
  doc.line(left, y, right, y);

  // Synced green DP history row on Final Payment invoice only (date only, no time)
  if (!isDp) {
    doc.setFillColor(238, 247, 241);
    doc.setDrawColor(197, 224, 207);
    doc.rect(left, y, right - left, 8.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(27, 77, 50);
    const dpText =
      b.dpLunas || b.dpPosted || b.dpPaidDate
        ? `${dpPercent}% Down Payment (${formatIDR(dpAmount)}) received · ${dpDateEn}`
        : `${dpPercent}% Down Payment not yet recorded.`;
    doc.text(dpText, left + 4, y + 5.5);
    y += 8.5;
  }

  // Total row
  doc.setFillColor(247, 247, 247);
  doc.rect(left, y, right - left, 11, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(17, 17, 17);
  doc.text(`${isPaid ? 'Total Paid' : 'Total Due'} — ${stageShort}`, left + 4, y + 7);
  doc.text(formatIDR(amount), right - 4, y + 7, { align: 'right' });
  y += 22;

  // Plain uniform Payment Method section (no box)
  if (fmt.paymentMethodTitle || fmt.paymentMethodText) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 17, 17);
    doc.text(fmt.paymentMethodTitle || 'Payment Method', left, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 51, 51);
    const wrappedPay = doc.splitTextToSize(fmt.paymentMethodText || '', right - left);
    doc.text(wrappedPay, left, y);
    y += wrappedPay.length * 5 + 6;
  }

  // Plain uniform Terms & Conditions section (no box)
  if (termsLines.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 17, 17);
    doc.text(fmt.termsTitle || 'Terms & Conditions', left, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 51, 51);
    termsLines.forEach((line) => {
      const wrapped = doc.splitTextToSize(`• ${line}`, right - left - 2);
      doc.text(wrapped, left + 1, y);
      y += wrapped.length * 5;
    });
  }

  // Footer
  if (fmt.footerNote) {
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(122, 122, 122);
    const wrappedFoot = doc.splitTextToSize(fmt.footerNote, right - left);
    doc.text(wrappedFoot, 105, y, { align: 'center' });
  }

  const blob = doc.output('blob');
  const filename = `${invNo}.pdf`;
  const waPhone = normalizeWaPhone(b.phone);
  const rawTemplateBase =
    stage === 'dp'
      ? (fmt.waGreetingDp || '').trim() || DEFAULT_PRINT_SETTINGS.invoice.waGreetingDp || ''
      : (fmt.waGreetingSettlement || '').trim() ||
        DEFAULT_PRINT_SETTINGS.invoice.waGreetingSettlement ||
        '';
  const rawTemplate = isDp
    ? rawTemplateBase.replace(/\b50%\s+Down\s+Payment/gi, `${dpPercent}% Down Payment`)
    : rawTemplateBase
        .replace(/\b50%\s+Final\s+Settlement/gi, `${settlementPercent}% Final Settlement`)
        .replace(/\b50%\s+Final\s+Payment/gi, `${settlementPercent}% Final Payment`);
  const message = renderInvoiceWaGreeting(rawTemplate, {
    clientName: b.clientName,
    service: b.service,
    bookingId: bookingCode,
    invoiceNo: invNo,
    amount: formatIDR(amount),
    status: badgeText,
    paymentDate: paymentDateEn,
    stageLabel,
    brandName: studioBrand,
  });

  return { blob, filename, invNo, message, waPhone };
}

export function renderInvoiceWaGreeting(
  template: string,
  vars: {
    clientName: string;
    service: string;
    bookingId: string;
    invoiceNo: string;
    amount: string;
    status: string;
    paymentDate: string;
    stageLabel: string;
    brandName: string;
  }
): string {
  return String(template || '')
    .replace(/\{clientName\}/g, vars.clientName)
    .replace(/\{service\}/g, vars.service)
    .replace(/\{bookingId\}/g, vars.bookingId)
    .replace(/\{invoiceNo\}/g, vars.invoiceNo)
    .replace(/\{amount\}/g, vars.amount)
    .replace(/\{status\}/g, vars.status)
    .replace(/\{paymentDate\}/g, vars.paymentDate)
    .replace(/\{stageLabel\}/g, vars.stageLabel)
    .replace(/\{brandName\}/g, vars.brandName);
}

export async function sendInvoicePdfToWhatsApp(
  b: BookingItem,
  bookingCode: string,
  stage: 'dp' | 'settlement',
  studio?: InvoiceStudioInfo,
  customMessageOverride?: string
): Promise<void> {
  const { blob, filename, invNo, message, waPhone } = generateInvoicePdfBlob(
    b,
    bookingCode,
    stage,
    studio
  );
  const finalMessage =
    typeof customMessageOverride === 'string' && customMessageOverride.trim()
      ? customMessageOverride
      : message;
  const pdfFile = new File([blob], filename, { type: 'application/pdf' });

  // Mobile / PWA: native share sheet attaches the real PDF directly into WhatsApp
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [pdfFile] })
  ) {
    try {
      await navigator.share({
        title: invNo,
        text: finalMessage,
        files: [pdfFile],
      });
      return;
    } catch (err) {
      // If user canceled the share sheet, do not fall through to download
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }

  // Desktop fallback: download the real PDF & open client's WhatsApp chat directly
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  if (waPhone) {
    const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(finalMessage)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function sendInvoicePdfToEmail(
  b: BookingItem,
  bookingCode: string,
  stage: 'dp' | 'settlement',
  studio?: InvoiceStudioInfo
): Promise<{ ok: boolean; error?: string; to?: string }> {
  const to = (b.clientEmail || '').trim();
  if (!to) {
    return {
      ok: false,
      error: 'Email klien belum diisi. Silakan isi di menu Edit Booking terlebih dahulu.',
    };
  }

  const { blob, filename, invNo, message } = generateInvoicePdfBlob(
    b,
    bookingCode,
    stage,
    studio
  );
  const pdfBase64 = await blobToBase64(blob);

  const stageShort = stage === 'dp' ? '50% Down Payment' : '50% Final Payment';
  const subject = `Invoice ${invNo} — ${stageShort} | ${studio?.brandName || 'Makeupartist.byagnayu'}`;

  const resp = await fetch('/api/send-invoice-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to,
      subject,
      text: message,
      filename,
      pdfBase64,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    to?: string;
  };

  if (!resp.ok || !data.ok) {
    return { ok: false, error: data.error || 'Gagal mengirim email invoice.' };
  }

  return { ok: true, to: data.to || to };
}
