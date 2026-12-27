import { jsPDF } from 'jspdf';
import {
  DEFAULT_PRINT_SETTINGS,
  formatIDR,
  type BookingItem,
  type FinanceReportPrintSettings,
} from '../data/studioData';

export type FinancePeriodMode = 'week' | 'month' | 'year' | 'all';

export interface FinanceLedgerRow {
  id: string;
  date: string;
  type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
}

export interface FinanceReportPayload {
  mode: FinancePeriodMode;
  periodKey: string;
  periodLabel: string;
  income: number;
  expense: number;
  receivablesTotal: number;
  receivables: Array<{ booking: BookingItem; bookingCode: string; remaining: number }>;
  entries: FinanceLedgerRow[];
  expenseByCategory: Array<{ category: string; amount: number; pct: number }>;
  studio: {
    brandName: string;
    email: string;
    phone?: string;
    address?: string;
  };
  formatSettings?: Partial<FinanceReportPrintSettings>;
}

const ID_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const ID_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function getWeekKeyFromDate(dateStr: string): string {
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return 'tanpa-tanggal';
  const start = new Date(dt.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((dt.getTime() - start.getTime()) / 86400000) + 1;
  const weekNum = Math.ceil(dayOfYear / 7);
  return `${dt.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

export function formatPeriodLabel(mode: FinancePeriodMode, key: string): string {
  if (mode === 'all' || key === 'all') return 'Semua Periode';
  if (mode === 'year') return `Tahun ${key}`;
  if (mode === 'month') {
    const parts = key.split('-');
    if (parts.length === 2) {
      const y = parts[0];
      const m = parseInt(parts[1], 10);
      if (m >= 1 && m <= 12) return `${ID_MONTHS[m - 1]} ${y}`;
    }
    return key;
  }
  // week: YYYY-Www
  const match = key.match(/^(\d{4})-W(\d{2})$/);
  if (match) {
    const year = parseInt(match[1], 10);
    const week = parseInt(match[2], 10);
    const start = new Date(year, 0, 1 + (week - 1) * 7);
    const end = new Date(year, 0, 1 + (week - 1) * 7 + 6);
    const maxEnd = new Date(year, 11, 31);
    const actualEnd = end > maxEnd ? maxEnd : end;
    const fmt = (d: Date) =>
      `${d.getDate()} ${ID_MONTHS_SHORT[d.getMonth()]}`;
    return `${year} · Minggu ${String(week).padStart(2, '0')} (${fmt(start)}–${fmt(actualEnd)})`;
  }
  return key;
}

export function getPeriodModeTitle(mode: FinancePeriodMode): string {
  if (mode === 'week') return 'Mingguan';
  if (mode === 'month') return 'Bulanan';
  if (mode === 'year') return 'Tahunan';
  return 'Keseluruhan';
}

function renderDonutCanvasDataUrl(income: number, expense: number): string | null {
  try {
    const size = 320;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const cx = size / 2;
    const cy = size / 2;
    const radius = 112;
    const lineWidth = 42;
    const total = income + expense;

    ctx.clearRect(0, 0, size, size);

    if (total <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#e5e5e5';
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    } else {
      const startAngle = -Math.PI / 2;
      const incomeAngle = (income / total) * Math.PI * 2;
      if (income > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle, startAngle + incomeAngle);
        ctx.strokeStyle = '#2f6b47';
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
      if (expense > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle + incomeAngle, startAngle + Math.PI * 2);
        ctx.strokeStyle = '#222222';
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    }

    const net = income - expense;
    const margin = income > 0 ? Math.round((net / income) * 100) : 0;

    ctx.fillStyle = '#7a7a7a';
    ctx.font = '600 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(total <= 0 ? 'BELUM ADA DATA' : 'MARGIN LABA', cx, cy - 18);

    ctx.fillStyle = net < 0 ? '#8c2f2f' : '#111111';
    ctx.font = '700 42px sans-serif';
    ctx.fillText(total <= 0 ? '0%' : `${margin}%`, cx, cy + 20);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function generateFinanceReportPdf(payload: FinanceReportPayload): {
  blob: Blob;
  filename: string;
} {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  const modeTitle = getPeriodModeTitle(payload.mode);
  const fmt: FinanceReportPrintSettings = {
    ...DEFAULT_PRINT_SETTINGS.finance,
    ...(payload.formatSettings || {}),
  };
  const net = payload.income - payload.expense;
  const totalFlow = payload.income + payload.expense;
  const incomePct = totalFlow > 0 ? Math.round((payload.income / totalFlow) * 100) : 0;
  const expensePct = totalFlow > 0 ? 100 - incomePct : 0;
  const marginPct = payload.income > 0 ? Math.round((net / payload.income) * 100) : 0;

  let y = 16;

  // Header Letterhead
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(17, 17, 17);
  doc.text(payload.studio.brandName || 'Makeupartist.byagnayu', marginX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(95, 95, 95);
  const contactLine = [payload.studio.email, payload.studio.phone]
    .filter(Boolean)
    .join(' · ');
  if (contactLine) {
    doc.text(contactLine, marginX, y + 5);
  }
  if (payload.studio.address) {
    doc.text(payload.studio.address, marginX, y + 9.5);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(17, 17, 17);
  const titlePrefix = (fmt.reportTitlePrefix || 'LAPORAN KEUANGAN').trim().toUpperCase();
  doc.text(`${titlePrefix} ${modeTitle.toUpperCase()}`, pageW - marginX, y, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(`Periode: ${payload.periodLabel}`, pageW - marginX, y + 5, {
    align: 'right',
  });
  const printedDate = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  doc.text(`Dicetak: ${printedDate}`, pageW - marginX, y + 9.5, {
    align: 'right',
  });

  y += 14;
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.5);
  doc.line(marginX, y, pageW - marginX, y);
  y += 6;

  // Summary Total Strip (4 boxes)
  const boxGap = 3;
  const boxW = (contentW - boxGap * 3) / 4;
  const boxH = 17;
  const summaryBoxes = [
    { label: 'TOTAL PEMASUKAN', value: formatIDR(payload.income), color: [47, 107, 71] as [number, number, number] },
    { label: 'TOTAL PENGELUARAN', value: formatIDR(payload.expense), color: [34, 34, 34] as [number, number, number] },
    { label: 'LABA / RUGI BERSIH', value: formatIDR(net), color: net >= 0 ? ([47, 107, 71] as [number, number, number]) : ([140, 47, 47] as [number, number, number]) },
    { label: 'PIUTANG KLIEN', value: formatIDR(payload.receivablesTotal), color: [122, 92, 54] as [number, number, number] },
  ];

  summaryBoxes.forEach((box, idx) => {
    const bx = marginX + idx * (boxW + boxGap);
    doc.setFillColor(247, 247, 247);
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.25);
    doc.roundedRect(bx, y, boxW, boxH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(115, 115, 115);
    doc.text(box.label, bx + 3, y + 5.5);

    doc.setFontSize(9.5);
    doc.setTextColor(box.color[0], box.color[1], box.color[2]);
    doc.text(box.value, bx + 3, y + 12.2);
  });

  y += boxH + 7;

  // Donut Chart + Financial Position Breakdown (optional)
  if (fmt.showChart) {
    doc.setDrawColor(226, 226, 226);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, contentW, 48, 1.5, 1.5, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(17, 17, 17);
    doc.text('POSISI & KOMPOSISI KEUANGAN', marginX + 4, y + 6);

    const donutUrl = renderDonutCanvasDataUrl(payload.income, payload.expense);
    if (donutUrl) {
      doc.addImage(donutUrl, 'PNG', marginX + 6, y + 9, 36, 36);
    }

    // Breakdown text next to donut
    const lx = marginX + 48;
    let ly = y + 14;

    doc.setFontSize(8.5);
    doc.setFillColor(47, 107, 71);
    doc.rect(lx, ly - 2.6, 2.8, 2.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(34, 34, 34);
    doc.text(`Pemasukan (${incomePct}%)`, lx + 4.5, ly);
    doc.setTextColor(47, 107, 71);
    doc.text(formatIDR(payload.income), pageW - marginX - 5, ly, { align: 'right' });

    ly += 7;
    doc.setFillColor(34, 34, 34);
    doc.rect(lx, ly - 2.6, 2.8, 2.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(34, 34, 34);
    doc.text(`Pengeluaran (${expensePct}%)`, lx + 4.5, ly);
    doc.text(formatIDR(payload.expense), pageW - marginX - 5, ly, { align: 'right' });

    ly += 5;
    doc.setDrawColor(220, 220, 220);
    doc.line(lx, ly, pageW - marginX - 5, ly);
    ly += 5.5;

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 17, 17);
    doc.text(`Laba / Rugi Bersih (Margin ${marginPct}%)`, lx, ly);
    doc.setTextColor(net >= 0 ? 47 : 140, net >= 0 ? 107 : 47, net >= 0 ? 71 : 47);
    doc.text(formatIDR(net), pageW - marginX - 5, ly, { align: 'right' });

    if (fmt.showCategoryBreakdown) {
      ly += 7;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 100, 100);
      if (payload.expenseByCategory.length > 0) {
        const topCats = payload.expenseByCategory
          .slice(0, 3)
          .map((c) => `${c.category}: ${formatIDR(c.amount)} (${c.pct}%)`)
          .join('  |  ');
        const wrapped = doc.splitTextToSize(`Pengeluaran terbesar: ${topCats}`, contentW - 54);
        doc.text(wrapped, lx, ly);
      } else {
        doc.text('Belum ada pengeluaran tercatat pada periode ini.', lx, ly);
      }
    }

    y += 55;
  }

  // History Jurnal Table (Buku Besar)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 17, 17);
  doc.text(`HISTORY JURNAL (${payload.entries.length} Transaksi)`, marginX, y);
  y += 4;

  const colDate = marginX;
  const colRef = marginX + 22;
  const colDesc = marginX + 46;
  const colDebit = pageW - marginX - 33;
  const colCredit = pageW - marginX - 2;

  const drawTableHeader = () => {
    doc.setFillColor(242, 242, 242);
    doc.rect(marginX, y, contentW, 7, 'F');
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.2);
    doc.line(marginX, y + 7, pageW - marginX, y + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(60, 60, 60);
    doc.text('TANGGAL', colDate + 1.5, y + 4.7);
    doc.text('REF / ID', colRef, y + 4.7);
    doc.text('KETERANGAN & AKUN', colDesc, y + 4.7);
    doc.text('MASUK (DEBIT)', colDebit, y + 4.7, { align: 'right' });
    doc.text('KELUAR (KREDIT)', colCredit, y + 4.7, { align: 'right' });
    y += 7;
  };

  drawTableHeader();

  if (payload.entries.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(120, 120, 120);
    doc.text('Tidak ada transaksi jurnal pada periode ini.', marginX + 3, y + 7);
    y += 12;
  } else {
    doc.setFontSize(7.6);
    payload.entries.forEach((row) => {
      const descText = `${row.description} [${row.category}]`;
      const wrappedDesc = doc.splitTextToSize(descText, 68);
      const rowH = Math.max(6.8, wrappedDesc.length * 3.6 + 2.8);

      if (y + rowH > pageH - 28) {
        doc.addPage();
        y = 16;
        drawTableHeader();
      }

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(55, 55, 55);
      doc.text(row.date || '-', colDate + 1.5, y + 4.4);
      doc.text(row.id.slice(0, 12), colRef, y + 4.4);
      doc.setTextColor(17, 17, 17);
      doc.text(wrappedDesc, colDesc, y + 4.4);

      if (row.type === 'income') {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(47, 107, 71);
        doc.text(formatIDR(row.amount), colDebit, y + 4.4, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(160, 160, 160);
        doc.text('-', colCredit, y + 4.4, { align: 'right' });
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(160, 160, 160);
        doc.text('-', colDebit, y + 4.4, { align: 'right' });
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(34, 34, 34);
        doc.text(formatIDR(row.amount), colCredit, y + 4.4, { align: 'right' });
      }

      doc.setDrawColor(235, 235, 235);
      doc.setLineWidth(0.15);
      doc.line(marginX, y + rowH, pageW - marginX, y + rowH);
      y += rowH;
    });
  }

  // Totals Footer Row
  if (y + 20 > pageH - 18) {
    doc.addPage();
    y = 16;
  }
  doc.setFillColor(247, 247, 247);
  doc.rect(marginX, y, contentW, 7.5, 'F');
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, pageW - marginX, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(17, 17, 17);
  doc.text('TOTAL PERIODE', colDate + 1.5, y + 5);
  doc.setTextColor(47, 107, 71);
  doc.text(formatIDR(payload.income), colDebit, y + 5, { align: 'right' });
  doc.setTextColor(34, 34, 34);
  doc.text(formatIDR(payload.expense), colCredit, y + 5, { align: 'right' });
  y += 7.5;

  doc.setFillColor(net >= 0 ? 234 : 247, net >= 0 ? 244 : 235, net >= 0 ? 238 : 235);
  doc.rect(marginX, y, contentW, 7.5, 'F');
  doc.setTextColor(17, 17, 17);
  doc.text('LABA / RUGI BERSIH (PEMASUKAN − PENGELUARAN)', colDate + 1.5, y + 5);
  doc.setTextColor(net >= 0 ? 47 : 140, net >= 0 ? 107 : 47, net >= 0 ? 71 : 47);
  doc.text(formatIDR(net), colCredit, y + 5, { align: 'right' });
  y += 14;

  // Receivables snapshot (if enabled & any)
  if (fmt.showReceivables && payload.receivables.length > 0) {
    if (y + 24 > pageH - 22) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(122, 92, 54);
    doc.text(
      `PIUTANG KLIEN BERJALAN (${payload.receivables.length} Booking · ${formatIDR(payload.receivablesTotal)})`,
      marginX,
      y
    );
    y += 4;
    doc.setFontSize(7.5);
    payload.receivables.slice(0, 8).forEach(({ booking, bookingCode, remaining }) => {
      if (y + 6 > pageH - 22) {
        doc.addPage();
        y = 16;
      }
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(55, 55, 55);
      doc.text(
        `${bookingCode} · ${booking.clientName} (${booking.service})`,
        marginX + 1.5,
        y + 3.8
      );
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(122, 92, 54);
      doc.text(formatIDR(remaining), pageW - marginX - 2, y + 3.8, { align: 'right' });
      y += 5.4;
    });
    y += 6;
  }

  // Signature block (optional)
  if (fmt.showSignature) {
    if (y + 26 > pageH - 12) {
      doc.addPage();
      y = 20;
    }
    const sigX = pageW - marginX - 55;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(90, 90, 90);
    doc.text(fmt.signatureTitle || 'Mengetahui,', sigX, y + 4);
    doc.line(sigX, y + 20, pageW - marginX, y + 20);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 17, 17);
    doc.text(
      (fmt.signatureName || '').trim() || payload.studio.brandName || 'Makeupartist.byagnayu',
      sigX,
      y + 24.5
    );
    y += 28;
  }

  // Optional footer note
  if ((fmt.footerNote || '').trim()) {
    if (y + 10 > pageH - 8) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(125, 125, 125);
    const wrappedNote = doc.splitTextToSize(fmt.footerNote.trim(), contentW);
    doc.text(wrappedNote, marginX, y + 3);
  }

  const safeKey = payload.periodKey.replace(/[^a-zA-Z0-9_-]/g, '-');
  const filename = `Laporan-Keuangan-${modeTitle}-${safeKey}.pdf`;
  const blob = doc.output('blob');
  return { blob, filename };
}

export async function downloadFinanceReportPdf(payload: FinanceReportPayload): Promise<void> {
  const { blob, filename } = generateFinanceReportPdf(payload);
  const file = new File([blob], filename, { type: 'application/pdf' });

  // On mobile/PWA with native file share support, let user save/share directly if preferred, else download
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  if (isMobile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: filename.replace(/\.pdf$/i, ''),
        files: [file],
      });
      return;
    } catch {
      // Fallback to direct download if share cancelled or unsupported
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
