import { jsPDF } from 'jspdf';
import {
  DEFAULT_PRINT_SETTINGS,
  formatIDR,
  type BookingItem,
  type FinanceReportPrintSettings,
} from '../data/studioData';
import type {
  ClientLedgerRow,
  TrialBalanceRow,
} from './accounting';
import type { ChartSeriesPoint, FinanceChartType } from '../components/FinanceChartPanel';

export type FinancePeriodMode = 'week' | 'month' | 'year' | 'all';

export interface FinanceLedgerRow {
  id: string;
  date: string;
  type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
}

export interface FinanceReportSelection {
  includeFinancialReport: boolean;
  includeTrialBalance: boolean;
  includeClientLedger: boolean;
  chartType: FinanceChartType;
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
  seriesPoints?: ChartSeriesPoint[];
  trialBalance?: {
    rows: TrialBalanceRow[];
    totalDebit: number;
    totalCredit: number;
    isBalanced: boolean;
  };
  clientLedger?: {
    rows: ClientLedgerRow[];
    totalContract: number;
    totalPaid: number;
    totalReceivables: number;
  };
  selection?: FinanceReportSelection;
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
  const match = key.match(/^(\d{4})-W(\d{2})$/);
  if (match) {
    const year = parseInt(match[1], 10);
    const week = parseInt(match[2], 10);
    const start = new Date(year, 0, 1 + (week - 1) * 7);
    const end = new Date(year, 0, 1 + (week - 1) * 7 + 6);
    const maxEnd = new Date(year, 11, 31);
    const actualEnd = end > maxEnd ? maxEnd : end;
    const fmt = (d: Date) => `${d.getDate()} ${ID_MONTHS_SHORT[d.getMonth()]}`;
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

function renderBarCanvasDataUrl(series: ChartSeriesPoint[]): string | null {
  try {
    const w = 440;
    const h = 240;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const pts = series.slice(-6);
    const maxVal = Math.max(1, ...pts.map((p) => Math.max(p.income, p.expense)));
    const padX = 28;
    const padTop = 20;
    const padBottom = 38;
    const innerW = w - padX * 2;
    const innerH = h - padTop - padBottom;

    // Baseline
    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, padTop + innerH);
    ctx.lineTo(w - padX, padTop + innerH);
    ctx.stroke();

    const slotW = innerW / Math.max(1, pts.length);
    const barW = Math.min(26, slotW * 0.3);

    pts.forEach((pt, idx) => {
      const cx = padX + idx * slotW + slotW / 2;
      const incH = (pt.income / maxVal) * innerH;
      const expH = (pt.expense / maxVal) * innerH;

      ctx.fillStyle = '#2f6b47';
      ctx.fillRect(cx - barW - 2, padTop + innerH - incH, barW, incH);

      ctx.fillStyle = '#222222';
      ctx.fillRect(cx + 2, padTop + innerH - expH, barW, expH);

      ctx.fillStyle = '#555555';
      ctx.font = '600 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pt.label.slice(0, 10), cx, h - 14);
    });

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function renderLineCanvasDataUrl(series: ChartSeriesPoint[]): string | null {
  try {
    const w = 440;
    const h = 240;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const pts = series.slice(-8);
    const maxVal = Math.max(1, ...pts.map((p) => Math.max(p.income, p.expense)));
    const padX = 32;
    const padTop = 20;
    const padBottom = 38;
    const innerW = w - padX * 2;
    const innerH = h - padTop - padBottom;

    // Gridlines
    [0, 0.5, 1].forEach((t) => {
      const gy = padTop + innerH * (1 - t);
      ctx.strokeStyle = '#e5e5e5';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, gy);
      ctx.lineTo(w - padX, gy);
      ctx.stroke();
    });

    const getX = (i: number) =>
      pts.length === 1 ? w / 2 : padX + (i / (pts.length - 1)) * innerW;
    const getY = (val: number) => padTop + innerH - (val / maxVal) * innerH;

    // Income line
    if (pts.length > 1) {
      ctx.strokeStyle = '#2f6b47';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      pts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(getX(i), getY(p.income));
        else ctx.lineTo(getX(i), getY(p.income));
      });
      ctx.stroke();

      ctx.strokeStyle = '#222222';
      ctx.lineWidth = 3;
      ctx.beginPath();
      pts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(getX(i), getY(p.expense));
        else ctx.lineTo(getX(i), getY(p.expense));
      });
      ctx.stroke();
    }

    pts.forEach((p, i) => {
      ctx.fillStyle = '#2f6b47';
      ctx.beginPath();
      ctx.arc(getX(i), getY(p.income), 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#222222';
      ctx.beginPath();
      ctx.arc(getX(i), getY(p.expense), 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#555555';
      ctx.font = '600 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.label.slice(0, 8), getX(i), h - 14);
    });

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

  const sel: FinanceReportSelection = payload.selection || {
    includeFinancialReport: true,
    includeTrialBalance: false,
    includeClientLedger: fmt.showReceivables,
    chartType: fmt.showChart ? 'donut' : 'none',
  };

  const net = payload.income - payload.expense;
  const totalFlow = payload.income + payload.expense;
  const incomePct = totalFlow > 0 ? Math.round((payload.income / totalFlow) * 100) : 0;
  const expensePct = totalFlow > 0 ? 100 - incomePct : 0;
  const marginPct = payload.income > 0 ? Math.round((net / payload.income) * 100) : 0;

  let y = 16;

  const drawLetterhead = (rightTitle: string) => {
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
    if (contactLine) doc.text(contactLine, marginX, y + 5);
    if (payload.studio.address) doc.text(payload.studio.address, marginX, y + 9.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(17, 17, 17);
    doc.text(rightTitle, pageW - marginX, y, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    doc.text(`Periode: ${payload.periodLabel}`, pageW - marginX, y + 5, { align: 'right' });

    const printedDate = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    doc.text(`Dicetak: ${printedDate}`, pageW - marginX, y + 9.5, { align: 'right' });

    y += 14;
    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.5);
    doc.line(marginX, y, pageW - marginX, y);
    y += 7;
  };

  const titlePrefix = (fmt.reportTitlePrefix || 'LAPORAN KEUANGAN').trim().toUpperCase();
  const mainTitle =
    sel.includeFinancialReport
      ? `${titlePrefix} ${modeTitle.toUpperCase()}`
      : sel.includeTrialBalance && !sel.includeClientLedger
      ? `NERACA SALDO ${modeTitle.toUpperCase()}`
      : sel.includeClientLedger && !sel.includeTrialBalance
      ? `BUKU BESAR KLIEN`
      : `LAPORAN AKUNTANSI ${modeTitle.toUpperCase()}`;

  drawLetterhead(mainTitle);

  let sectionRendered = false;

  // =========================================================================
  // 1. LAPORAN KEUANGAN (LABA RUGI & REKAPITULASI)
  // =========================================================================
  if (sel.includeFinancialReport) {
    sectionRendered = true;

    // 4 Summary Boxes
    const boxGap = 3;
    const boxW = (contentW - boxGap * 3) / 4;
    const boxH = 17;
    const summaryBoxes = [
      { label: 'TOTAL PENDAPATAN', value: formatIDR(payload.income), color: [47, 107, 71] as [number, number, number] },
      { label: 'TOTAL BEBAN / KELUAR', value: formatIDR(payload.expense), color: [34, 34, 34] as [number, number, number] },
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

      doc.setFontSize(9.2);
      doc.setTextColor(box.color[0], box.color[1], box.color[2]);
      doc.text(box.value, bx + 3, y + 12.2);
    });

    y += boxH + 7;

    // Optional Chart Block (Lingkaran / Batang / Garis)
    if (sel.chartType !== 'none') {
      const series =
        payload.seriesPoints && payload.seriesPoints.length > 0
          ? payload.seriesPoints
          : [{ label: payload.periodLabel.slice(0, 10), income: payload.income, expense: payload.expense }];

      const chartH = sel.chartType === 'donut' ? 48 : 52;
      doc.setDrawColor(226, 226, 226);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, y, contentW, chartH, 1.5, 1.5, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(17, 17, 17);
      const chartTitle =
        sel.chartType === 'donut'
          ? 'GRAFIK LINGKARAN — POSISI KEUANGAN'
          : sel.chartType === 'bar'
          ? 'GRAFIK BATANG — PERBANDINGAN ARUS KAS'
          : 'GRAFIK GARIS — TREN ARUS KAS';
      doc.text(chartTitle, marginX + 4, y + 6);

      if (sel.chartType === 'donut') {
        const imgUrl = renderDonutCanvasDataUrl(payload.income, payload.expense);
        if (imgUrl) doc.addImage(imgUrl, 'PNG', marginX + 6, y + 9, 36, 36);
      } else if (sel.chartType === 'bar') {
        const imgUrl = renderBarCanvasDataUrl(series);
        if (imgUrl) doc.addImage(imgUrl, 'PNG', marginX + 4, y + 9, 68, 38);
      } else if (sel.chartType === 'line') {
        const imgUrl = renderLineCanvasDataUrl(series);
        if (imgUrl) doc.addImage(imgUrl, 'PNG', marginX + 4, y + 9, 68, 38);
      }

      const lx = sel.chartType === 'donut' ? marginX + 48 : marginX + 78;
      let ly = y + 14;

      doc.setFontSize(8.2);
      doc.setFillColor(47, 107, 71);
      doc.rect(lx, ly - 2.6, 2.6, 2.6, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(34, 34, 34);
      doc.text(`Pendapatan (${incomePct}%)`, lx + 4.2, ly);
      doc.setTextColor(47, 107, 71);
      doc.text(formatIDR(payload.income), pageW - marginX - 5, ly, { align: 'right' });

      ly += 6.5;
      doc.setFillColor(34, 34, 34);
      doc.rect(lx, ly - 2.6, 2.6, 2.6, 'F');
      doc.setTextColor(34, 34, 34);
      doc.text(`Beban (${expensePct}%)`, lx + 4.2, ly);
      doc.text(formatIDR(payload.expense), pageW - marginX - 5, ly, { align: 'right' });

      ly += 4.5;
      doc.setDrawColor(220, 220, 220);
      doc.line(lx, ly, pageW - marginX - 5, ly);
      ly += 5;

      doc.setTextColor(17, 17, 17);
      doc.text(`Laba Bersih (${marginPct}%)`, lx, ly);
      doc.setTextColor(net >= 0 ? 47 : 140, net >= 0 ? 107 : 47, net >= 0 ? 71 : 47);
      doc.text(formatIDR(net), pageW - marginX - 5, ly, { align: 'right' });

      if (fmt.showCategoryBreakdown) {
        ly += 6.5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(100, 100, 100);
        const maxTextW = pageW - marginX - 6 - lx;
        if (payload.expenseByCategory.length > 0) {
          const topCats = payload.expenseByCategory
            .slice(0, 3)
            .map((c) => `${c.category}: ${c.pct}%`)
            .join(' · ');
          doc.text(doc.splitTextToSize(`Beban terbesar: ${topCats}`, maxTextW), lx, ly);
        } else {
          doc.text('Belum ada beban pada periode ini.', lx, ly);
        }
      }

      y += chartH + 7;
    }

    // History Jurnal Table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(17, 17, 17);
    doc.text(`RINGKASAN JURNAL TRANSAKSI (${payload.entries.length})`, marginX, y);
    y += 4;

    const colDate = marginX;
    const colRef = marginX + 22;
    const colDesc = marginX + 46;
    const colDebit = pageW - marginX - 33;
    const colCredit = pageW - marginX - 2;

    const drawHeader = () => {
      doc.setFillColor(242, 242, 242);
      doc.rect(marginX, y, contentW, 7, 'F');
      doc.setDrawColor(200, 200, 200);
      doc.line(marginX, y + 7, pageW - marginX, y + 7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(60, 60, 60);
      doc.text('TANGGAL', colDate + 1.5, y + 4.7);
      doc.text('REF / ID', colRef, y + 4.7);
      doc.text('KETERANGAN & KATEGORI', colDesc, y + 4.7);
      doc.text('MASUK (DEBIT)', colDebit, y + 4.7, { align: 'right' });
      doc.text('KELUAR (KREDIT)', colCredit, y + 4.7, { align: 'right' });
      y += 7;
    };

    drawHeader();

    if (payload.entries.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text('Tidak ada transaksi pada periode ini.', marginX + 3, y + 6.5);
      y += 11;
    } else {
      doc.setFontSize(7.4);
      payload.entries.forEach((row) => {
        const desc = `${row.description} [${row.category}]`;
        const wrapped = doc.splitTextToSize(desc, 68);
        const rowH = Math.max(6.4, wrapped.length * 3.5 + 2.6);
        if (y + rowH > pageH - 26) {
          doc.addPage();
          y = 16;
          drawHeader();
        }
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(60, 60, 60);
        doc.text(row.date || '-', colDate + 1.5, y + 4.2);
        doc.text(row.id.slice(0, 12), colRef, y + 4.2);
        doc.setTextColor(17, 17, 17);
        doc.text(wrapped, colDesc, y + 4.2);
        if (row.type === 'income') {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(47, 107, 71);
          doc.text(formatIDR(row.amount), colDebit, y + 4.2, { align: 'right' });
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(160, 160, 160);
          doc.text('-', colCredit, y + 4.2, { align: 'right' });
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(160, 160, 160);
          doc.text('-', colDebit, y + 4.2, { align: 'right' });
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(34, 34, 34);
          doc.text(formatIDR(row.amount), colCredit, y + 4.2, { align: 'right' });
        }
        doc.setDrawColor(235, 235, 235);
        doc.line(marginX, y + rowH, pageW - marginX, y + rowH);
        y += rowH;
      });
    }

    if (y + 18 > pageH - 18) {
      doc.addPage();
      y = 16;
    }
    doc.setFillColor(247, 247, 247);
    doc.rect(marginX, y, contentW, 7.2, 'F');
    doc.setDrawColor(17, 17, 17);
    doc.line(marginX, y, pageW - marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(17, 17, 17);
    doc.text('TOTAL PERIODE', colDate + 1.5, y + 4.9);
    doc.setTextColor(47, 107, 71);
    doc.text(formatIDR(payload.income), colDebit, y + 4.9, { align: 'right' });
    doc.setTextColor(34, 34, 34);
    doc.text(formatIDR(payload.expense), colCredit, y + 4.9, { align: 'right' });
    y += 7.2;

    doc.setFillColor(net >= 0 ? 234 : 247, net >= 0 ? 244 : 235, net >= 0 ? 238 : 235);
    doc.rect(marginX, y, contentW, 7.2, 'F');
    doc.setTextColor(17, 17, 17);
    doc.text('LABA / RUGI BERSIH', colDate + 1.5, y + 4.9);
    doc.setTextColor(net >= 0 ? 47 : 140, net >= 0 ? 107 : 47, net >= 0 ? 71 : 47);
    doc.text(formatIDR(net), colCredit, y + 4.9, { align: 'right' });
    y += 14;
  }

  // =========================================================================
  // 2. NERACA SALDO (TRIAL BALANCE)
  // =========================================================================
  if (sel.includeTrialBalance && payload.trialBalance) {
    if (sectionRendered && y + 50 > pageH - 22) {
      doc.addPage();
      y = 16;
      drawLetterhead(`NERACA SALDO ${modeTitle.toUpperCase()}`);
    } else if (sectionRendered) {
      y += 4;
    }
    sectionRendered = true;

    const tb = payload.trialBalance;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 17, 17);
    doc.text(`NERACA SALDO (${tb.isBalanced ? 'SEIMBANG' : 'SELISIH'})`, marginX, y);
    y += 4;

    const colCode = marginX + 2;
    const colName = marginX + 24;
    const colGrp = marginX + 102;
    const colDb = pageW - marginX - 33;
    const colCr = pageW - marginX - 2;

    doc.setFillColor(242, 242, 242);
    doc.rect(marginX, y, contentW, 7, 'F');
    doc.setDrawColor(200, 200, 200);
    doc.line(marginX, y + 7, pageW - marginX, y + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(60, 60, 60);
    doc.text('KODE', colCode, y + 4.7);
    doc.text('NAMA AKUN (SAK EMKM)', colName, y + 4.7);
    doc.text('KELOMPOK', colGrp, y + 4.7);
    doc.text('DEBIT', colDb, y + 4.7, { align: 'right' });
    doc.text('KREDIT', colCr, y + 4.7, { align: 'right' });
    y += 7;

    if (tb.rows.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text('Belum ada saldo akun tercatat pada periode ini.', colCode, y + 6.5);
      y += 11;
    } else {
      doc.setFontSize(7.8);
      tb.rows.forEach((row) => {
        if (y + 7 > pageH - 22) {
          doc.addPage();
          y = 16;
        }
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(80, 80, 80);
        doc.text(row.account.code, colCode, y + 4.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(17, 17, 17);
        doc.text(row.account.name, colName, y + 4.5);
        doc.setTextColor(100, 100, 100);
        doc.text(row.account.group, colGrp, y + 4.5);
        doc.setTextColor(47, 107, 71);
        doc.text(row.debit > 0 ? formatIDR(row.debit) : '-', colDb, y + 4.5, { align: 'right' });
        doc.setTextColor(34, 34, 34);
        doc.text(row.credit > 0 ? formatIDR(row.credit) : '-', colCr, y + 4.5, { align: 'right' });
        doc.setDrawColor(235, 235, 235);
        doc.line(marginX, y + 6.8, pageW - marginX, y + 6.8);
        y += 6.8;
      });
    }

    doc.setFillColor(247, 247, 247);
    doc.rect(marginX, y, contentW, 7.5, 'F');
    doc.setDrawColor(17, 17, 17);
    doc.line(marginX, y, pageW - marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(17, 17, 17);
    doc.text('TOTAL NERACA SALDO', colCode, y + 5);
    doc.setTextColor(47, 107, 71);
    doc.text(formatIDR(tb.totalDebit), colDb, y + 5, { align: 'right' });
    doc.setTextColor(34, 34, 34);
    doc.text(formatIDR(tb.totalCredit), colCr, y + 5, { align: 'right' });
    y += 14;
  }

  // =========================================================================
  // 3. BUKU BESAR KLIEN (PIUTANG & DP KLIEN)
  // =========================================================================
  if (sel.includeClientLedger && payload.clientLedger) {
    if (sectionRendered && y + 50 > pageH - 22) {
      doc.addPage();
      y = 16;
      drawLetterhead('BUKU BESAR KLIEN (PIUTANG)');
    } else if (sectionRendered) {
      y += 4;
    }
    sectionRendered = true;

    const cl = payload.clientLedger;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(122, 92, 54);
    doc.text(
      `BUKU BESAR KLIEN — PIUTANG & PEMBAYARAN (${cl.rows.length} Klien)`,
      marginX,
      y
    );
    y += 4;

    const cCode = marginX + 1.5;
    const cName = marginX + 32;
    const cTotal = pageW - marginX - 66;
    const cPaid = pageW - marginX - 40;
    const cRem = pageW - marginX - 18;
    const cStat = pageW - marginX - 1.5;

    doc.setFillColor(242, 242, 242);
    doc.rect(marginX, y, contentW, 7, 'F');
    doc.setDrawColor(200, 200, 200);
    doc.line(marginX, y + 7, pageW - marginX, y + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(60, 60, 60);
    doc.text('NO. BOOKING', cCode, y + 4.7);
    doc.text('KLIEN & PAKET', cName, y + 4.7);
    doc.text('KONTRAK', cTotal, y + 4.7, { align: 'right' });
    doc.text('TERBAYAR', cPaid, y + 4.7, { align: 'right' });
    doc.text('PIUTANG', cRem, y + 4.7, { align: 'right' });
    doc.text('STATUS', cStat, y + 4.7, { align: 'right' });
    y += 7;

    if (cl.rows.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text('Belum ada data klien pada booking.', cCode, y + 6.5);
      y += 11;
    } else {
      doc.setFontSize(7.2);
      cl.rows.forEach((r) => {
        if (y + 8 > pageH - 22) {
          doc.addPage();
          y = 16;
        }
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(122, 92, 54);
        doc.text(r.bookingCode.slice(0, 18), cCode, y + 4.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(17, 17, 17);
        const nameText = `${r.booking.clientName} (${r.booking.service})`;
        doc.text(doc.splitTextToSize(nameText, 56)[0], cName, y + 4.5);
        doc.text(formatIDR(r.totalContract), cTotal, y + 4.5, { align: 'right' });
        doc.setTextColor(47, 107, 71);
        doc.text(formatIDR(r.paidAmount), cPaid, y + 4.5, { align: 'right' });
        doc.setTextColor(r.receivable > 0 ? 122 : 130, r.receivable > 0 ? 92 : 130, r.receivable > 0 ? 54 : 130);
        doc.text(r.receivable > 0 ? formatIDR(r.receivable) : '-', cRem, y + 4.5, { align: 'right' });
        doc.setTextColor(60, 60, 60);
        doc.text(r.statusLabel === 'Menunggu Pelunasan' ? 'DP' : r.statusLabel, cStat, y + 4.5, { align: 'right' });
        doc.setDrawColor(235, 235, 235);
        doc.line(marginX, y + 6.8, pageW - marginX, y + 6.8);
        y += 6.8;
      });
    }

    doc.setFillColor(247, 247, 247);
    doc.rect(marginX, y, contentW, 7.5, 'F');
    doc.setDrawColor(17, 17, 17);
    doc.line(marginX, y, pageW - marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(17, 17, 17);
    doc.text('TOTAL', cCode, y + 5);
    doc.text(formatIDR(cl.totalContract), cTotal, y + 5, { align: 'right' });
    doc.setTextColor(47, 107, 71);
    doc.text(formatIDR(cl.totalPaid), cPaid, y + 5, { align: 'right' });
    doc.setTextColor(122, 92, 54);
    doc.text(formatIDR(cl.totalReceivables), cRem, y + 5, { align: 'right' });
    y += 14;
  }

  // Signature Block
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

  if ((fmt.footerNote || '').trim()) {
    if (y + 10 > pageH - 8) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(125, 125, 125);
    doc.text(doc.splitTextToSize(fmt.footerNote.trim(), contentW), marginX, y + 3);
  }

  const safeKey = payload.periodKey.replace(/[^a-zA-Z0-9_-]/g, '-');
  const filename = `Laporan-Keuangan-${modeTitle}-${safeKey}.pdf`;
  const blob = doc.output('blob');
  return { blob, filename };
}

export async function downloadFinanceReportPdf(payload: FinanceReportPayload): Promise<void> {
  const { blob, filename } = generateFinanceReportPdf(payload);
  const file = new File([blob], filename, { type: 'application/pdf' });

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  if (isMobile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: filename.replace(/\.pdf$/i, ''),
        files: [file],
      });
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
