import { jsPDF } from 'jspdf';
import {
  DEFAULT_PRINT_SETTINGS,
  formatIDR,
  type BookingItem,
  type FinanceReportPrintSettings,
} from '../data/studioData';
import type {
  ClientLedgerRow,
  FinancialStatementsData,
  GeneralLedgerAccount,
  TaxFiscalReportData,
  TrialBalanceRow,
} from './accounting';
import type { ChartSeriesPoint, FinanceChartType } from '../components/FinanceChartPanel';

export type FinancePeriodMode =
  | 'day'
  | 'week'
  | 'month'
  | 'quarter'
  | 'semester'
  | 'year'
  | 'custom'
  | 'all';

export interface FinanceLedgerRow {
  id: string;
  date: string;
  type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
}

export interface FinanceReportSelection {
  // 1. Menu Laporan Statement
  neracaKeuangan: boolean;
  labaRugi: boolean;
  arusKas: boolean;
  // 2. Menu Buku Besar
  bukuBesarUmum: boolean;
  bukuBesarKlien: boolean;
  neracaSaldo: boolean;
  // 3. Menu Pajak & Fiskal
  laporanPajakFiskal: boolean;
  dataFakturPajak: boolean;
  // Grafik & opsi custom tanggal cetak
  chartType: FinanceChartType;
  customStartDate?: string;
  customEndDate?: string;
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
  generalLedger?: GeneralLedgerAccount[];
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
  statements?: FinancialStatementsData;
  taxReport?: TaxFiscalReportData;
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

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatIndonesianShortDate(iso?: string, lang: 'id' | 'en' = 'id'): string {
  if (!iso) return '-';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (Number.isNaN(m) || Number.isNaN(d) || m < 1 || m > 12) return iso;
  const monthsShort = lang === 'en' ? EN_MONTHS_SHORT : ID_MONTHS_SHORT;
  return `${String(d).padStart(2, '0')} ${monthsShort[m - 1]} ${parts[0]}`;
}

export function getWeekKeyFromDate(dateStr: string): string {
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return 'tanpa-tanggal';
  const start = new Date(dt.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((dt.getTime() - start.getTime()) / 86400000) + 1;
  const weekNum = Math.ceil(dayOfYear / 7);
  return `${dt.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

export function formatPeriodLabel(
  mode: FinancePeriodMode,
  key: string,
  customStart?: string,
  customEnd?: string,
  lang: 'id' | 'en' = 'id'
): string {
  const isEn = lang === 'en';
  const months = isEn ? EN_MONTHS : ID_MONTHS;
  const monthsShort = isEn ? EN_MONTHS_SHORT : ID_MONTHS_SHORT;
  if (mode === 'custom') {
    const s = formatIndonesianShortDate(customStart, lang);
    const e = formatIndonesianShortDate(customEnd, lang);
    return `${s} – ${e}`;
  }
  if (mode === 'all' || key === 'all') return isEn ? 'All Periods' : 'Semua Periode';
  if (mode === 'day') return formatIndonesianShortDate(key, lang);
  if (mode === 'year') return isEn ? `Year ${key}` : `Tahun ${key}`;
  if (mode === 'month') {
    const parts = key.split('-');
    if (parts.length === 2) {
      const y = parts[0];
      const m = parseInt(parts[1], 10);
      if (m >= 1 && m <= 12) return `${months[m - 1]} ${y}`;
    }
    return key;
  }
  if (mode === 'quarter') {
    const qMatch = key.match(/^(\d{4})-Q([1-4])$/);
    if (qMatch) {
      const qLabels = isEn
        ? ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec']
        : ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Okt–Des'];
      const qIdx = parseInt(qMatch[2], 10) - 1;
      return `${isEn ? 'Quarter' : 'Kuartal'} ${qMatch[2]} (${qLabels[qIdx]}) ${qMatch[1]}`;
    }
    return key;
  }
  if (mode === 'semester') {
    const sMatch = key.match(/^(\d{4})-S([1-2])$/);
    if (sMatch) {
      const sLabel = sMatch[2] === '1' ? 'Jan–Jun' : isEn ? 'Jul–Dec' : 'Jul–Des';
      return `Semester ${sMatch[2]} (${sLabel}) ${sMatch[1]}`;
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
    const fmt = (d: Date) => `${d.getDate()} ${monthsShort[d.getMonth()]}`;
    return `${year} · ${isEn ? 'Week' : 'Minggu'} ${String(week).padStart(2, '0')} (${fmt(start)}–${fmt(actualEnd)})`;
  }
  return key;
}

export function getPeriodModeTitle(mode: FinancePeriodMode): string {
  if (mode === 'day') return 'Harian';
  if (mode === 'week') return 'Mingguan';
  if (mode === 'month') return 'Bulanan';
  if (mode === 'quarter') return 'Kuartalan';
  if (mode === 'semester') return 'Semester';
  if (mode === 'year') return 'Tahunan';
  if (mode === 'custom') return 'Periode Khusus';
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
    ctx.fillText(
      total <= 0 ? 'BELUM ADA DATA' : net >= 0 ? 'SURPLUS KAS' : 'DEFISIT KAS',
      cx,
      cy - 18
    );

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
    neracaKeuangan: true,
    labaRugi: true,
    arusKas: true,
    bukuBesarUmum: false,
    bukuBesarKlien: fmt.showReceivables,
    neracaSaldo: true,
    laporanPajakFiskal: false,
    dataFakturPajak: false,
    chartType: fmt.showChart ? 'donut' : 'none',
  };

  const net = payload.income - payload.expense;
  const totalFlow = payload.income + payload.expense;
  const incomePct = totalFlow > 0 ? Math.round((payload.income / totalFlow) * 100) : 0;
  const expensePct = totalFlow > 0 ? 100 - incomePct : 0;
  const marginPct = payload.income > 0 ? Math.round((net / payload.income) * 100) : 0;

  let y = 16;
  let sectionRendered = false;
  let sectionIndex = 0;

  const drawLetterhead = (rightTitle: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(17, 17, 17);
    doc.text(payload.studio.brandName || 'Makeupartist.byagnayu', marginX, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(95, 95, 95);
    const contactLine = [payload.studio.email, payload.studio.phone]
      .filter(Boolean)
      .join(' · ');
    if (contactLine) doc.text(contactLine, marginX, y + 4.8);
    if (payload.studio.address) doc.text(payload.studio.address, marginX, y + 9);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(17, 17, 17);
    doc.text(rightTitle, pageW - marginX, y, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(80, 80, 80);
    doc.text(`Periode: ${payload.periodLabel}`, pageW - marginX, y + 4.8, { align: 'right' });

    const printedDate = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    doc.text(`Dicetak: ${printedDate}`, pageW - marginX, y + 9, { align: 'right' });

    y += 13;
    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.5);
    doc.line(marginX, y, pageW - marginX, y);
    y += 7;
  };

  const startSection = (title: string, minHeight = 68) => {
    const maxSinglePageContent = pageH - 42;
    const needed = Math.min(Math.max(minHeight, 36), maxSinglePageContent);
    if (sectionRendered) {
      if (y + 10.5 + needed > pageH - 20) {
        doc.addPage();
        y = 16;
        drawLetterhead(title);
      } else {
        // Pembatas tegas antar jenis laporan
        y += 3;
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.35);
        doc.line(marginX, y, pageW - marginX, y);
        doc.setDrawColor(232, 232, 232);
        doc.setLineWidth(0.2);
        doc.line(marginX, y + 1.2, pageW - marginX, y + 1.2);
        y += 7.5;
      }
    } else if (y + needed > pageH - 20) {
      doc.addPage();
      y = 16;
      drawLetterhead(title);
    }
    sectionRendered = true;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 22) {
      doc.addPage();
      y = 16;
    }
  };

  const drawSubHeading = (
    label: string,
    categoryTag = 'LAPORAN',
    _accentBg: [number, number, number] = [20, 20, 20]
  ) => {
    ensureSpace(18);
    sectionIndex += 1;
    const numStr = String(sectionIndex).padStart(2, '0');
    const barH = 8.4;

    doc.setFillColor(20, 20, 20);
    doc.roundedRect(marginX, y, contentW, barH, 1.2, 1.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(255, 255, 255);
    doc.text(`${numStr}  |  ${label}`, marginX + 3.5, y + 5.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(210, 210, 210);
    doc.text(categoryTag.toUpperCase(), pageW - marginX - 3.5, y + 5.5, {
      align: 'right',
    });

    y += barH + 2.5;
  };

  const drawKeyValueRow = (
    left: string,
    right: string,
    opts?: { bold?: boolean; indent?: number; bg?: [number, number, number]; color?: [number, number, number]; topBorder?: boolean }
  ) => {
    ensureSpace(8);
    const rowH = 6.8;
    if (opts?.bg) {
      doc.setFillColor(opts.bg[0], opts.bg[1], opts.bg[2]);
      doc.rect(marginX, y, contentW, rowH, 'F');
    }
    if (opts?.topBorder) {
      doc.setDrawColor(17, 17, 17);
      doc.setLineWidth(0.3);
      doc.line(marginX, y, pageW - marginX, y);
    }
    doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(opts?.bold ? 8 : 7.8);
    doc.setTextColor(opts?.color ? opts.color[0] : 25, opts?.color ? opts.color[1] : 25, opts?.color ? opts.color[2] : 25);
    doc.text(left, marginX + 2 + (opts?.indent || 0), y + 4.6);
    doc.text(right, pageW - marginX - 2, y + 4.6, { align: 'right' });
    doc.setDrawColor(235, 235, 235);
    doc.setLineWidth(0.15);
    doc.line(marginX, y + rowH, pageW - marginX, y + rowH);
    y += rowH;
  };

  const titlePrefix = (fmt.reportTitlePrefix || 'LAPORAN KEUANGAN').trim().toUpperCase();
  drawLetterhead(`${titlePrefix} — ${modeTitle.toUpperCase()}`);

  // Optional Chart Block at top when enabled
  if (sel.chartType !== 'none') {
    const series =
      payload.seriesPoints && payload.seriesPoints.length > 0
        ? payload.seriesPoints
        : [{ label: payload.periodLabel.slice(0, 10), income: payload.income, expense: payload.expense }];

    const chartH = sel.chartType === 'donut' ? 46 : 50;
    doc.setDrawColor(224, 224, 224);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, contentW, chartH, 1.5, 1.5, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(17, 17, 17);
    const chartTitle =
      sel.chartType === 'donut'
        ? 'GRAFIK LINGKARAN — POSISI ARUS KAS'
        : sel.chartType === 'bar'
        ? 'GRAFIK BATANG — PERBANDINGAN ARUS KAS'
        : 'GRAFIK GARIS — TREN ARUS KAS';
    doc.text(chartTitle, marginX + 4, y + 5.8);

    if (sel.chartType === 'donut') {
      const imgUrl = renderDonutCanvasDataUrl(payload.income, payload.expense);
      if (imgUrl) doc.addImage(imgUrl, 'PNG', marginX + 6, y + 8.5, 34, 34);
    } else if (sel.chartType === 'bar') {
      const imgUrl = renderBarCanvasDataUrl(series);
      if (imgUrl) doc.addImage(imgUrl, 'PNG', marginX + 4, y + 8.5, 68, 37);
    } else if (sel.chartType === 'line') {
      const imgUrl = renderLineCanvasDataUrl(series);
      if (imgUrl) doc.addImage(imgUrl, 'PNG', marginX + 4, y + 8.5, 68, 37);
    }

    const lx = sel.chartType === 'donut' ? marginX + 46 : marginX + 78;
    let ly = y + 13.5;

    doc.setFontSize(8);
    doc.setFillColor(47, 107, 71);
    doc.rect(lx, ly - 2.4, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(34, 34, 34);
    doc.text(`Kas Masuk (${incomePct}%)`, lx + 4, ly);
    doc.setTextColor(47, 107, 71);
    doc.text(formatIDR(payload.income), pageW - marginX - 5, ly, { align: 'right' });

    ly += 6.2;
    doc.setFillColor(34, 34, 34);
    doc.rect(lx, ly - 2.4, 2.5, 2.5, 'F');
    doc.setTextColor(34, 34, 34);
    doc.text(`Kas Keluar (${expensePct}%)`, lx + 4, ly);
    doc.text(formatIDR(payload.expense), pageW - marginX - 5, ly, { align: 'right' });

    ly += 4.2;
    doc.setDrawColor(220, 220, 220);
    doc.line(lx, ly, pageW - marginX - 5, ly);
    ly += 5;

    doc.setTextColor(17, 17, 17);
    doc.text(`${net >= 0 ? 'Surplus Kas' : 'Defisit Kas'} (${marginPct}%)`, lx, ly);
    doc.setTextColor(net >= 0 ? 47 : 140, net >= 0 ? 107 : 47, net >= 0 ? 71 : 47);
    doc.text(formatIDR(net), pageW - marginX - 5, ly, { align: 'right' });

    if (fmt.showCategoryBreakdown && payload.expenseByCategory.length > 0) {
      ly += 6.2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(100, 100, 100);
      const topCats = payload.expenseByCategory
        .slice(0, 3)
        .map((c) => `${c.category}: ${c.pct}%`)
        .join(' · ');
      doc.text(doc.splitTextToSize(`Pengeluaran terbesar: ${topCats}`, pageW - marginX - 6 - lx), lx, ly);
    }

    y += chartH + 7;
  }

  // =========================================================================
  // MENU 1: LAPORAN STATEMENT
  // =========================================================================

  // 1A. LABA DAN RUGI
  if (sel.labaRugi && payload.statements) {
    const is = payload.statements.incomeStatement;
    const revRows = Math.max(1, is.revenues.length);
    const expRows = Math.max(1, is.expenses.length);
    const hasDpNote = payload.income > is.totalRevenue;
    const estH = 12 + (5 + revRows + expRows) * 6.8 + (hasDpNote ? 12 : 0) + 7;
    startSection('LAPORAN LABA DAN RUGI', estH);
    drawSubHeading('LAPORAN LABA DAN RUGI (SAK EMKM)', 'LAPORAN STATEMENT');

    drawKeyValueRow('PENDAPATAN USAHA', '', { bold: true, bg: [242, 242, 242] });
    if (is.revenues.length === 0) {
      drawKeyValueRow('Belum ada pendapatan tercatat pada periode ini', formatIDR(0), { indent: 4, color: [120, 120, 120] });
    } else {
      is.revenues.forEach((r) =>
        drawKeyValueRow(`${r.code} · ${r.name}`, formatIDR(r.amount), { indent: 4, color: [47, 107, 71] })
      );
    }
    drawKeyValueRow('Total Pendapatan', formatIDR(is.totalRevenue), { bold: true, bg: [247, 247, 247], color: [47, 107, 71], topBorder: true });

    drawKeyValueRow('BEBAN OPERASIONAL', '', { bold: true, bg: [242, 242, 242] });
    if (is.expenses.length === 0) {
      drawKeyValueRow('Belum ada beban tercatat pada periode ini', formatIDR(0), { indent: 4, color: [120, 120, 120] });
    } else {
      is.expenses.forEach((e) =>
        drawKeyValueRow(`${e.code} · ${e.name}`, formatIDR(e.amount), { indent: 4 })
      );
    }
    drawKeyValueRow('Total Beban Operasional', formatIDR(is.totalExpenses), { bold: true, bg: [247, 247, 247], topBorder: true });

    drawKeyValueRow(
      `LABA / (RUGI) BERSIH (Margin ${is.profitMargin}%)`,
      formatIDR(is.netProfit),
      {
        bold: true,
        bg: is.netProfit >= 0 ? [234, 244, 238] : [249, 236, 236],
        color: is.netProfit >= 0 ? [47, 107, 71] : [140, 47, 47],
        topBorder: true,
      }
    );
    if (payload.income > is.totalRevenue) {
      y += 2;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7);
      doc.setTextColor(100, 100, 100);
      const dpNote = doc.splitTextToSize(
        'Catatan SAK EMKM: DP klien yang belum lunas (akun 2-101) tercatat di Arus Kas & Neraca (Liabilitas), dan otomatis diakui sebagai Pendapatan Usaha (4-1xx) saat pelunasan diposting.',
        contentW
      );
      doc.text(dpNote, marginX, y + 3);
      y += dpNote.length * 3.5 + 2;
    }
    y += 7;
  }

  // 1B. NERACA KEUANGAN (LAPORAN POSISI KEUANGAN)
  if (sel.neracaKeuangan && payload.statements) {
    const bs = payload.statements.balanceSheet;
    const curRows = Math.max(1, bs.currentAssets.length);
    const fixRows = bs.fixedAssets.length > 0 ? bs.fixedAssets.length + 1 : 0;
    const liabRows = Math.max(1, bs.liabilities.length);
    const eqRows = Math.max(1, bs.equity.length);
    const estBsH = 12 + (7 + curRows + fixRows + liabRows + eqRows) * 6.8 + 8;
    startSection('NERACA KEUANGAN', estBsH);
    drawSubHeading('NERACA KEUANGAN / POSISI KEUANGAN', 'LAPORAN STATEMENT');

    drawKeyValueRow('ASET LANCAR', '', { bold: true, bg: [242, 242, 242] });
    if (bs.currentAssets.length === 0) {
      drawKeyValueRow('Belum ada saldo aset lancar', formatIDR(0), { indent: 4, color: [120, 120, 120] });
    } else {
      bs.currentAssets.forEach((a) =>
        drawKeyValueRow(`${a.code} · ${a.name}`, formatIDR(a.amount), { indent: 4 })
      );
    }

    if (bs.fixedAssets.length > 0) {
      drawKeyValueRow('ASET TETAP', '', { bold: true, bg: [242, 242, 242] });
      bs.fixedAssets.forEach((a) =>
        drawKeyValueRow(`${a.code} · ${a.name}`, formatIDR(a.amount), { indent: 4 })
      );
    }
    drawKeyValueRow('TOTAL ASET', formatIDR(bs.totalAssets), { bold: true, bg: [247, 247, 247], color: [17, 17, 17], topBorder: true });

    drawKeyValueRow('LIABILITAS (KEWAJIBAN)', '', { bold: true, bg: [242, 242, 242] });
    if (bs.liabilities.length === 0) {
      drawKeyValueRow('Tidak ada liabilitas tercatat', formatIDR(0), { indent: 4, color: [120, 120, 120] });
    } else {
      bs.liabilities.forEach((l) =>
        drawKeyValueRow(`${l.code} · ${l.name}`, formatIDR(l.amount), { indent: 4 })
      );
    }
    drawKeyValueRow('Total Liabilitas', formatIDR(bs.totalLiabilities), { bold: true, bg: [247, 247, 247] });

    drawKeyValueRow('EKUITAS', '', { bold: true, bg: [242, 242, 242] });
    bs.equity.forEach((eq) =>
      drawKeyValueRow(`${eq.code} · ${eq.name}`, formatIDR(eq.amount), { indent: 4 })
    );
    drawKeyValueRow('Total Ekuitas', formatIDR(bs.totalEquity), { bold: true, bg: [247, 247, 247] });

    drawKeyValueRow('TOTAL LIABILITAS & EKUITAS', formatIDR(bs.totalLiabilitiesAndEquity), {
      bold: true,
      bg: [234, 244, 238],
      color: [47, 107, 71],
      topBorder: true,
    });
    y += 7;
  }

  // 1C. LAPORAN ALUR KAS
  if (sel.arusKas && payload.statements) {
    const cf = payload.statements.cashFlow;
    const estCfH = 12 + 12 * 6.8 + 8;
    startSection('LAPORAN ALUR KAS', estCfH);
    drawSubHeading('LAPORAN ALUR KAS (ARUS KAS)', 'LAPORAN STATEMENT');

    drawKeyValueRow('ARUS KAS DARI AKTIVITAS OPERASI', '', { bold: true, bg: [242, 242, 242] });
    drawKeyValueRow('Penerimaan kas dari klien & pendapatan usaha', formatIDR(cf.operatingInflows), { indent: 4, color: [47, 107, 71] });
    drawKeyValueRow('Pengeluaran kas untuk beban & restock operasional', `(${formatIDR(cf.operatingOutflows)})`, { indent: 4 });
    drawKeyValueRow('Arus Kas Bersih Aktivitas Operasi', formatIDR(cf.netOperating), { bold: true, bg: [247, 247, 247] });

    drawKeyValueRow('ARUS KAS DARI AKTIVITAS INVESTASI', '', { bold: true, bg: [242, 242, 242] });
    drawKeyValueRow('Pembelian / mutasi peralatan & aset tetap', formatIDR(cf.investingNet), { indent: 4 });

    drawKeyValueRow('ARUS KAS DARI AKTIVITAS PENDANAAN', '', { bold: true, bg: [242, 242, 242] });
    drawKeyValueRow('Setoran modal, prive pemilik & pinjaman', formatIDR(cf.financingNet), { indent: 4 });

    drawKeyValueRow('KENAIKAN / (PENURUNAN) KAS BERSIH', formatIDR(cf.netCashChange), {
      bold: true,
      bg: cf.netCashChange >= 0 ? [234, 244, 238] : [249, 236, 236],
      color: cf.netCashChange >= 0 ? [47, 107, 71] : [140, 47, 47],
      topBorder: true,
    });
    drawKeyValueRow('Posisi Akhir: 1-101 Kas Tunai Studio', formatIDR(cf.cashTunaiBalance), { indent: 4 });
    drawKeyValueRow('Posisi Akhir: 1-102 Bank Mandiri (Rekening Usaha)', formatIDR(cf.bankMandiriBalance), { indent: 4 });
    drawKeyValueRow('TOTAL POSISI KAS & BANK', formatIDR(cf.totalCashAndBank), { bold: true, bg: [247, 247, 247], topBorder: true });
    y += 7;
  }

  // =========================================================================
  // MENU 2: BUKU BESAR
  // =========================================================================

  // 2A. BUKU BESAR UMUM
  if (sel.bukuBesarUmum && payload.generalLedger) {
    const totalGlH =
      payload.generalLedger.length === 0
        ? 26
        : 14 +
          payload.generalLedger.reduce(
            (sum, blk) => sum + 12.5 + blk.rows.length * 6 + 4,
            0
          ) +
          4;
    const firstBlockH =
      payload.generalLedger.length > 0
        ? 14 + 12.5 + payload.generalLedger[0].rows.length * 6 + 4
        : 26;
    startSection(
      'BUKU BESAR UMUM',
      totalGlH <= pageH - 42 ? totalGlH : firstBlockH
    );
    drawSubHeading(`BUKU BESAR UMUM (${payload.generalLedger.length} Akun Aktif)`, 'BUKU BESAR', [45, 45, 45]);

    if (payload.generalLedger.length === 0) {
      drawKeyValueRow('Belum ada mutasi akun pada periode ini.', '-', { color: [120, 120, 120] });
    } else {
      const cDate = marginX + 1.5;
      const cRef = marginX + 22;
      const cDesc = marginX + 43;
      const cDb = pageW - marginX - 54;
      const cCr = pageW - marginX - 28;
      const cBal = pageW - marginX - 2;

      payload.generalLedger.forEach((accBlock) => {
        const blockH = 12.5 + accBlock.rows.length * 6 + 4;
        ensureSpace(Math.min(blockH, pageH - 42));
        doc.setFillColor(242, 242, 242);
        doc.rect(marginX, y, contentW, 6.8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(17, 17, 17);
        doc.text(`${accBlock.account.code} · ${accBlock.account.name} (${accBlock.account.group})`, cDate, y + 4.6);
        doc.setTextColor(47, 107, 71);
        doc.text(`Saldo: ${formatIDR(accBlock.endingBalance)}`, cBal, y + 4.6, { align: 'right' });
        y += 6.8;

        doc.setFontSize(6.8);
        doc.setTextColor(95, 95, 95);
        doc.text('TGL', cDate, y + 4);
        doc.text('REF', cRef, y + 4);
        doc.text('KETERANGAN', cDesc, y + 4);
        doc.text('DEBIT', cDb, y + 4, { align: 'right' });
        doc.text('KREDIT', cCr, y + 4, { align: 'right' });
        doc.text('SALDO', cBal, y + 4, { align: 'right' });
        doc.setDrawColor(210, 210, 210);
        doc.line(marginX, y + 5.5, pageW - marginX, y + 5.5);
        y += 5.5;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        accBlock.rows.forEach((r) => {
          ensureSpace(7);
          doc.setTextColor(60, 60, 60);
          doc.text(r.date || '-', cDate, y + 4.2);
          doc.text(r.txId.slice(0, 10), cRef, y + 4.2);
          doc.setTextColor(17, 17, 17);
          doc.text(doc.splitTextToSize(r.description, 56)[0], cDesc, y + 4.2);
          doc.setTextColor(47, 107, 71);
          doc.text(r.debit > 0 ? formatIDR(r.debit) : '-', cDb, y + 4.2, { align: 'right' });
          doc.setTextColor(34, 34, 34);
          doc.text(r.credit > 0 ? formatIDR(r.credit) : '-', cCr, y + 4.2, { align: 'right' });
          doc.setFont('helvetica', 'bold');
          doc.text(formatIDR(r.balance), cBal, y + 4.2, { align: 'right' });
          doc.setFont('helvetica', 'normal');
          doc.setDrawColor(238, 238, 238);
          doc.line(marginX, y + 6, pageW - marginX, y + 6);
          y += 6;
        });
        y += 4;
      });
    }
    y += 4;
  }

  // 2B. NERACA SALDO
  if (sel.neracaSaldo && payload.trialBalance) {
    const tb = payload.trialBalance;
    const estTbH = 12 + 7 + Math.max(1, tb.rows.length) * 6.6 + 15;
    startSection('NERACA SALDO', estTbH);
    drawSubHeading(`NERACA SALDO (${tb.isBalanced ? 'SEIMBANG' : 'SELISIH'})`, 'BUKU BESAR', [45, 45, 45]);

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
      drawKeyValueRow('Belum ada saldo akun pada periode ini.', '-', { color: [120, 120, 120] });
    } else {
      doc.setFontSize(7.6);
      tb.rows.forEach((row) => {
        ensureSpace(8);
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
        doc.line(marginX, y + 6.6, pageW - marginX, y + 6.6);
        y += 6.6;
      });
    }

    ensureSpace(10);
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
    y += 13;
  }

  // 2C. BUKU BESAR KLIEN (PIUTANG & UTANG DP KLIEN)
  if (sel.bukuBesarKlien && payload.clientLedger) {
    const cl = payload.clientLedger;
    const estClH = 12 + 7 + Math.max(1, cl.rows.length) * 6.6 + 15;
    startSection('BUKU BESAR KLIEN', estClH);
    drawSubHeading(`BUKU BESAR KLIEN — PIUTANG (${cl.rows.length} Klien)`, 'BUKU BESAR', [92, 70, 44]);

    const cCode = marginX + 1.5;
    const cName = marginX + 34;
    const cTotal = pageW - marginX - 64;
    const cPaid = pageW - marginX - 39;
    const cRem = pageW - marginX - 17;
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
      drawKeyValueRow('Belum ada data klien terdaftar.', '-', { color: [120, 120, 120] });
    } else {
      doc.setFontSize(7.2);
      cl.rows.forEach((r) => {
        ensureSpace(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(122, 92, 54);
        doc.text(r.bookingCode.slice(0, 18), cCode, y + 4.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(17, 17, 17);
        doc.text(doc.splitTextToSize(`${r.booking.clientName} (${r.booking.service})`, 52)[0], cName, y + 4.5);
        doc.text(formatIDR(r.totalContract), cTotal, y + 4.5, { align: 'right' });
        doc.setTextColor(47, 107, 71);
        doc.text(formatIDR(r.paidAmount), cPaid, y + 4.5, { align: 'right' });
        doc.setTextColor(r.receivable > 0 ? 122 : 130, r.receivable > 0 ? 92 : 130, r.receivable > 0 ? 54 : 130);
        doc.text(r.receivable > 0 ? formatIDR(r.receivable) : '-', cRem, y + 4.5, { align: 'right' });
        doc.setTextColor(60, 60, 60);
        doc.text(r.statusLabel === 'Menunggu Pelunasan' ? 'DP' : r.statusLabel, cStat, y + 4.5, { align: 'right' });
        doc.setDrawColor(235, 235, 235);
        doc.line(marginX, y + 6.6, pageW - marginX, y + 6.6);
        y += 6.6;
      });
    }

    ensureSpace(10);
    doc.setFillColor(247, 247, 247);
    doc.rect(marginX, y, contentW, 7.5, 'F');
    doc.setDrawColor(17, 17, 17);
    doc.line(marginX, y, pageW - marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(17, 17, 17);
    doc.text('TOTAL BUKU BESAR KLIEN', cCode, y + 5);
    doc.text(formatIDR(cl.totalContract), cTotal, y + 5, { align: 'right' });
    doc.setTextColor(47, 107, 71);
    doc.text(formatIDR(cl.totalPaid), cPaid, y + 5, { align: 'right' });
    doc.setTextColor(122, 92, 54);
    doc.text(formatIDR(cl.totalReceivables), cRem, y + 5, { align: 'right' });
    y += 13;
  }

  // =========================================================================
  // MENU 3: PAJAK & FISKAL (PP 55/2022 UMKM INDONESIA)
  // =========================================================================

  // 3A. LAPORAN PAJAK & FISKAL
  if (sel.laporanPajakFiskal && payload.taxReport) {
    const tr = payload.taxReport;
    const hasPpn = tr.totalPpnKeluaran > 0 || tr.totalPpnMasukan > 0;
    const estTaxH = 12 + (5 + (hasPpn ? 4 : 0)) * 6.8 + 18;
    startSection('LAPORAN PAJAK & FISKAL', estTaxH);
    drawSubHeading('LAPORAN PAJAK & FISKAL (PP 55/2022 UMKM)', 'PAJAK & FISKAL', [38, 84, 57]);

    drawKeyValueRow('Peredaran Bruto / Omzet Kena Pajak (Periode)', formatIDR(tr.grossRevenue), { bold: true });
    drawKeyValueRow('Total Beban Operasional Komersial', `(${formatIDR(tr.commercialExpenses)})`, { indent: 4 });
    drawKeyValueRow('Laba / (Rugi) Komersial Sebelum Pajak', formatIDR(tr.commercialProfit), { bold: true, bg: [247, 247, 247] });
    drawKeyValueRow(
      `Estimasi PPh Final UMKM (${tr.pphFinalRatePct}% × Peredaran Bruto)`,
      formatIDR(tr.pphFinalAmount),
      { bold: true, color: [122, 92, 54] }
    );
    drawKeyValueRow('Laba Bersih Setelah Estimasi PPh Final', formatIDR(tr.netProfitAfterTax), {
      bold: true,
      bg: tr.netProfitAfterTax >= 0 ? [234, 244, 238] : [249, 236, 236],
      color: tr.netProfitAfterTax >= 0 ? [47, 107, 71] : [140, 47, 47],
      topBorder: true,
    });

    if (tr.totalPpnKeluaran > 0 || tr.totalPpnMasukan > 0) {
      y += 2;
      drawKeyValueRow('POSISI PPN (CORETAX)', '', { bold: true, bg: [242, 242, 242] });
      drawKeyValueRow('2-105 · Total PPN Keluaran', formatIDR(tr.totalPpnKeluaran), { indent: 4 });
      drawKeyValueRow('1-107 · Total PPN Masukan', formatIDR(tr.totalPpnMasukan), { indent: 4 });
      drawKeyValueRow(
        tr.ppnNetPayable >= 0 ? 'PPN Kurang Bayar (Disetor)' : 'PPN Lebih Bayar (Kompensasi)',
        formatIDR(Math.abs(tr.ppnNetPayable)),
        {
          bold: true,
          bg: [247, 247, 247],
          color: tr.ppnNetPayable >= 0 ? [122, 92, 54] : [47, 107, 71],
          topBorder: true,
        }
      );
    }

    ensureSpace(10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(110, 110, 110);
    doc.text(
      'Catatan Fiskal: Mengacu pada PP No. 55 Tahun 2022 (PPh Final 0,5% atas peredaran bruto UMKM, tidak termasuk PPN). Wajib Pajak Orang Pribadi berhak atas batas omzet tidak kena pajak Rp500 juta/tahun kumulatif.',
      marginX,
      y + 4,
      { maxWidth: contentW }
    );
    y += 14;
  }

  // 3B. DATA FAKTUR PAJAK (ARSIP CORETAX — KHUSUS ENTRI PPN MASUKAN & KELUARAN)
  if (sel.dataFakturPajak && payload.taxReport) {
    const tr = payload.taxReport;
    const estInvH =
      tr.taxInvoices.length === 0
        ? 38
        : 12 + 7 + tr.taxInvoices.length * 6.6 + 24;
    startSection('DATA FAKTUR PAJAK', estInvH);
    drawSubHeading(
      `DATA FAKTUR PAJAK · ARSIP CORETAX (${tr.taxInvoices.length} Faktur PPN)`,
      'PAJAK & FISKAL',
      [38, 84, 57]
    );

    if (tr.taxInvoices.length === 0) {
      ensureSpace(18);
      doc.setFillColor(248, 248, 248);
      doc.setDrawColor(220, 220, 220);
      doc.roundedRect(marginX, y, contentW, 16, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(50, 50, 50);
      doc.text('Tidak ada arsip Faktur Pajak pada periode ini.', marginX + 4, y + 6.2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.1);
      doc.setTextColor(115, 115, 115);
      doc.text(
        'Daftar Faktur Pajak hanya terisi apabila terdapat transaksi PPN Masukan (1-107) atau PPN Keluaran (2-105) pada Jurnal Umum.',
        marginX + 4,
        y + 11.4,
        { maxWidth: contentW - 8 }
      );
      y += 22;
    } else {
      const fNo = marginX + 1.5;
      const fDate = marginX + 34;
      const fType = marginX + 52;
      const fClient = marginX + 71;
      const fDpp = pageW - marginX - 42;
      const fPpn = pageW - marginX - 21;
      const fTot = pageW - marginX - 1.5;

      doc.setFillColor(242, 242, 242);
      doc.rect(marginX, y, contentW, 7, 'F');
      doc.setDrawColor(200, 200, 200);
      doc.line(marginX, y + 7, pageW - marginX, y + 7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(60, 60, 60);
      doc.text('NO. FAKTUR', fNo, y + 4.7);
      doc.text('TGL', fDate, y + 4.7);
      doc.text('JENIS', fType, y + 4.7);
      doc.text('LAWAN TRANSAKSI / KET.', fClient, y + 4.7);
      doc.text('DPP', fDpp, y + 4.7, { align: 'right' });
      doc.text('PPN', fPpn, y + 4.7, { align: 'right' });
      doc.text('TOTAL', fTot, y + 4.7, { align: 'right' });
      y += 7;

      doc.setFontSize(6.9);
      tr.taxInvoices.forEach((row) => {
        ensureSpace(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(55, 55, 55);
        doc.text(row.fakturNo.slice(0, 19), fNo, y + 4.5);
        doc.setFont('helvetica', 'normal');
        doc.text(row.date || '-', fDate, y + 4.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(
          row.jenis === 'PPN Keluaran' ? 47 : 122,
          row.jenis === 'PPN Keluaran' ? 107 : 92,
          row.jenis === 'PPN Keluaran' ? 71 : 54
        );
        doc.text(row.jenis === 'PPN Keluaran' ? 'Keluaran' : 'Masukan', fType, y + 4.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(17, 17, 17);
        const labelText = `${row.counterparty} · ${row.description}`;
        doc.text(doc.splitTextToSize(labelText, 50)[0], fClient, y + 4.5);
        doc.text(formatIDR(row.dpp), fDpp, y + 4.5, { align: 'right' });
        doc.setTextColor(122, 92, 54);
        doc.text(formatIDR(row.ppnAmount), fPpn, y + 4.5, { align: 'right' });
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(17, 17, 17);
        doc.text(formatIDR(row.total), fTot, y + 4.5, { align: 'right' });
        doc.setDrawColor(235, 235, 235);
        doc.line(marginX, y + 6.6, pageW - marginX, y + 6.6);
        y += 6.6;
      });

      ensureSpace(22);
      doc.setFillColor(247, 247, 247);
      doc.rect(marginX, y, contentW, 7.5, 'F');
      doc.setDrawColor(17, 17, 17);
      doc.line(marginX, y, pageW - marginX, y);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(17, 17, 17);
      doc.text('TOTAL ARSIP FAKTUR PAJAK', fNo, y + 5);
      doc.text(formatIDR(tr.totalDpp), fDpp, y + 5, { align: 'right' });
      doc.setTextColor(122, 92, 54);
      doc.text(formatIDR(tr.totalPpnKeluaran + tr.totalPpnMasukan), fPpn, y + 5, { align: 'right' });
      doc.setTextColor(17, 17, 17);
      doc.text(
        formatIDR(tr.totalDpp + tr.totalPpnKeluaran + tr.totalPpnMasukan),
        fTot,
        y + 5,
        { align: 'right' }
      );
      y += 9;

      drawKeyValueRow('Rekap PPN Keluaran (2-105)', formatIDR(tr.totalPpnKeluaran), { indent: 2 });
      drawKeyValueRow('Rekap PPN Masukan (1-107)', formatIDR(tr.totalPpnMasukan), { indent: 2 });
      drawKeyValueRow(
        tr.ppnNetPayable >= 0 ? 'PPN Kurang Bayar (Coretax)' : 'PPN Lebih Bayar (Coretax)',
        formatIDR(Math.abs(tr.ppnNetPayable)),
        {
          bold: true,
          bg: [234, 244, 238],
          color: tr.ppnNetPayable >= 0 ? [122, 92, 54] : [47, 107, 71],
          topBorder: true,
        }
      );
      y += 7;
    }
  }

  // Signature Block
  if (fmt.showSignature) {
    ensureSpace(28);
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
    ensureSpace(10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(125, 125, 125);
    doc.text(doc.splitTextToSize(fmt.footerNote.trim(), contentW), marginX, y + 3);
  }

  // Footer & nomor halaman di setiap lembar
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageH - 12, pageW - marginX, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(135, 135, 135);
    doc.text(
      `${payload.studio.brandName || 'Makeupartist.byagnayu'} · ${payload.periodLabel}`,
      marginX,
      pageH - 7.5
    );
    doc.text(`Halaman ${i} dari ${totalPages}`, pageW - marginX, pageH - 7.5, {
      align: 'right',
    });
  }

  const safeKey = payload.periodKey.replace(/[^a-zA-Z0-9_-]/g, '-');
  const filename = `Laporan-Akuntansi-${modeTitle.replace(/\s+/g, '-')}-${safeKey}.pdf`;
  const blob = doc.output('blob');
  return { blob, filename };
}

export async function downloadFinanceReportPdf(
  payload: FinanceReportPayload
): Promise<{ blob: Blob; filename: string }> {
  const { blob, filename } = generateFinanceReportPdf(payload);
  const file = new File([blob], filename, { type: 'application/pdf' });

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  if (isMobile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: filename.replace(/\.pdf$/i, ''),
        files: [file],
      });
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
