import React, { useMemo, useState } from 'react';
import { MoreVertical, Paperclip, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import {
  formatIDR,
  type AdminSectionLabel,
  type BookingItem,
  type ExpenseItem,
} from '../data/studioData';
import type {
  FinancePeriodMode,
  FinanceReportSelection,
} from '../utils/financeReportPdf';
import {
  PPN_KELUARAN_CODE,
  PPN_MASUKAN_CODE,
  buildClientLedger,
  buildFinancialStatements,
  buildGeneralJournal,
  buildGeneralLedger,
  buildTaxFiscalReport,
  buildTrialBalance,
} from '../utils/accounting';
import {
  FinanceChartPanel,
  type ChartSeriesPoint,
  type FinanceChartType,
} from './FinanceChartPanel';
import type { AdminLang } from '../utils/adminI18n';

export interface LedgerEntryView {
  id: string;
  sourceId: string;
  date: string;
  type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
  receiptImage?: string;
  expenseRef?: ExpenseItem;
}

interface PeriodOption {
  key: string;
  label: string;
}

interface PeriodSummaryRow {
  key: string;
  label: string;
  income: number;
  expense: number;
  count: number;
}

interface ReceivableRow {
  booking: BookingItem;
  remaining: number;
}

type AccountingViewMode =
  | 'jurnal-umum'
  | 'neraca-keuangan'
  | 'laba-rugi'
  | 'arus-kas'
  | 'buku-besar-umum'
  | 'buku-besar-klien'
  | 'neraca-saldo'
  | 'pajak-fiskal'
  | 'faktur-pajak';

interface FinanceTabProps {
  labels: AdminSectionLabel;
  adminLang?: AdminLang;
  bookings: BookingItem[];
  financePeriod: FinancePeriodMode;
  onChangeFinancePeriod: (mode: FinancePeriodMode) => void;
  availablePeriodOptions: PeriodOption[];
  availableYears?: string[];
  activePeriodKey: string;
  activePeriodLabel: string;
  onSelectPeriodKey: (key: string) => void;
  customStartDate: string;
  customEndDate: string;
  onChangeCustomStartDate: (val: string) => void;
  onChangeCustomEndDate: (val: string) => void;
  periodIncome: number;
  periodIncomeCount: number;
  periodExpense: number;
  periodExpenseCount: number;
  periodNet: number;
  periodMargin: number;
  totalRevenue: number;
  periodExpenseByCategory: Array<{ category: string; amount: number; pct: number }>;
  ledgerFilter: 'all' | 'income' | 'expense';
  onChangeLedgerFilter: (filter: 'all' | 'income' | 'expense') => void;
  filteredLedger: LedgerEntryView[];
  filteredLedgerIncome: number;
  filteredLedgerExpense: number;
  periodEntriesCount: number;
  periodSummaries: PeriodSummaryRow[];
  receivables: ReceivableRow[];
  totalReceivables: number;
  totalKitValue?: number;
  formatBookingCode: (b: BookingItem) => string;
  openMenuId: string | null;
  onToggleMenu: (id: string | null) => void;
  onEditExpense: (exp: ExpenseItem) => void;
  onDeleteExpense: (id: string) => void;
  onPreviewReceipt: (img: string) => void;
  onOpenJournalModal?: () => void;
  exportingPdf?: boolean;
  onExportCustomPdf?: (selection: FinanceReportSelection) => void;
}

export const FinanceTab: React.FC<FinanceTabProps> = ({
  labels,
  adminLang = 'id',
  bookings,
  financePeriod,
  onChangeFinancePeriod,
  availablePeriodOptions: _availablePeriodOptions,
  availableYears,
  activePeriodKey,
  activePeriodLabel,
  onSelectPeriodKey,
  customStartDate,
  customEndDate,
  onChangeCustomStartDate,
  onChangeCustomEndDate,
  periodIncome,
  periodIncomeCount,
  periodExpense,
  periodExpenseCount,
  periodNet,
  periodMargin,
  totalRevenue,
  ledgerFilter,
  onChangeLedgerFilter,
  filteredLedger,
  periodEntriesCount,
  periodSummaries,
  receivables,
  totalReceivables,
  totalKitValue = 0,
  formatBookingCode,
  openMenuId,
  onToggleMenu,
  onEditExpense,
  onDeleteExpense,
  onPreviewReceipt,
  onOpenJournalModal,
  exportingPdf,
  onExportCustomPdf,
}) => {
  const isEn = adminLang === 'en';
  const [chartType, setChartType] = useState<FinanceChartType>('donut');
  const [accountingTab, setAccountingTab] =
    useState<AccountingViewMode>('jurnal-umum');
  const [selectedAccountCode, setSelectedAccountCode] = useState<string>('all');

  // Bottom Print Selector State (3 Menu Groups + Custom Print Range + Chart)
  const [printNeraca, setPrintNeraca] = useState(true);
  const [printLabaRugi, setPrintLabaRugi] = useState(true);
  const [printArusKas, setPrintArusKas] = useState(true);
  const [printBukuBesarUmum, setPrintBukuBesarUmum] = useState(true);
  const [printBukuBesarKlien, setPrintBukuBesarKlien] = useState(true);
  const [printNeracaSaldo, setPrintNeracaSaldo] = useState(true);
  const [printPajakFiskal, setPrintPajakFiskal] = useState(true);
  const [printFakturPajak, setPrintFakturPajak] = useState(true);
  const [printChartType, setPrintChartType] = useState<FinanceChartType>('donut');
  const [useCustomPrintDates, setUseCustomPrintDates] = useState(false);
  const [printStartDate, setPrintStartDate] = useState(customStartDate);
  const [printEndDate, setPrintEndDate] = useState(customEndDate);

  const generalJournal = useMemo(
    () => buildGeneralJournal(filteredLedger),
    [filteredLedger]
  );

  const generalLedger = useMemo(
    () => buildGeneralLedger(generalJournal),
    [generalJournal]
  );

  const trialBalance = useMemo(
    () => buildTrialBalance(generalLedger, totalReceivables),
    [generalLedger, totalReceivables]
  );

  const clientLedger = useMemo(
    () => buildClientLedger(bookings, formatBookingCode),
    [bookings, formatBookingCode]
  );

  const statements = useMemo(
    () =>
      buildFinancialStatements(
        generalJournal,
        generalLedger,
        clientLedger.totalReceivables,
        totalKitValue
      ),
    [generalJournal, generalLedger, clientLedger.totalReceivables, totalKitValue]
  );

  const taxReport = useMemo(
    () => buildTaxFiscalReport(filteredLedger, bookings, formatBookingCode),
    [filteredLedger, bookings, formatBookingCode]
  );

  const visibleLedgerAccounts = useMemo(() => {
    if (selectedAccountCode === 'all') return generalLedger;
    return generalLedger.filter((g) => g.account.code === selectedAccountCode);
  }, [generalLedger, selectedAccountCode]);

  const seriesPoints: ChartSeriesPoint[] = useMemo(() => {
    return [...periodSummaries]
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((p) => ({
        label: p.key === 'all' ? 'Semua' : p.key,
        income: p.income,
        expense: p.expense,
      }));
  }, [periodSummaries]);

  const journalTotalDebit = useMemo(
    () =>
      generalJournal.reduce(
        (sum, tx) => sum + tx.lines.reduce((s, l) => s + l.debit, 0),
        0
      ),
    [generalJournal]
  );
  const journalTotalCredit = useMemo(
    () =>
      generalJournal.reduce(
        (sum, tx) => sum + tx.lines.reduce((s, l) => s + l.credit, 0),
        0
      ),
    [generalJournal]
  );

  const ppnFakturCount = taxReport.taxInvoices.length;

  const canPrint =
    printNeraca ||
    printLabaRugi ||
    printArusKas ||
    printBukuBesarUmum ||
    printBukuBesarKlien ||
    printNeracaSaldo ||
    printPajakFiskal ||
    printFakturPajak;

  const handlePrintClick = () => {
    if (!canPrint) {
      alert('Pilih minimal satu jenis laporan untuk dicetak.');
      return;
    }
    onExportCustomPdf?.({
      neracaKeuangan: printNeraca,
      labaRugi: printLabaRugi,
      arusKas: printArusKas,
      bukuBesarUmum: printBukuBesarUmum,
      bukuBesarKlien: printBukuBesarKlien,
      neracaSaldo: printNeracaSaldo,
      laporanPajakFiskal: printPajakFiskal,
      dataFakturPajak: printFakturPajak,
      chartType: printChartType,
      ...(useCustomPrintDates && printStartDate && printEndDate
        ? { customStartDate: printStartDate, customEndDate: printEndDate }
        : {}),
    });
  };

  // Parse activePeriodKey into separate Year + Sub-period parts
  const yearList = useMemo(() => {
    if (availableYears && availableYears.length > 0) return availableYears;
    return Array.from({ length: 81 }, (_, i) => String(2026 + i));
  }, [availableYears]);

  const parsedYear = useMemo(() => {
    const m = activePeriodKey.match(/^(\d{4})/);
    return m ? m[1] : yearList[0] || '2026';
  }, [activePeriodKey, yearList]);

  const parsedMonth = useMemo(() => {
    const m = activePeriodKey.match(/^\d{4}-(\d{2})$/);
    return m ? m[1] : '01';
  }, [activePeriodKey]);

  const parsedWeek = useMemo(() => {
    const m = activePeriodKey.match(/^\d{4}-W(\d{2})$/);
    return m ? m[1] : '01';
  }, [activePeriodKey]);

  const parsedQuarter = useMemo(() => {
    const m = activePeriodKey.match(/^\d{4}-Q([1-4])$/);
    return m ? m[1] : '1';
  }, [activePeriodKey]);

  const parsedSemester = useMemo(() => {
    const m = activePeriodKey.match(/^\d{4}-S([1-2])$/);
    return m ? m[1] : '1';
  }, [activePeriodKey]);

  const monthOptions = useMemo(
    () =>
      (isEn
        ? [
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
          ]
        : [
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
          ]
      ).map((label, idx) => ({
        value: String(idx + 1).padStart(2, '0'),
        label,
      })),
    [isEn]
  );

  const weekOptions = useMemo(() => {
    const y = parseInt(parsedYear, 10) || 2026;
    const shortMonths = isEn
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const maxEnd = new Date(y, 11, 31);
    const list: Array<{ value: string; label: string }> = [];
    for (let w = 1; w <= 53; w++) {
      const start = new Date(y, 0, 1 + (w - 1) * 7);
      if (start > maxEnd) break;
      const end = new Date(y, 0, 1 + (w - 1) * 7 + 6);
      const actualEnd = end > maxEnd ? maxEnd : end;
      const fmt = (d: Date) => `${d.getDate()} ${shortMonths[d.getMonth()]}`;
      const val = String(w).padStart(2, '0');
      list.push({
        value: val,
        label: `${isEn ? 'Week' : 'Minggu'} ${val} (${fmt(start)}–${fmt(actualEnd)})`,
      });
    }
    return list;
  }, [parsedYear, isEn]);

  const quarterOptions = useMemo(
    () =>
      isEn
        ? [
            { value: '1', label: 'Q1 (Jan–Mar)' },
            { value: '2', label: 'Q2 (Apr–Jun)' },
            { value: '3', label: 'Q3 (Jul–Sep)' },
            { value: '4', label: 'Q4 (Oct–Dec)' },
          ]
        : [
            { value: '1', label: 'Q1 (Jan–Mar)' },
            { value: '2', label: 'Q2 (Apr–Jun)' },
            { value: '3', label: 'Q3 (Jul–Sep)' },
            { value: '4', label: 'Q4 (Okt–Des)' },
          ],
    [isEn]
  );

  const semesterOptions = useMemo(
    () =>
      isEn
        ? [
            { value: '1', label: 'Semester 1 (Jan–Jun)' },
            { value: '2', label: 'Semester 2 (Jul–Dec)' },
          ]
        : [
            { value: '1', label: 'Semester 1 (Jan–Jun)' },
            { value: '2', label: 'Semester 2 (Jul–Des)' },
          ],
    [isEn]
  );

  const handleYearChange = (nextYear: string) => {
    if (financePeriod === 'year') onSelectPeriodKey(nextYear);
    else if (financePeriod === 'month') onSelectPeriodKey(`${nextYear}-${parsedMonth}`);
    else if (financePeriod === 'week') onSelectPeriodKey(`${nextYear}-W${parsedWeek}`);
    else if (financePeriod === 'quarter') onSelectPeriodKey(`${nextYear}-Q${parsedQuarter}`);
    else if (financePeriod === 'semester') onSelectPeriodKey(`${nextYear}-S${parsedSemester}`);
  };

  return (
    <>
      {/* 1. Filter Periode & Custom Tanggal (Menu Pilihan Lengkap & Terpisah) */}
      <div className="finance-period-bar">
        <div className="accounting-select-wrap finance-period-controls-wrap">
          <div className="finance-period-field">
            <label htmlFor="finance-period-mode" className="accounting-select-label">
              {isEn ? 'Period:' : 'Periode:'}
            </label>
            <select
              id="finance-period-mode"
              className="form-select finance-period-mode-select"
              aria-label={isEn ? 'Select financial report period' : 'Pilih mode periode laporan keuangan'}
              value={financePeriod}
              onChange={(e) =>
                onChangeFinancePeriod(e.target.value as FinancePeriodMode)
              }
            >
              <option value="day">{isEn ? 'Daily' : 'Harian'}</option>
              <option value="week">{isEn ? 'Weekly' : 'Mingguan'}</option>
              <option value="month">{isEn ? 'Monthly' : 'Bulanan'}</option>
              <option value="quarter">{isEn ? 'Quarterly' : 'Kuartalan'}</option>
              <option value="semester">Semester</option>
              <option value="year">{isEn ? 'Yearly' : 'Tahunan'}</option>
              <option value="custom">{isEn ? 'Custom Dates' : 'Custom Tanggal'}</option>
              <option value="all">{isEn ? 'All Periods' : 'Semua Periode'}</option>
            </select>
          </div>

          {financePeriod === 'day' && (
            <div className="finance-period-field">
              <label htmlFor="finance-period-day" className="accounting-select-label">
                {isEn ? 'Date:' : 'Tanggal:'}
              </label>
              <input
                id="finance-period-day"
                type="date"
                className="form-input custom-date-input"
                value={/^\d{4}-\d{2}-\d{2}$/.test(activePeriodKey) ? activePeriodKey : ''}
                onChange={(e) => {
                  if (e.target.value) onSelectPeriodKey(e.target.value);
                }}
              />
            </div>
          )}

          {financePeriod === 'month' && (
            <>
              <div className="finance-period-field">
                <label htmlFor="finance-period-month" className="accounting-select-label">
                  {isEn ? 'Month:' : 'Bulan:'}
                </label>
                <select
                  id="finance-period-month"
                  className="form-select finance-period-sub-select"
                  value={parsedMonth}
                  onChange={(e) => onSelectPeriodKey(`${parsedYear}-${e.target.value}`)}
                >
                  {monthOptions.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="finance-period-field">
                <label htmlFor="finance-period-year" className="accounting-select-label">
                  {isEn ? 'Year:' : 'Tahun:'}
                </label>
                <select
                  id="finance-period-year"
                  className="form-select finance-period-year-select"
                  value={parsedYear}
                  onChange={(e) => handleYearChange(e.target.value)}
                >
                  {yearList.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {financePeriod === 'week' && (
            <>
              <div className="finance-period-field">
                <label htmlFor="finance-period-week" className="accounting-select-label">
                  {isEn ? 'Week:' : 'Minggu:'}
                </label>
                <select
                  id="finance-period-week"
                  className="form-select finance-period-sub-select"
                  value={parsedWeek}
                  onChange={(e) => onSelectPeriodKey(`${parsedYear}-W${e.target.value}`)}
                >
                  {weekOptions.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="finance-period-field">
                <label htmlFor="finance-period-year" className="accounting-select-label">
                  {isEn ? 'Year:' : 'Tahun:'}
                </label>
                <select
                  id="finance-period-year"
                  className="form-select finance-period-year-select"
                  value={parsedYear}
                  onChange={(e) => handleYearChange(e.target.value)}
                >
                  {yearList.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {financePeriod === 'quarter' && (
            <>
              <div className="finance-period-field">
                <label htmlFor="finance-period-quarter" className="accounting-select-label">
                  {isEn ? 'Quarter:' : 'Kuartal:'}
                </label>
                <select
                  id="finance-period-quarter"
                  className="form-select finance-period-sub-select"
                  value={parsedQuarter}
                  onChange={(e) => onSelectPeriodKey(`${parsedYear}-Q${e.target.value}`)}
                >
                  {quarterOptions.map((q) => (
                    <option key={q.value} value={q.value}>
                      {q.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="finance-period-field">
                <label htmlFor="finance-period-year" className="accounting-select-label">
                  {isEn ? 'Year:' : 'Tahun:'}
                </label>
                <select
                  id="finance-period-year"
                  className="form-select finance-period-year-select"
                  value={parsedYear}
                  onChange={(e) => handleYearChange(e.target.value)}
                >
                  {yearList.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {financePeriod === 'semester' && (
            <>
              <div className="finance-period-field">
                <label htmlFor="finance-period-semester" className="accounting-select-label">
                  Semester:
                </label>
                <select
                  id="finance-period-semester"
                  className="form-select finance-period-sub-select"
                  value={parsedSemester}
                  onChange={(e) => onSelectPeriodKey(`${parsedYear}-S${e.target.value}`)}
                >
                  {semesterOptions.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="finance-period-field">
                <label htmlFor="finance-period-year" className="accounting-select-label">
                  {isEn ? 'Year:' : 'Tahun:'}
                </label>
                <select
                  id="finance-period-year"
                  className="form-select finance-period-year-select"
                  value={parsedYear}
                  onChange={(e) => handleYearChange(e.target.value)}
                >
                  {yearList.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {financePeriod === 'year' && (
            <div className="finance-period-field">
              <label htmlFor="finance-period-year" className="accounting-select-label">
                {isEn ? 'Year:' : 'Tahun:'}
              </label>
              <select
                id="finance-period-year"
                className="form-select finance-period-year-select"
                value={parsedYear}
                onChange={(e) => handleYearChange(e.target.value)}
              >
                {yearList.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          {financePeriod === 'custom' && (
            <div className="custom-date-range">
              <input
                type="date"
                className="form-input custom-date-input"
                aria-label={isEn ? 'Start date' : 'Dari tanggal'}
                value={customStartDate}
                onChange={(e) => onChangeCustomStartDate(e.target.value)}
              />
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                {isEn ? 'to' : 's/d'}
              </span>
              <input
                type="date"
                className="form-input custom-date-input"
                aria-label={isEn ? 'End date' : 'Sampai tanggal'}
                value={customEndDate}
                onChange={(e) => onChangeCustomEndDate(e.target.value)}
              />
            </div>
          )}
        </div>

        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
          {periodEntriesCount} {isEn ? 'transactions' : 'transaksi'}
        </span>
      </div>

      {/* 2. REKAPITULASI (Kiri) + GRAFIK KECIL & FITURNYA (Kanan) */}
      <div className="finance-hero-grid">
        <div className="finance-rekap-grid">
          <div className="rekap-card">
            <div className="rekap-label">{labels.card1Label}</div>
            <div className="rekap-value" style={{ color: '#2f6b47' }}>
              {formatIDR(periodIncome)}
            </div>
            <div className="rekap-sub">
              {periodIncomeCount} {isEn ? 'in · Contract' : 'masuk · Kontrak'}{' '}
              {formatIDR(totalRevenue)}
            </div>
          </div>

          <div className="rekap-card">
            <div className="rekap-label">{labels.card2Label}</div>
            <div className="rekap-value" style={{ color: '#111111' }}>
              {formatIDR(periodExpense)}
            </div>
            <div className="rekap-sub">
              {periodExpenseCount} {isEn ? 'out & restock' : 'keluar & restock'}
            </div>
          </div>

          <div className="rekap-card">
            <div className="rekap-label">{labels.card3Label}</div>
            <div
              className="rekap-value"
              style={{ color: periodNet >= 0 ? '#2f6b47' : '#8c2f2f' }}
            >
              {formatIDR(periodNet)}
            </div>
            <div className="rekap-sub">
              {periodIncome > 0
                ? isEn
                  ? `Profit margin ${periodMargin}%`
                  : `Margin laba ${periodMargin}%`
                : isEn
                ? 'Revenue − Expenses'
                : 'Pendapatan − Beban'}
            </div>
          </div>

          <div className="rekap-card">
            <div className="rekap-label">{labels.card4Label}</div>
            <div
              className="rekap-value"
              style={{ color: totalReceivables > 0 ? '#7a5c36' : '#2f6b47' }}
            >
              {formatIDR(totalReceivables)}
            </div>
            <div className="rekap-sub">
              {receivables.length} {isEn ? 'unpaid bookings' : 'booking belum lunas'}
            </div>
          </div>
        </div>

        <FinanceChartPanel
          compact
          adminLang={adminLang}
          chartType={chartType}
          onChangeChartType={setChartType}
          income={periodIncome}
          expense={periodExpense}
          periodLabel={activePeriodLabel}
          seriesPoints={seriesPoints}
        />
      </div>

      {/* 4. PANEL AKUNTANSI TERINTEGRASI (Menu Pilihan Lengkap seperti PDF) */}
      <div className="panel">
        <div className="panel-header accounting-panel-header">
          <div className="accounting-select-wrap">
            <label htmlFor="accounting-view-select" className="accounting-select-label">
              {isEn ? 'View Report / Ledger:' : 'Tampilkan Laporan / Buku:'}
            </label>
            <select
              id="accounting-view-select"
              className="form-select accounting-view-select"
              value={accountingTab}
              onChange={(e) => setAccountingTab(e.target.value as AccountingViewMode)}
            >
              <optgroup label={isEn ? 'Journal & Entries' : 'Buku Harian & Entri'}>
                <option value="jurnal-umum">
                  {isEn
                    ? `General Journal (${generalJournal.length} entries)`
                    : `Jurnal Umum (${generalJournal.length} transaksi)`}
                </option>
              </optgroup>
              <optgroup label={isEn ? '01 · Financial Statements' : '01 · Laporan Statement'}>
                <option value="neraca-keuangan">
                  {isEn ? 'Balance Sheet (Financial Position)' : 'Neraca Keuangan (Posisi Keuangan)'}
                </option>
                <option value="laba-rugi">
                  {isEn ? 'Profit & Loss Statement' : 'Laba dan Rugi'}
                </option>
                <option value="arus-kas">
                  {isEn ? 'Cash Flow Statement' : 'Laporan Alur Kas'}
                </option>
              </optgroup>
              <optgroup label={isEn ? '02 · Ledgers' : '02 · Buku Besar'}>
                <option value="buku-besar-umum">
                  {isEn
                    ? `General Ledger (${generalLedger.length} accounts)`
                    : `Buku Besar Umum (${generalLedger.length} akun)`}
                </option>
                <option value="buku-besar-klien">
                  {isEn
                    ? `Client Ledger (${clientLedger.rows.length} clients)`
                    : `Buku Besar Klien (${clientLedger.rows.length} klien)`}
                </option>
                <option value="neraca-saldo">
                  {isEn
                    ? `Trial Balance (${trialBalance.rows.length} accounts)`
                    : `Neraca Saldo (${trialBalance.rows.length} akun)`}
                </option>
              </optgroup>
              <optgroup label={isEn ? '03 · Tax & Fiscal' : '03 · Pajak & Fiskal'}>
                <option value="pajak-fiskal">
                  {isEn ? 'Tax & Fiscal Report (PP 55/2022)' : 'Laporan Pajak & Fiskal (PP 55/2022)'}
                </option>
                <option value="faktur-pajak">
                  {isEn
                    ? `Tax Invoices · Coretax (${taxReport.taxInvoices.length})`
                    : `Data Faktur Pajak · Coretax (${taxReport.taxInvoices.length})`}
                </option>
              </optgroup>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {accountingTab === 'jurnal-umum' && onOpenJournalModal && (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={onOpenJournalModal}
              >
                <Plus size={15} />
                {isEn ? 'New Journal Entry' : 'Entri Jurnal'}
              </button>
            )}
            {accountingTab === 'buku-besar-umum' && (
              <select
                className="form-select"
                style={{ width: 'auto', minWidth: 200, padding: '7px 10px', fontSize: '0.8rem' }}
                value={selectedAccountCode}
                onChange={(e) => setSelectedAccountCode(e.target.value)}
              >
                <option value="all">
                  {isEn ? `All Accounts (${generalLedger.length})` : `Semua Akun (${generalLedger.length})`}
                </option>
                {generalLedger.map((g) => (
                  <option key={g.account.code} value={g.account.code}>
                    {g.account.code} · {g.account.name}
                  </option>
                ))}
              </select>
            )}
            {accountingTab === 'buku-besar-klien' && (
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#7a5c36', whiteSpace: 'nowrap' }}>
                {isEn ? 'Total Receivables:' : 'Total Piutang:'} {formatIDR(clientLedger.totalReceivables)}
              </span>
            )}
            {accountingTab === 'neraca-keuangan' && (
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#111111', whiteSpace: 'nowrap' }}>
                {isEn ? 'Total Assets:' : 'Total Aset:'} {formatIDR(statements.balanceSheet.totalAssets)}
              </span>
            )}
            {accountingTab === 'laba-rugi' && (
              <span
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: statements.incomeStatement.netProfit >= 0 ? '#2f6b47' : '#8c2f2f',
                  whiteSpace: 'nowrap',
                }}
              >
                Laba Bersih: {formatIDR(statements.incomeStatement.netProfit)}
              </span>
            )}
            {accountingTab === 'arus-kas' && (
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#2f6b47', whiteSpace: 'nowrap' }}>
                Kas &amp; Bank: {formatIDR(statements.cashFlow.totalCashAndBank)}
              </span>
            )}
            {accountingTab === 'neraca-saldo' && (
              <span className={`badge ${trialBalance.isBalanced ? 'badge-ok' : 'badge-danger'}`}>
                {trialBalance.isBalanced ? 'Seimbang' : 'Selisih'}
              </span>
            )}
            {accountingTab === 'pajak-fiskal' && (
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#7a5c36', whiteSpace: 'nowrap' }}>
                Est. PPh 0,5%: {formatIDR(taxReport.pphFinalAmount)}
              </span>
            )}
            {accountingTab === 'faktur-pajak' && (
              <span className={`badge ${taxReport.taxInvoices.length > 0 ? 'badge-success' : 'badge-neutral'}`}>
                {taxReport.taxInvoices.length} Faktur PPN
              </span>
            )}
          </div>
        </div>

        {accountingTab === 'jurnal-umum' && (
        <>
        {/* Sub-toolbar filter */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            padding: '10px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            background: '#fafafa',
          }}
        >
          <div className="portfolio-filters">
            {(
              [
                ['all', 'Semua'],
                ['income', 'Masuk'],
                ['expense', 'Keluar'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`filter-btn ${ledgerFilter === val ? 'active' : ''}`}
                onClick={() => onChangeLedgerFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {activePeriodLabel}
          </span>
        </div>

            <div className="desktop-only-table">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 98 }}>Tanggal</th>
                    <th style={{ width: 96 }}>Ref</th>
                    <th>Kode &amp; Nama Akun / Keterangan</th>
                    <th style={{ textAlign: 'right', width: 136 }}>Debit</th>
                    <th style={{ textAlign: 'right', width: 136 }}>Kredit</th>
                    <th style={{ width: 52, textAlign: 'right' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {generalJournal.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          textAlign: 'center',
                          padding: '28px 16px',
                          color: 'var(--text-muted)',
                          fontSize: '0.85rem',
                        }}
                      >
                        Belum ada transaksi jurnal pada periode {activePeriodLabel}.
                      </td>
                    </tr>
                  ) : (
                    generalJournal.map((tx) => {
                      const hasPpn = tx.lines.some(
                        (l) =>
                          l.accountCode === PPN_MASUKAN_CODE ||
                          l.accountCode === PPN_KELUARAN_CODE
                      );
                      return (
                        <React.Fragment key={tx.id}>
                          {tx.lines.map((line, idx) => {
                            const isCreditRow = line.credit > 0;
                            const isLastLine = idx === tx.lines.length - 1;
                            return (
                              <tr
                                key={`${tx.id}-${idx}`}
                                style={{
                                  borderBottom: !isLastLine
                                    ? '1px dashed #ececec'
                                    : '1px solid var(--border-subtle)',
                                }}
                              >
                                <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: idx === 0 ? 'var(--text-primary)' : 'transparent' }}>
                                  {tx.date}
                                </td>
                                <td style={{ whiteSpace: 'nowrap', fontSize: '0.73rem', fontVariantNumeric: 'tabular-nums', color: idx === 0 ? 'var(--text-muted)' : 'transparent' }}>
                                  {tx.id.slice(0, 10)}
                                </td>
                                <td style={{ paddingLeft: isCreditRow ? 34 : 18 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                    <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.74rem', fontWeight: 700, color: '#555555' }}>
                                      {line.accountCode}
                                    </span>
                                    <span style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.84rem' }}>
                                      {line.accountName}
                                    </span>
                                  </div>
                                  {isLastLine && (
                                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2, fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                      <span>({tx.description})</span>
                                      {hasPpn && (
                                        <span className="badge badge-success" style={{ fontStyle: 'normal' }}>
                                          Coretax{tx.expenseRef?.taxInvoiceNumber ? ` · ${tx.expenseRef.taxInvoiceNumber}` : ' PPN'}
                                        </span>
                                      )}
                                      {tx.receiptImage && (
                                        <button
                                          type="button"
                                          className="badge badge-gold"
                                          style={{ cursor: 'pointer', fontStyle: 'normal' }}
                                          onClick={() => onPreviewReceipt(tx.receiptImage!)}
                                        >
                                          <Paperclip size={10} /> Bukti
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </td>
                              <td
                                style={{
                                  textAlign: 'right',
                                  whiteSpace: 'nowrap',
                                  fontWeight: line.debit > 0 ? 600 : 400,
                                  color: line.debit > 0 ? '#2f6b47' : 'var(--text-muted)',
                                }}
                              >
                                {line.debit > 0 ? formatIDR(line.debit) : '—'}
                              </td>
                              <td
                                style={{
                                  textAlign: 'right',
                                  whiteSpace: 'nowrap',
                                  fontWeight: line.credit > 0 ? 600 : 400,
                                  color: line.credit > 0 ? '#111111' : 'var(--text-muted)',
                                }}
                              >
                                {line.credit > 0 ? formatIDR(line.credit) : '—'}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                {idx === 0 && tx.expenseRef && (
                                  <div className="action-menu-wrap">
                                    <button
                                      type="button"
                                      className={`action-trigger ${openMenuId === tx.id ? 'open' : ''}`}
                                      onClick={() => onToggleMenu(openMenuId === tx.id ? null : tx.id)}
                                      aria-label="Menu aksi transaksi"
                                    >
                                      <MoreVertical size={15} />
                                    </button>
                                    {openMenuId === tx.id && (
                                      <div className="action-popover">
                                        <button
                                          type="button"
                                          className="action-popover-item"
                                          onClick={() => {
                                            onToggleMenu(null);
                                            onEditExpense(tx.expenseRef!);
                                          }}
                                        >
                                          <Pencil size={14} /> Edit
                                        </button>
                                        <button
                                          type="button"
                                          className="action-popover-item danger"
                                          onClick={() => {
                                            onToggleMenu(null);
                                            if (window.confirm(`Hapus jurnal "${tx.description}"?`)) {
                                              onDeleteExpense(tx.sourceId);
                                            }
                                          }}
                                        >
                                          <Trash2 size={14} /> Hapus
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    );
                    })
                  )}
                </tbody>
                <tfoot>
                  <tr className="ledger-total-row">
                    <td colSpan={3}>
                      TOTAL JURNAL UMUM ({generalJournal.length} Transaksi ·{' '}
                      <span style={{ color: '#2f6b47' }}>
                        {Math.abs(journalTotalDebit - journalTotalCredit) < 0.01 ? 'Seimbang' : 'Selisih'}
                      </span>
                      )
                    </td>
                    <td style={{ textAlign: 'right', color: '#2f6b47', whiteSpace: 'nowrap' }}>
                      {formatIDR(journalTotalDebit)}
                    </td>
                    <td style={{ textAlign: 'right', color: '#111111', whiteSpace: 'nowrap' }}>
                      {formatIDR(journalTotalCredit)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Mobile Jurnal Umum Cards */}
            <div className="mobile-exp-list">
              {generalJournal.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '18px 14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Belum ada transaksi jurnal pada periode {activePeriodLabel}.
                </div>
              ) : (
                generalJournal.map((tx) => (
                  <div
                    key={tx.id}
                    className="alert-item"
                    style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{tx.date}</span>
                        <span className="badge badge-neutral">{tx.id.slice(0, 10)}</span>
                      </div>
                      {tx.expenseRef && (
                        <div className="action-menu-wrap">
                          <button
                            type="button"
                            className={`action-trigger ${openMenuId === tx.id ? 'open' : ''}`}
                            style={{ width: 28, height: 28 }}
                            onClick={() => onToggleMenu(openMenuId === tx.id ? null : tx.id)}
                          >
                            <MoreVertical size={14} />
                          </button>
                          {openMenuId === tx.id && (
                            <div className="action-popover">
                              <button
                                type="button"
                                className="action-popover-item"
                                onClick={() => {
                                  onToggleMenu(null);
                                  onEditExpense(tx.expenseRef!);
                                }}
                              >
                                <Pencil size={14} /> Edit
                              </button>
                              <button
                                type="button"
                                className="action-popover-item danger"
                                onClick={() => {
                                  onToggleMenu(null);
                                  if (window.confirm(`Hapus jurnal "${tx.description}"?`)) {
                                    onDeleteExpense(tx.sourceId);
                                  }
                                }}
                              >
                                <Trash2 size={14} /> Hapus
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {tx.lines.map((l, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.78rem',
                          paddingLeft: l.credit > 0 ? 14 : 0,
                          gap: 8,
                        }}
                      >
                        <span style={{ minWidth: 0 }}>
                          <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.72rem', color: '#555555' }}>
                            {l.accountCode}
                          </strong>{' '}
                          {l.accountName}
                        </span>
                        <strong style={{ whiteSpace: 'nowrap', color: l.debit > 0 ? '#2f6b47' : '#111111' }}>
                          {l.debit > 0 ? `D ${formatIDR(l.debit)}` : `K ${formatIDR(l.credit)}`}
                        </strong>
                      </div>
                    ))}
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span>{tx.description}</span>
                      {tx.lines.some(
                        (l) =>
                          l.accountCode === PPN_MASUKAN_CODE ||
                          l.accountCode === PPN_KELUARAN_CODE
                      ) && (
                        <span className="badge badge-success" style={{ fontStyle: 'normal' }}>
                          Coretax{tx.expenseRef?.taxInvoiceNumber ? ` · ${tx.expenseRef.taxInvoiceNumber}` : ' PPN'}
                        </span>
                      )}
                      {tx.receiptImage && (
                        <button
                          type="button"
                          className="badge badge-gold"
                          style={{ cursor: 'pointer', fontStyle: 'normal' }}
                          onClick={() => onPreviewReceipt(tx.receiptImage!)}
                        >
                          <Paperclip size={10} /> Bukti
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}

              <div className="mobile-ledger-totals">
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Total Debit</span>
                  <strong style={{ color: '#2f6b47' }}>{formatIDR(journalTotalDebit)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Total Kredit</span>
                  <strong>{formatIDR(journalTotalCredit)}</strong>
                </div>
              </div>
            </div>
          </>
        )}

        {accountingTab === 'buku-besar-umum' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 16 }}>
            {visibleLedgerAccounts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 12px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Belum ada mutasi akun pada periode {activePeriodLabel}.
              </div>
            ) : (
              visibleLedgerAccounts.map((accBlock) => (
                <div
                  key={accBlock.account.code}
                  style={{
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-sm)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: '10px 14px',
                      background: '#f5f5f5',
                      borderBottom: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: '0.8rem', marginRight: 8 }}>
                        {accBlock.account.code}
                      </span>
                      <strong style={{ fontSize: '0.88rem' }}>{accBlock.account.name}</strong>
                      <span className="badge badge-neutral" style={{ marginLeft: 8 }}>
                        {accBlock.account.group}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                      Saldo Akhir:{' '}
                      <span style={{ color: accBlock.endingBalance >= 0 ? '#2f6b47' : '#8c2f2f' }}>
                        {formatIDR(accBlock.endingBalance)}
                      </span>
                    </div>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th style={{ width: 96 }}>Tanggal</th>
                          <th style={{ width: 96 }}>Ref</th>
                          <th>Keterangan</th>
                          <th style={{ textAlign: 'right', width: 120 }}>Debit</th>
                          <th style={{ textAlign: 'right', width: 120 }}>Kredit</th>
                          <th style={{ textAlign: 'right', width: 130 }}>Saldo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {accBlock.rows.map((r, ri) => (
                          <tr key={`${r.txId}-${ri}`}>
                            <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem' }}>{r.date}</td>
                            <td style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {r.txId.slice(0, 10)}
                            </td>
                            <td style={{ fontSize: '0.82rem' }}>{r.description}</td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: r.debit > 0 ? '#2f6b47' : 'var(--text-muted)' }}>
                              {r.debit > 0 ? formatIDR(r.debit) : '—'}
                            </td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: r.credit > 0 ? '#111111' : 'var(--text-muted)' }}>
                              {r.credit > 0 ? formatIDR(r.credit) : '—'}
                            </td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 600 }}>
                              {formatIDR(r.balance)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {accountingTab === 'buku-besar-klien' && (
          <>
        <div className="desktop-only-table">
          <table className="data-table">
            <thead>
              <tr>
                <th>No. Booking &amp; Klien</th>
                <th>Paket &amp; Acara</th>
                <th style={{ textAlign: 'right' }}>Total Kontrak</th>
                <th style={{ textAlign: 'right' }}>Terbayar</th>
                <th style={{ textAlign: 'right' }}>Sisa Piutang</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {clientLedger.rows.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '24px 16px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    Belum ada data klien terdaftar.
                  </td>
                </tr>
              ) : (
                clientLedger.rows.map((r) => (
                  <tr key={r.booking.id}>
                    <td>
                      <div style={{ fontSize: '0.69rem', fontWeight: 700, color: '#7a5c36' }}>
                        {r.bookingCode}
                      </div>
                      <div style={{ fontWeight: 600 }}>{r.booking.clientName}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{r.booking.service}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        Acara: {r.booking.eventDate}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>{formatIDR(r.totalContract)}</td>
                    <td style={{ textAlign: 'right', color: '#2f6b47', fontWeight: 600 }}>
                      {formatIDR(r.paidAmount)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: r.receivable > 0 ? '#7a5c36' : 'var(--text-muted)' }}>
                      {r.receivable > 0 ? formatIDR(r.receivable) : '—'}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          r.statusLabel === 'Lunas'
                            ? 'badge-ok'
                            : r.statusLabel === 'Menunggu Pelunasan'
                            ? 'badge-gold'
                            : 'badge-warn'
                        }`}
                      >
                        {r.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="ledger-total-row">
                <td colSpan={2}>TOTAL BUKU BESAR KLIEN</td>
                <td style={{ textAlign: 'right' }}>{formatIDR(clientLedger.totalContract)}</td>
                <td style={{ textAlign: 'right', color: '#2f6b47' }}>{formatIDR(clientLedger.totalPaid)}</td>
                <td style={{ textAlign: 'right', color: '#7a5c36' }}>{formatIDR(clientLedger.totalReceivables)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="mobile-inv-list">
          {clientLedger.rows.map((r) => (
            <div key={r.booking.id} className="inv-card">
              <div className="inv-card-top">
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#7a5c36' }}>
                    {r.bookingCode}
                  </div>
                  <strong style={{ fontSize: '0.92rem' }}>{r.booking.clientName}</strong>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    {r.booking.service} · {r.booking.eventDate}
                  </div>
                </div>
                <span
                  className={`badge ${
                    r.statusLabel === 'Lunas'
                      ? 'badge-ok'
                      : r.statusLabel === 'Menunggu Pelunasan'
                      ? 'badge-gold'
                      : 'badge-warn'
                  }`}
                >
                  {r.statusLabel}
                </span>
              </div>
              <div className="inv-card-bottom">
                <div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                    Terbayar / Kontrak
                  </span>
                  <strong style={{ fontSize: '0.84rem' }}>
                    {formatIDR(r.paidAmount)} / {formatIDR(r.totalContract)}
                  </strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                    Sisa Piutang
                  </span>
                  <strong style={{ fontSize: '0.92rem', color: r.receivable > 0 ? '#7a5c36' : 'var(--text-muted)' }}>
                    {r.receivable > 0 ? formatIDR(r.receivable) : 'Lunas'}
                  </strong>
                </div>
              </div>
            </div>
          ))}
        </div>
          </>
        )}

        {/* 01A. NERACA KEUANGAN (POSISI KEUANGAN SAK EMKM) */}
        {accountingTab === 'neraca-keuangan' && (
          <div className="stmt-wrap">
            <div className="stmt-banner">
              <strong>NERACA KEUANGAN (LAPORAN POSISI KEUANGAN · SAK EMKM)</strong>
              <span>Periode: {activePeriodLabel}</span>
            </div>

            <div className="stmt-grid-2">
              {/* Kolom ASET */}
              <div className="stmt-box">
                <div className="stmt-sec-head">ASET LANCAR</div>
                {statements.balanceSheet.currentAssets.length === 0 ? (
                  <div className="stmt-row stmt-muted">
                    <span>Belum ada saldo aset lancar</span>
                    <span>{formatIDR(0)}</span>
                  </div>
                ) : (
                  statements.balanceSheet.currentAssets.map((a) => (
                    <div key={a.code} className="stmt-row">
                      <span>
                        <code className="stmt-code">{a.code}</code> {a.name}
                      </span>
                      <strong>{formatIDR(a.amount)}</strong>
                    </div>
                  ))
                )}

                {statements.balanceSheet.fixedAssets.length > 0 && (
                  <>
                    <div className="stmt-sec-head" style={{ marginTop: 8 }}>
                      ASET TETAP
                    </div>
                    {statements.balanceSheet.fixedAssets.map((a) => (
                      <div key={a.code} className="stmt-row">
                        <span>
                          <code className="stmt-code">{a.code}</code> {a.name}
                        </span>
                        <strong>{formatIDR(a.amount)}</strong>
                      </div>
                    ))}
                  </>
                )}

                <div className="stmt-row stmt-grand">
                  <span>TOTAL ASET</span>
                  <strong>{formatIDR(statements.balanceSheet.totalAssets)}</strong>
                </div>
              </div>

              {/* Kolom LIABILITAS & EKUITAS */}
              <div className="stmt-box">
                <div className="stmt-sec-head">LIABILITAS (KEWAJIBAN)</div>
                {statements.balanceSheet.liabilities.length === 0 ? (
                  <div className="stmt-row stmt-muted">
                    <span>Tidak ada saldo liabilitas</span>
                    <span>{formatIDR(0)}</span>
                  </div>
                ) : (
                  statements.balanceSheet.liabilities.map((l) => (
                    <div key={l.code} className="stmt-row">
                      <span>
                        <code className="stmt-code">{l.code}</code> {l.name}
                      </span>
                      <strong>{formatIDR(l.amount)}</strong>
                    </div>
                  ))
                )}
                <div className="stmt-row stmt-subtotal">
                  <span>Total Liabilitas</span>
                  <strong>{formatIDR(statements.balanceSheet.totalLiabilities)}</strong>
                </div>

                <div className="stmt-sec-head" style={{ marginTop: 8 }}>
                  EKUITAS
                </div>
                {statements.balanceSheet.equity.map((eq) => (
                  <div key={eq.code} className="stmt-row">
                    <span>
                      <code className="stmt-code">{eq.code}</code> {eq.name}
                    </span>
                    <strong style={{ color: eq.amount >= 0 ? '#111111' : '#8c2f2f' }}>
                      {formatIDR(eq.amount)}
                    </strong>
                  </div>
                ))}
                <div className="stmt-row stmt-subtotal">
                  <span>Total Ekuitas</span>
                  <strong>{formatIDR(statements.balanceSheet.totalEquity)}</strong>
                </div>

                <div className="stmt-row stmt-grand">
                  <span>TOTAL LIABILITAS &amp; EKUITAS</span>
                  <strong>{formatIDR(statements.balanceSheet.totalLiabilitiesAndEquity)}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 01B. LAPORAN LABA DAN RUGI */}
        {accountingTab === 'laba-rugi' && (
          <div className="stmt-wrap">
            <div className="stmt-banner">
              <strong>LAPORAN LABA DAN RUGI (SAK EMKM)</strong>
              <span>Periode: {activePeriodLabel}</span>
            </div>

            <div className="stmt-box">
              <div className="stmt-sec-head">PENDAPATAN USAHA</div>
              {statements.incomeStatement.revenues.length === 0 ? (
                <div className="stmt-row stmt-muted">
                  <span>Belum ada pendapatan tercatat pada periode ini</span>
                  <span>{formatIDR(0)}</span>
                </div>
              ) : (
                statements.incomeStatement.revenues.map((r) => (
                  <div key={r.code} className="stmt-row">
                    <span>
                      <code className="stmt-code">{r.code}</code> {r.name}
                    </span>
                    <strong style={{ color: '#2f6b47' }}>{formatIDR(r.amount)}</strong>
                  </div>
                ))
              )}
              <div className="stmt-row stmt-subtotal">
                <span>Total Pendapatan</span>
                <strong style={{ color: '#2f6b47' }}>
                  {formatIDR(statements.incomeStatement.totalRevenue)}
                </strong>
              </div>

              <div className="stmt-sec-head" style={{ marginTop: 10 }}>
                BEBAN OPERASIONAL
              </div>
              {statements.incomeStatement.expenses.length === 0 ? (
                <div className="stmt-row stmt-muted">
                  <span>Belum ada beban tercatat pada periode ini</span>
                  <span>{formatIDR(0)}</span>
                </div>
              ) : (
                statements.incomeStatement.expenses.map((e) => (
                  <div key={e.code} className="stmt-row">
                    <span>
                      <code className="stmt-code">{e.code}</code> {e.name}
                    </span>
                    <strong>{formatIDR(e.amount)}</strong>
                  </div>
                ))
              )}
              <div className="stmt-row stmt-subtotal">
                <span>Total Beban Operasional</span>
                <strong>{formatIDR(statements.incomeStatement.totalExpenses)}</strong>
              </div>

              <div
                className={`stmt-row stmt-grand ${
                  statements.incomeStatement.netProfit >= 0 ? 'is-positive' : 'is-negative'
                }`}
              >
                <span>
                  LABA / (RUGI) BERSIH (Margin {statements.incomeStatement.profitMargin}%)
                </span>
                <strong>{formatIDR(statements.incomeStatement.netProfit)}</strong>
              </div>
            </div>
          </div>
        )}

        {/* 01C. LAPORAN ALUR KAS */}
        {accountingTab === 'arus-kas' && (
          <div className="stmt-wrap">
            <div className="stmt-banner">
              <strong>LAPORAN ALUR KAS (KAS TUNAI &amp; BANK MANDIRI TERPISAH)</strong>
              <span>Periode: {activePeriodLabel}</span>
            </div>

            <div className="stmt-box">
              <div className="stmt-sec-head">ARUS KAS DARI AKTIVITAS OPERASI</div>
              <div className="stmt-row">
                <span>Penerimaan Kas dari Klien &amp; Operasional</span>
                <strong style={{ color: '#2f6b47' }}>
                  {formatIDR(statements.cashFlow.operatingInflows)}
                </strong>
              </div>
              <div className="stmt-row">
                <span>Pengeluaran Kas untuk Beban &amp; Restock</span>
                <strong>({formatIDR(statements.cashFlow.operatingOutflows)})</strong>
              </div>
              <div className="stmt-row stmt-subtotal">
                <span>Arus Kas Bersih Aktivitas Operasi</span>
                <strong
                  style={{
                    color: statements.cashFlow.netOperating >= 0 ? '#2f6b47' : '#8c2f2f',
                  }}
                >
                  {formatIDR(statements.cashFlow.netOperating)}
                </strong>
              </div>

              <div className="stmt-sec-head" style={{ marginTop: 10 }}>
                AKTIVITAS INVESTASI &amp; PENDANAAN
              </div>
              <div className="stmt-row">
                <span>Arus Kas Bersih Aktivitas Investasi (Peralatan / Aset Tetap)</span>
                <strong>{formatIDR(statements.cashFlow.investingNet)}</strong>
              </div>
              <div className="stmt-row">
                <span>Arus Kas Bersih Aktivitas Pendanaan (Modal / Prive / Pinjaman)</span>
                <strong>{formatIDR(statements.cashFlow.financingNet)}</strong>
              </div>
              <div className="stmt-row stmt-subtotal">
                <span>Kenaikan / (Penurunan) Kas Bersih Periode</span>
                <strong>{formatIDR(statements.cashFlow.netCashChange)}</strong>
              </div>

              <div className="stmt-sec-head" style={{ marginTop: 10 }}>
                RINCIAN SALDO KAS &amp; BANK (TERPISAH)
              </div>
              <div className="stmt-row">
                <span>
                  <code className="stmt-code">1-101</code> Kas Tunai Studio
                </span>
                <strong>{formatIDR(statements.cashFlow.cashTunaiBalance)}</strong>
              </div>
              <div className="stmt-row">
                <span>
                  <code className="stmt-code">1-102</code> Bank Mandiri (Rekening Usaha)
                </span>
                <strong>{formatIDR(statements.cashFlow.bankMandiriBalance)}</strong>
              </div>
              <div className="stmt-row stmt-grand is-positive">
                <span>TOTAL SALDO KAS &amp; BANK</span>
                <strong>{formatIDR(statements.cashFlow.totalCashAndBank)}</strong>
              </div>
            </div>
          </div>
        )}

        {/* 02C. NERACA SALDO */}
        {accountingTab === 'neraca-saldo' && (
          <>
            <div className="desktop-only-table">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 96 }}>Kode</th>
                    <th>Nama Akun (SAK EMKM)</th>
                    <th style={{ width: 110 }}>Kelompok</th>
                    <th style={{ textAlign: 'right', width: 140 }}>Debit</th>
                    <th style={{ textAlign: 'right', width: 140 }}>Kredit</th>
                  </tr>
                </thead>
                <tbody>
                  {trialBalance.rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '24px 16px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        Belum ada saldo akun pada periode {activePeriodLabel}.
                      </td>
                    </tr>
                  ) : (
                    trialBalance.rows.map((r) => (
                      <tr key={r.account.code}>
                        <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: '0.78rem' }}>
                          {r.account.code}
                        </td>
                        <td style={{ fontWeight: 500 }}>{r.account.name}</td>
                        <td>
                          <span className="badge badge-neutral">{r.account.group}</span>
                        </td>
                        <td style={{ textAlign: 'right', color: r.debit > 0 ? '#2f6b47' : 'var(--text-muted)', fontWeight: r.debit > 0 ? 600 : 400 }}>
                          {r.debit > 0 ? formatIDR(r.debit) : '—'}
                        </td>
                        <td style={{ textAlign: 'right', color: r.credit > 0 ? '#111111' : 'var(--text-muted)', fontWeight: r.credit > 0 ? 600 : 400 }}>
                          {r.credit > 0 ? formatIDR(r.credit) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="ledger-total-row">
                    <td colSpan={3}>
                      TOTAL NERACA SALDO ({trialBalance.isBalanced ? 'Seimbang' : 'Selisih'})
                    </td>
                    <td style={{ textAlign: 'right', color: '#2f6b47' }}>
                      {formatIDR(trialBalance.totalDebit)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {formatIDR(trialBalance.totalCredit)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="mobile-exp-list">
              {trialBalance.rows.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '18px 12px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Belum ada saldo akun pada periode {activePeriodLabel}.
                </div>
              ) : (
                trialBalance.rows.map((r) => (
                  <div key={r.account.code} className="alert-item" style={{ justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.72rem', fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: '#555555' }}>
                        {r.account.code} · {r.account.group}
                      </div>
                      <strong style={{ fontSize: '0.84rem' }}>{r.account.name}</strong>
                    </div>
                    <strong style={{ whiteSpace: 'nowrap', fontSize: '0.84rem', color: r.debit > 0 ? '#2f6b47' : '#111111' }}>
                      {r.debit > 0 ? `D ${formatIDR(r.debit)}` : `K ${formatIDR(r.credit)}`}
                    </strong>
                  </div>
                ))
              )}
              <div className="mobile-ledger-totals">
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Total Debit</span>
                  <strong style={{ color: '#2f6b47' }}>{formatIDR(trialBalance.totalDebit)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Total Kredit</span>
                  <strong>{formatIDR(trialBalance.totalCredit)}</strong>
                </div>
              </div>
            </div>
          </>
        )}

        {/* 03A. LAPORAN PAJAK & FISKAL */}
        {accountingTab === 'pajak-fiskal' && (
          <div className="stmt-wrap">
            <div className="stmt-banner">
              <strong>LAPORAN PAJAK &amp; FISKAL (PP 55/2022 UMKM)</strong>
              <span>Periode: {activePeriodLabel}</span>
            </div>

            <div className="stmt-box">
              <div className="stmt-sec-head">REKAPITULASI PPH FINAL UMKM</div>
              <div className="stmt-row">
                <span>Peredaran Bruto / Omzet Kena Pajak (tidak termasuk PPN)</span>
                <strong>{formatIDR(taxReport.grossRevenue)}</strong>
              </div>
              <div className="stmt-row">
                <span>Total Beban Operasional Komersial</span>
                <strong>({formatIDR(taxReport.commercialExpenses)})</strong>
              </div>
              <div className="stmt-row stmt-subtotal">
                <span>Laba / (Rugi) Komersial Sebelum Pajak</span>
                <strong>{formatIDR(taxReport.commercialProfit)}</strong>
              </div>
              <div className="stmt-row">
                <span>Estimasi PPh Final UMKM ({taxReport.pphFinalRatePct}% × Peredaran Bruto)</span>
                <strong style={{ color: '#7a5c36' }}>{formatIDR(taxReport.pphFinalAmount)}</strong>
              </div>
              <div
                className={`stmt-row stmt-grand ${
                  taxReport.netProfitAfterTax >= 0 ? 'is-positive' : 'is-negative'
                }`}
              >
                <span>LABA BERSIH SETELAH ESTIMASI PPH FINAL</span>
                <strong>{formatIDR(taxReport.netProfitAfterTax)}</strong>
              </div>

              {(taxReport.totalPpnKeluaran > 0 || taxReport.totalPpnMasukan > 0) && (
                <>
                  <div className="stmt-sec-head" style={{ marginTop: 10 }}>
                    POSISI PPN (CORETAX)
                  </div>
                  <div className="stmt-row">
                    <span>
                      <code className="stmt-code">2-105</code> Total PPN Keluaran
                    </span>
                    <strong>{formatIDR(taxReport.totalPpnKeluaran)}</strong>
                  </div>
                  <div className="stmt-row">
                    <span>
                      <code className="stmt-code">1-107</code> Total PPN Masukan
                    </span>
                    <strong>{formatIDR(taxReport.totalPpnMasukan)}</strong>
                  </div>
                  <div className="stmt-row stmt-subtotal">
                    <span>
                      {taxReport.ppnNetPayable >= 0
                        ? 'PPN Kurang Bayar (Disetor)'
                        : 'PPN Lebih Bayar (Kompensasi)'}
                    </span>
                    <strong style={{ color: taxReport.ppnNetPayable >= 0 ? '#7a5c36' : '#2f6b47' }}>
                      {formatIDR(Math.abs(taxReport.ppnNetPayable))}
                    </strong>
                  </div>
                </>
              )}
            </div>

            <div className="stmt-note">
              Catatan Fiskal: Mengacu pada PP No. 55 Tahun 2022 (PPh Final 0,5% atas peredaran bruto UMKM, tidak termasuk PPN). Wajib Pajak Orang Pribadi berhak atas batas omzet tidak kena pajak Rp500 juta/tahun kumulatif.
            </div>
          </div>
        )}

        {/* 03B. DATA FAKTUR PAJAK (ARSIP CORETAX) */}
        {accountingTab === 'faktur-pajak' && (
          <div className="stmt-wrap">
            <div className="stmt-banner">
              <strong>DATA FAKTUR PAJAK · ARSIP CORETAX</strong>
              <span>{taxReport.taxInvoices.length} Faktur PPN · {activePeriodLabel}</span>
            </div>

            {taxReport.taxInvoices.length === 0 ? (
              <div className="stmt-empty-coretax">
                <strong>Tidak ada arsip Faktur Pajak pada periode ini.</strong>
                <p>
                  Daftar Faktur Pajak (Coretax) hanya terisi apabila terdapat transaksi yang menggunakan akun{' '}
                  <strong>1-107 (PPN Masukan)</strong> atau <strong>2-105 (PPN Keluaran)</strong> pada Jurnal Umum.
                </p>
              </div>
            ) : (
              <>
                <div className="desktop-only-table">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>No. Faktur</th>
                        <th>Tanggal</th>
                        <th>Jenis</th>
                        <th>Lawan Transaksi / Ket.</th>
                        <th style={{ textAlign: 'right' }}>DPP</th>
                        <th style={{ textAlign: 'right' }}>PPN</th>
                        <th style={{ textAlign: 'right' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {taxReport.taxInvoices.map((row, idx) => (
                        <tr key={`${row.fakturNo}-${idx}`}>
                          <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: '0.76rem' }}>
                            {row.fakturNo}
                          </td>
                          <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem' }}>{row.date}</td>
                          <td>
                            <span
                              className={`badge ${
                                row.jenis === 'PPN Keluaran' ? 'badge-ok' : 'badge-gold'
                              }`}
                            >
                              {row.jenis === 'PPN Keluaran' ? 'Keluaran' : 'Masukan'}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: '0.82rem' }}>{row.counterparty}</div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                              {row.description}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatIDR(row.dpp)}</td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: '#7a5c36', fontWeight: 600 }}>
                            {formatIDR(row.ppnAmount)}
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 700 }}>
                            {formatIDR(row.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mobile-exp-list" style={{ padding: 0 }}>
                  {taxReport.taxInvoices.map((row, idx) => (
                    <div key={`${row.fakturNo}-${idx}`} className="inv-card">
                      <div className="inv-card-top">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.72rem', fontWeight: 700 }}>
                            {row.fakturNo}
                          </div>
                          <strong style={{ fontSize: '0.86rem' }}>{row.counterparty}</strong>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {row.date} · {row.description}
                          </div>
                        </div>
                        <span
                          className={`badge ${
                            row.jenis === 'PPN Keluaran' ? 'badge-ok' : 'badge-gold'
                          }`}
                        >
                          {row.jenis === 'PPN Keluaran' ? 'Keluaran' : 'Masukan'}
                        </span>
                      </div>
                      <div className="inv-card-bottom">
                        <div>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                            DPP / PPN
                          </span>
                          <strong style={{ fontSize: '0.8rem' }}>
                            {formatIDR(row.dpp)} + {formatIDR(row.ppnAmount)}
                          </strong>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                            Total
                          </span>
                          <strong style={{ fontSize: '0.88rem' }}>{formatIDR(row.total)}</strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="stmt-box" style={{ marginTop: 12 }}>
                  <div className="stmt-row">
                    <span>Rekap PPN Keluaran (2-105)</span>
                    <strong>{formatIDR(taxReport.totalPpnKeluaran)}</strong>
                  </div>
                  <div className="stmt-row">
                    <span>Rekap PPN Masukan (1-107)</span>
                    <strong>{formatIDR(taxReport.totalPpnMasukan)}</strong>
                  </div>
                  <div className="stmt-row stmt-grand is-positive">
                    <span>
                      {taxReport.ppnNetPayable >= 0
                        ? 'PPN Kurang Bayar (Coretax)'
                        : 'PPN Lebih Bayar (Coretax)'}
                    </span>
                    <strong>{formatIDR(Math.abs(taxReport.ppnNetPayable))}</strong>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* 5. Rekap per Periode */}
      {periodSummaries.length > 0 && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Rekap per Periode</h2>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                Klik baris periode untuk langsung menampilkan grafik &amp; jurnal periode tersebut
              </p>
            </div>
          </div>

          <div className="desktop-only-table">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Periode</th>
                  <th>Transaksi</th>
                  <th style={{ textAlign: 'right' }}>Pendapatan</th>
                  <th style={{ textAlign: 'right' }}>Beban</th>
                  <th style={{ textAlign: 'right' }}>Laba Bersih</th>
                  <th style={{ textAlign: 'right' }}>Margin</th>
                </tr>
              </thead>
              <tbody>
                {periodSummaries.map((p) => {
                  const net = p.income - p.expense;
                  const margin = p.income > 0 ? Math.round((net / p.income) * 100) : 0;
                  const isActive = p.key === activePeriodKey;
                  return (
                    <tr
                      key={p.key}
                      className={`period-row-clickable ${isActive ? 'period-row-active' : ''}`}
                      onClick={() => onSelectPeriodKey(p.key)}
                    >
                      <td style={{ fontWeight: 600 }}>{p.label}</td>
                      <td>{p.count} trx</td>
                      <td style={{ textAlign: 'right', color: '#2f6b47', fontWeight: 600 }}>
                        {formatIDR(p.income)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatIDR(p.expense)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: net >= 0 ? '#111111' : '#8c2f2f' }}>
                        {formatIDR(net)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span className={`badge ${margin >= 50 ? 'badge-ok' : margin >= 0 ? 'badge-gold' : 'badge-danger'}`}>
                          {p.income > 0 ? `${margin}%` : '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mobile-exp-list">
            {periodSummaries.map((p) => {
              const net = p.income - p.expense;
              const margin = p.income > 0 ? Math.round((net / p.income) * 100) : 0;
              const isActive = p.key === activePeriodKey;
              return (
                <div
                  key={p.key}
                  className="alert-item period-row-clickable"
                  style={{
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    gap: 6,
                    borderColor: isActive ? '#111111' : undefined,
                    background: isActive ? '#f5f5f5' : undefined,
                  }}
                  onClick={() => onSelectPeriodKey(p.key)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.86rem' }}>{p.label}</strong>
                    <span className={`badge ${margin >= 50 ? 'badge-ok' : margin >= 0 ? 'badge-gold' : 'badge-danger'}`}>
                      {p.income > 0 ? `Margin ${margin}%` : `${p.count} trx`}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                    <span style={{ color: '#2f6b47' }}>+ {formatIDR(p.income)}</span>
                    <span>− {formatIDR(p.expense)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 7. PILIHAN CETAK LAPORAN AKUNTANSI (3 Menu: Statement | Buku Besar | Pajak & Fiskal) */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Cetak Laporan Akuntansi (PDF)</h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              Pilih menu laporan, rentang tanggal, &amp; model grafik yang ingin dicetak
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={exportingPdf || !canPrint}
            onClick={handlePrintClick}
          >
            <Printer size={14} />
            {exportingPdf ? 'Membuat PDF...' : 'Cetak'}
          </button>
        </div>

        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Custom Date Range for Print */}
          <div className="print-date-bar">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={useCustomPrintDates}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setUseCustomPrintDates(checked);
                  if (checked) {
                    setPrintStartDate((prev) => prev || customStartDate);
                    setPrintEndDate((prev) => prev || customEndDate);
                  }
                }}
                style={{ accentColor: '#111111' }}
              />
              Gunakan rentang tanggal custom khusus cetak
            </label>

            {useCustomPrintDates ? (
              <div className="custom-date-range">
                <input
                  type="date"
                  className="form-input custom-date-input"
                  aria-label="Dari tanggal cetak"
                  value={printStartDate}
                  onChange={(e) => setPrintStartDate(e.target.value)}
                />
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>s/d</span>
                <input
                  type="date"
                  className="form-input custom-date-input"
                  aria-label="Sampai tanggal cetak"
                  value={printEndDate}
                  onChange={(e) => setPrintEndDate(e.target.value)}
                />
              </div>
            ) : (
              <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                Periode aktif: <strong>{activePeriodLabel}</strong>
              </span>
            )}
          </div>

          {/* 3 Structured Report Menus */}
          <div className="print-menu-grid">
            {/* Menu 1: Laporan Statement */}
            <div className="print-menu-group print-group-statement">
              <div className="print-menu-heading">
                <span>01 · Laporan Statement</span>
                <span className="print-menu-count">3 jenis</span>
              </div>
              <label className="print-check-item">
                <input
                  type="checkbox"
                  checked={printNeraca}
                  onChange={(e) => setPrintNeraca(e.target.checked)}
                />
                <div>
                  <strong>Neraca Keuangan</strong>
                  <span>Aset, Liabilitas &amp; Ekuitas (Posisi Keuangan)</span>
                </div>
              </label>
              <label className="print-check-item">
                <input
                  type="checkbox"
                  checked={printLabaRugi}
                  onChange={(e) => setPrintLabaRugi(e.target.checked)}
                />
                <div>
                  <strong>Laba dan Rugi</strong>
                  <span>Pendapatan, Beban Operasional &amp; Laba Bersih</span>
                </div>
              </label>
              <label className="print-check-item">
                <input
                  type="checkbox"
                  checked={printArusKas}
                  onChange={(e) => setPrintArusKas(e.target.checked)}
                />
                <div>
                  <strong>Laporan Alur Kas</strong>
                  <span>Arus Kas Operasi, Investasi, Pendanaan &amp; Saldo Kas/Bank</span>
                </div>
              </label>
            </div>

            {/* Menu 2: Buku Besar */}
            <div className="print-menu-group print-group-ledger">
              <div className="print-menu-heading">
                <span>02 · Buku Besar</span>
                <span className="print-menu-count">3 jenis</span>
              </div>
              <label className="print-check-item">
                <input
                  type="checkbox"
                  checked={printBukuBesarUmum}
                  onChange={(e) => setPrintBukuBesarUmum(e.target.checked)}
                />
                <div>
                  <strong>Buku Besar Umum</strong>
                  <span>Mutasi &amp; saldo berjalan ({generalLedger.length} akun aktif)</span>
                </div>
              </label>
              <label className="print-check-item">
                <input
                  type="checkbox"
                  checked={printBukuBesarKlien}
                  onChange={(e) => setPrintBukuBesarKlien(e.target.checked)}
                />
                <div>
                  <strong>Buku Besar Klien</strong>
                  <span>Kontrak, DP/terbayar &amp; piutang ({clientLedger.rows.length} klien)</span>
                </div>
              </label>
              <label className="print-check-item">
                <input
                  type="checkbox"
                  checked={printNeracaSaldo}
                  onChange={(e) => setPrintNeracaSaldo(e.target.checked)}
                />
                <div>
                  <strong>Neraca Saldo</strong>
                  <span>
                    {trialBalance.rows.length} akun ·{' '}
                    {trialBalance.isBalanced ? 'Seimbang' : 'Selisih'}
                  </span>
                </div>
              </label>
            </div>

            {/* Menu 3: Pajak & Fiskal */}
            <div className="print-menu-group print-group-tax">
              <div className="print-menu-heading">
                <span>03 · Pajak &amp; Fiskal</span>
                <span className="print-menu-count">2 jenis</span>
              </div>
              <label className="print-check-item">
                <input
                  type="checkbox"
                  checked={printPajakFiskal}
                  onChange={(e) => setPrintPajakFiskal(e.target.checked)}
                />
                <div>
                  <strong>Laporan Pajak &amp; Fiskal</strong>
                  <span>Omzet Bruto &amp; Estimasi PPh Final UMKM 0,5% (PP 55/2022)</span>
                </div>
              </label>
              <label className="print-check-item">
                <input
                  type="checkbox"
                  checked={printFakturPajak}
                  onChange={(e) => setPrintFakturPajak(e.target.checked)}
                />
                <div>
                  <strong>Data Faktur Pajak</strong>
                  <span>
                    {ppnFakturCount > 0
                      ? `Arsip Coretax · ${ppnFakturCount} faktur PPN Masukan/Keluaran`
                      : 'Arsip Coretax (kosong · belum ada entri PPN 1-107 / 2-105)'}
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Chart Selection for PDF */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
            <label
              htmlFor="print-chart-type-select"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}
            >
              {isEn ? 'Include Chart in PDF:' : 'Cantumkan Grafik di PDF:'}
            </label>
            <select
              id="print-chart-type-select"
              className="form-select mini-chart-select"
              aria-label={isEn ? 'Select chart type for PDF' : 'Pilih model grafik untuk PDF'}
              value={printChartType}
              onChange={(e) => setPrintChartType(e.target.value as FinanceChartType)}
              style={{ minWidth: 165 }}
            >
              <option value="donut">{isEn ? 'Donut / Pie Chart' : 'Lingkaran'}</option>
              <option value="bar">{isEn ? 'Bar Chart' : 'Batang'}</option>
              <option value="line">{isEn ? 'Line Chart' : 'Garis'}</option>
              <option value="none">{isEn ? 'No Chart' : 'Tanpa Grafik'}</option>
            </select>
          </div>
        </div>
      </div>
    </>
  );
};
