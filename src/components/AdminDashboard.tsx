import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Calendar,
  Package,
  Wallet,
  ArrowLeft,
  Plus,
  Search,
  X,
  FileEdit,
  LogOut,
  Trash2,
  Pencil,
  History,
  MoreVertical,
  Eye,
  User,
  Printer,
  Send,
  Sparkles,
  Download,
  Upload,
  Database,
  Camera,
  VolumeX,
  CheckSquare,
  MessageSquare,
  Copy,
  Check,
} from 'lucide-react';
import { ambientAudio, type AmbientAudioState } from '../utils/ambientAudio';
import { AiAssistantWidget } from './AiAssistantWidget';
import {
  inferJournalClassification,
  requestJournalAiSuggestion,
} from '../utils/journalAi';
import { compressFileToDataUrl } from '../utils/cloudSync';
import {
  formatEnglishDate,
  generateInvoicePdfBlob,
  renderInvoiceWaGreeting,
  sendInvoicePdfToWhatsApp,
} from '../utils/invoicePdf';
import {
  downloadFinanceReportPdf,
  generateFinanceReportPdf,
  formatPeriodLabel,
  getWeekKeyFromDate,
  type FinancePeriodMode,
  type FinanceReportSelection,
} from '../utils/financeReportPdf';
import {
  STUDIO_DRIVE_FOLDERS,
  archiveBlobToStudioFolder,
} from '../services/googleDrive';
import {
  INDONESIAN_COA,
  PPN_KELUARAN_CODE,
  PPN_MASUKAN_CODE,
  buildClientLedger,
  buildFinancialStatements,
  buildGeneralJournal,
  buildGeneralLedger,
  buildTaxFiscalReport,
  buildTrialBalance,
  mapEntryToAccounts,
} from '../utils/accounting';
import { downloadInventoryReportPdf } from '../utils/inventoryPdf';
import {
  DEFAULT_ADMIN_LABELS,
  DEFAULT_INVOICE_WA_GREETING_DP,
  DEFAULT_INVOICE_WA_GREETING_SETTLEMENT,
  DEFAULT_MUSIC_CONFIG,
  DEFAULT_PRINT_SETTINGS,
  BRAND_TIERS,
  DP_PERCENT_OPTIONS,
  PRODUCT_TYPES,
  WORLD_COUNTRIES,
  formatIDR,
  getBookingPaymentBreakdown,
  type AdminLabels,
  type BookingItem,
  type PrintSettings,
  type InventoryItem,
  type ExpenseItem,
  type StoredJournalLine,
  type SiteContent,
  type RestockEntry,
  type StudioTaskItem,
  type SocialContentPost,
} from '../data/studioData';
import { CmsEditor } from './CmsEditor';
import { StudioCalendar } from './StudioCalendar';
import { FinanceTab } from './FinanceTab';
import { StudioTasksTab } from './StudioTasksTab';
import {
  ADMIN_UI_COPY,
  getInitialAdminLang,
  resolveAdminLabels,
  saveAdminLang,
  type AdminLang,
} from '../utils/adminI18n';
import { findAdminBookingConflict } from '../utils/scheduleConflict';

interface JournalExpenseMeta {
  category?: ExpenseItem['category'];
  description?: string;
  receiptImage?: string;
  debitAccountCode?: string;
  creditAccountCode?: string;
  journalLines?: StoredJournalLine[];
  taxInvoiceNumber?: string;
  taxCounterparty?: string;
  amountOverride?: number;
}

interface AdminDashboardProps {
  bookings: BookingItem[];
  inventory: InventoryItem[];
  expenses: ExpenseItem[];
  siteContent: SiteContent;
  printSettings: PrintSettings;
  onSavePrintSettings: (next: PrintSettings) => void;
  userEmail?: string | null;
  syncStatus?: string | null;
  onSyncToCloud: () => void;
  onRestoreBackup: (payload: {
    bookings?: BookingItem[];
    inventory?: InventoryItem[];
    expenses?: ExpenseItem[];
    siteContent?: Partial<SiteContent>;
    printSettings?: Partial<PrintSettings>;
  }) => Promise<{ ok: boolean; message: string }>;
  onLogout: () => void;
  onSaveSiteContent: (next: SiteContent) => void;
  onResetSiteContent: () => void;
  onBackToSite: () => void;
  onUpdateBookingStatus: (id: string, status: BookingItem['status']) => void;
  onToggleReminder: (id: string) => void;
  onAddBooking: (booking: Omit<BookingItem, 'id' | 'reminderSent'>) => void;
  onUpdateBooking: (id: string, updated: Partial<BookingItem>) => void;
  onDeleteBooking: (id: string) => void;
  onPostPayment: (id: string, stage: 'dp' | 'settlement', paidDate?: string) => void;
  onAdjustStock: (id: string, delta: number) => void;
  onAddInventory: (
    item: Omit<InventoryItem, 'id'>,
    expenseMeta?: JournalExpenseMeta
  ) => void;
  onUpdateInventory: (id: string, updated: Partial<InventoryItem>) => void;
  onRecordRestock: (
    id: string,
    entry: RestockEntry,
    expenseMeta?: JournalExpenseMeta
  ) => void;
  onDeleteInventory: (id: string) => void;
  onAddExpense: (expense: Omit<ExpenseItem, 'id'>) => void;
  onUpdateExpense: (id: string, updated: Partial<ExpenseItem>) => void;
  onDeleteExpense: (id: string) => void;
}

type AdminTab = 'overview' | 'bookings' | 'inventory' | 'finance' | 'tasks' | 'cms' | 'profile';

function buildGoogleCalendarUrl(b: BookingItem): string {
  const [y, m, d] = b.eventDate.split('-').map(Number);
  const [hh, mm] = (b.eventTime || '08:00').split(':').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  const startStr = `${y}${pad(m)}${pad(d)}T${pad(hh)}${pad(mm)}00`;
  const endHour = Math.min(23, hh + 2);
  const endStr = `${y}${pad(m)}${pad(d)}T${pad(endHour)}${pad(mm)}00`;
  const title = `${b.service} — ${b.clientName}`;
  const details = [
    `Klien: ${b.clientName} (${b.phone})`,
    `Status: ${b.status}`,
    `Total: ${formatIDR(b.totalPrice)} | DP: ${formatIDR(b.dpPaid)}`,
    b.lookNotes ? `Catatan Look: ${b.lookNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${startStr}/${endStr}`,
    ctz: 'Asia/Jakarta',
    location: b.location || '',
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  bookings,
  inventory,
  expenses,
  siteContent,
  printSettings,
  onSavePrintSettings,
  userEmail,
  syncStatus,
  onSyncToCloud,
  onRestoreBackup,
  onLogout,
  onSaveSiteContent,
  onResetSiteContent,
  onBackToSite,
  onUpdateBookingStatus,
  onToggleReminder,
  onAddBooking,
  onUpdateBooking,
  onDeleteBooking,
  onPostPayment,
  onAddInventory,
  onUpdateInventory,
  onRecordRestock,
  onDeleteInventory,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab | 'tasks'>('overview');
  const [studioTasks, setStudioTasks] = useState<StudioTaskItem[]>(() => {
    try {
      const raw = localStorage.getItem('byagnayu_studio_tasks_v1');
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore
    }
    return [];
  });
  const [socialPosts, setSocialPosts] = useState<SocialContentPost[]>(() => {
    try {
      const raw = localStorage.getItem('byagnayu_social_posts_v1');
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore
    }
    return [];
  });
  const handleSaveStudioTasks = (next: StudioTaskItem[]) => {
    setStudioTasks(next);
    try {
      localStorage.setItem('byagnayu_studio_tasks_v1', JSON.stringify(next));
    } catch {
      // Ignore
    }
  };
  const handleSaveSocialPosts = (next: SocialContentPost[]) => {
    setSocialPosts(next);
    try {
      localStorage.setItem('byagnayu_social_posts_v1', JSON.stringify(next));
    } catch {
      // Ignore
    }
  };
  const [adminLang, setAdminLang] = useState<AdminLang>(getInitialAdminLang);
  const [labelModalOpen, setLabelModalOpen] = useState(false);
  const [labelEditTab, setLabelEditTab] = useState<AdminTab>('overview');
  const [draftLabels, setDraftLabels] = useState<AdminLabels>(DEFAULT_ADMIN_LABELS);

  const ui = ADMIN_UI_COPY[adminLang];
  const handleSelectAdminLang = (next: AdminLang) => {
    setAdminLang(next);
    saveAdminLang(next);
  };

  const labels = useMemo<AdminLabels>(
    () => resolveAdminLabels(siteContent.adminLabels, adminLang),
    [siteContent.adminLabels, adminLang]
  );

  const openEditLabelsModal = (tab: AdminTab) => {
    setLabelEditTab(tab);
    setDraftLabels(labels);
    setLabelModalOpen(true);
  };

  const [waGreetingModalOpen, setWaGreetingModalOpen] = useState(false);
  const [waGreetingTab, setWaGreetingTab] = useState<'dp' | 'settlement'>('dp');
  const [waGreetingDraftDp, setWaGreetingDraftDp] = useState(
    DEFAULT_INVOICE_WA_GREETING_DP
  );
  const [waGreetingDraftSettlement, setWaGreetingDraftSettlement] = useState(
    DEFAULT_INVOICE_WA_GREETING_SETTLEMENT
  );

  const openWaGreetingModal = (initialTab: 'dp' | 'settlement' = 'dp') => {
    setWaGreetingTab(initialTab);
    setWaGreetingDraftDp(
      printSettings.invoice.waGreetingDp ?? DEFAULT_INVOICE_WA_GREETING_DP
    );
    setWaGreetingDraftSettlement(
      printSettings.invoice.waGreetingSettlement ??
        DEFAULT_INVOICE_WA_GREETING_SETTLEMENT
    );
    setWaGreetingModalOpen(true);
  };

  const [clientWaModal, setClientWaModal] = useState<{
    booking: BookingItem;
    bookingCode: string;
    stage: 'dp' | 'settlement';
    invNo: string;
    message: string;
    waPhone: string;
  } | null>(null);
  const [clientWaCopied, setClientWaCopied] = useState(false);

  const openClientWaMessageModal = (
    b: BookingItem,
    bookingCode: string,
    stage: 'dp' | 'settlement',
    studio: {
      brandName?: string;
      phone?: string;
      instagram?: string;
      email?: string;
      invoiceSettings?: Partial<PrintSettings['invoice']>;
    }
  ) => {
    const { invNo, message, waPhone } = generateInvoicePdfBlob(
      b,
      bookingCode,
      stage,
      studio
    );
    setClientWaModal({
      booking: b,
      bookingCode,
      stage,
      invNo,
      message,
      waPhone,
    });
    setClientWaCopied(false);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(message)
        .then(() => {
          setClientWaCopied(true);
          setTimeout(() => setClientWaCopied(false), 2600);
        })
        .catch(() => {
          // User can still click Copy button inside modal
        });
    }
  };

  // Ambient Background Music in Studio Admin (synced with Website musicConfig)
  const musicConfig = {
    ...DEFAULT_MUSIC_CONFIG,
    ...(siteContent.musicConfig || {}),
  };
  const [audioState, setAudioState] = useState<AmbientAudioState>(() =>
    ambientAudio.getState()
  );

  useEffect(() => {
    ambientAudio.configure(musicConfig);
    const unsubscribe = ambientAudio.subscribe(setAudioState);
    let unlocked = false;

    const removeUnlockListeners = () => {
      window.removeEventListener('pointerdown', unlockOnInteraction);
      window.removeEventListener('click', unlockOnInteraction);
      window.removeEventListener('touchstart', unlockOnInteraction);
      window.removeEventListener('keydown', unlockOnInteraction);
    };

    const unlockOnInteraction = (ev: Event) => {
      if (unlocked) return;
      const target = ev.target as HTMLElement | null;
      if (target?.closest?.('.sound-toggle-btn')) {
        unlocked = true;
        removeUnlockListeners();
        return;
      }
      unlocked = true;
      removeUnlockListeners();
      void ambientAudio.tryStart(true);
    };

    if (musicConfig.enabled && musicConfig.autoplay) {
      void ambientAudio.tryStart(false);
      window.addEventListener('pointerdown', unlockOnInteraction, { passive: true });
      window.addEventListener('click', unlockOnInteraction, { passive: true });
      window.addEventListener('touchstart', unlockOnInteraction, { passive: true });
      window.addEventListener('keydown', unlockOnInteraction, { passive: true });
    } else if (!musicConfig.enabled) {
      ambientAudio.stopAndRelease();
    }

    return () => {
      removeUnlockListeners();
      unsubscribe();
    };
  }, [
    musicConfig.enabled,
    musicConfig.autoplay,
    musicConfig.preset,
    musicConfig.customAudioUrl,
    musicConfig.volume,
  ]);
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingSort, setBookingSort] = useState<'date-asc' | 'date-desc' | 'book-asc' | 'book-desc' | 'name' | 'price-desc' | 'status'>('date-asc');
  const [paymentItem, setPaymentItem] = useState<BookingItem | null>(null);
  const [invSearch, setInvSearch] = useState('');
  const [onlyRestock, setOnlyRestock] = useState(false);

  const [invModalOpen, setInvModalOpen] = useState(false);
  const [editingInvId, setEditingInvId] = useState<string | null>(null);
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null);
  const [detailItem, setDetailItem] = useState<InventoryItem | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [bkModalOpen, setBkModalOpen] = useState(false);
  const [editingBkId, setEditingBkId] = useState<string | null>(null);
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [financePeriod, setFinancePeriod] = useState<FinancePeriodMode>('month');
  const [selectedPeriodKey, setSelectedPeriodKey] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  });
  const [exportingFinancePdf, setExportingFinancePdf] = useState(false);
  const [exportingInvPdf, setExportingInvPdf] = useState(false);

  const [newInv, setNewInv] = useState({
    name: '',
    brand: '',
    category: 'High End',
    brandCountry: 'Prancis (France)',
    productType: 'Foundation',
    shade: '',
    stock: 1,
    minStock: 1,
    unit: 'pcs',
    unitPrice: 500000,
    supplier: '',
    lastRestocked: '2026-12-24',
    expiryDate: '2028-12-31',
  });

  const [restockForm, setRestockForm] = useState({
    date: '2026-12-24',
    qty: 1,
    unitPrice: 0,
    supplier: '',
    note: '',
  });

  const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  const getTodayIso = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const bookingSeqMap = useMemo(() => {
    const ordered = [...bookings].sort((a, b) => {
      if (a.bookingSeq != null && b.bookingSeq != null && a.bookingSeq !== b.bookingSeq) {
        return a.bookingSeq - b.bookingSeq;
      }
      if (a.createdAt != null && b.createdAt != null && a.createdAt !== b.createdAt) {
        return a.createdAt - b.createdAt;
      }
      const dateCmp = (a.bookingDate || '').localeCompare(b.bookingDate || '');
      if (dateCmp !== 0) return dateCmp;
      return a.id.localeCompare(b.id);
    });
    const map = new Map<string, number>();
    ordered.forEach((item, index) => {
      map.set(item.id, item.bookingSeq ?? index + 1);
    });
    return map;
  }, [bookings]);

  const formatBookingCode = (b: BookingItem) => {
    const seqNum = b.bookingSeq ?? bookingSeqMap.get(b.id) ?? 1;
    const seq = String(seqNum).padStart(3, '0');
    const refDate = b.bookingDate || getTodayIso();
    const parts = refDate.split('-');
    const year2 = parts[0] && parts[0].length >= 2 ? parts[0].slice(-2) : '26';
    const monthIdx = parts[1] ? Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1)) : 0;
    const roman = ROMAN_MONTHS[monthIdx] || 'I';
    const digits = (b.phone || '').replace(/\D/g, '');
    const last3 = digits.length >= 3 ? digits.slice(-3) : digits.padStart(3, '0');
    return `BK-${seq}-${roman}-${year2}-${last3}`;
  };

  const handlePrintInvoice = (b: BookingItem, stage: 'dp' | 'settlement') => {
    const bookingCode = formatBookingCode(b);
    const { dpPercent, settlementPercent, dpAmount, settlementAmount } =
      getBookingPaymentBreakdown(b);
    const isDp = stage === 'dp';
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
    const paymentDateIso = isDp ? b.dpPaidDate : b.settlementPaidDate;
    const paymentDateEn = formatEnglishDate(paymentDateIso);
    const fmt = {
      ...DEFAULT_PRINT_SETTINGS.invoice,
      ...(printSettings?.invoice || {}),
    };
    const termsLines = (fmt.termsLines || [])
      .map((line) => line.trim().replace(/\b50%\s+down\s+payment\b/gi, `${dpPercent}% down payment`))
      .filter(Boolean);
    const esc = (val: string) =>
      String(val || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const badgeLabel = isPaid ? fmt.paidLabel || 'PAID' : fmt.unpaidLabel || 'UNPAID';

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${invNo} - ${b.clientName}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111111;
      background: #F7F7F7;
    }
    .sheet {
      max-width: 640px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #E2E2E2;
      border-radius: 14px;
      padding: 36px;
    }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid #E2E2E2;
      padding-bottom: 20px;
      margin-bottom: 24px;
      gap: 16px;
    }
    .brand {
      font-family: Georgia, serif;
      font-size: 20px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #111111;
    }
    .brand-sub {
      font-size: 12px;
      color: #555555;
      margin-top: 4px;
    }
    .inv-title {
      text-align: right;
    }
    .inv-title h1 {
      margin: 0;
      font-size: 22px;
      letter-spacing: 0.12em;
      color: #222222;
    }
    .inv-title div {
      font-size: 12px;
      color: #555555;
      margin-top: 4px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      margin-bottom: 24px;
      font-size: 13px;
    }
    .label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #7A7A7A;
      margin-bottom: 4px;
      font-weight: 600;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
      font-size: 13px;
    }
    th {
      text-align: left;
      padding: 10px 12px;
      background: #EDEDED;
      color: #444444;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      border-bottom: 1px solid #E2E2E2;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid #E8E8E8;
    }
    .right { text-align: right; }
    .total-row td {
      font-weight: 700;
      font-size: 15px;
      background: #F7F7F7;
      border-bottom: none;
    }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      background: ${isPaid ? '#EAF4EE' : '#F5EFE6'};
      color: ${isPaid ? '#245A3A' : '#7A5C36'};
      border: 1px solid ${isPaid ? '#BFD8C8' : '#E0D3BE'};
    }
    .dp-sync-row td {
      padding: 7px 12px;
      background: #EEF7F1;
      color: #1B4D32;
      font-size: 11.5px;
      border-top: 1px solid #C5E0CF;
      border-bottom: 1px solid #C5E0CF;
    }
    .plain-section {
      margin-top: 20px;
      font-size: 12px;
      line-height: 1.65;
      color: #333333;
    }
    .plain-section .plain-title {
      font-size: 12px;
      font-weight: 700;
      color: #111111;
      margin-bottom: 2px;
    }
    .plain-section strong { color: #111111; }
    .plain-section ul {
      margin: 2px 0 0;
      padding-left: 16px;
    }
    .footer {
      margin-top: 26px;
      font-size: 12px;
      color: #7A7A7A;
      text-align: center;
    }
    .actions {
      max-width: 640px;
      margin: 0 auto 16px;
      text-align: right;
    }
    .btn-print {
      background: #111111;
      color: #FFFFFF;
      border: none;
      padding: 10px 18px;
      border-radius: 8px;
      font-size: 13px;
      cursor: pointer;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: none; border-radius: 0; padding: 16px; }
      .actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="actions">
    <button class="btn-print" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <div class="top">
      <div>
        <div class="brand">${esc(siteContent.brandName)}</div>
        ${fmt.studioTagline ? `<div class="brand-sub">${esc(fmt.studioTagline)}</div>` : ''}
        <div class="brand-sub">${esc(siteContent.footerEmail)}${siteContent.footerPhone ? ` · ${esc(siteContent.footerPhone)}` : ''}</div>
      </div>
      <div class="inv-title">
        <h1>${esc((fmt.docTitle || 'INVOICE').toUpperCase())}</h1>
        <div><strong>${esc(invNo)}</strong></div>
        <div>Payment Date: ${esc(paymentDateEn)}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <div class="label">${esc(fmt.billedToLabel || 'Billed To')}</div>
        <div><strong>${esc(b.clientName)}</strong></div>
        <div>${esc(b.phone)}</div>
        <div>${esc(b.location)}</div>
      </div>
      <div style="text-align:right">
        <div class="label">${esc(fmt.scheduleLabel || 'Booking ID & Schedule')}</div>
        <div><strong>${esc(bookingCode)}</strong></div>
        <div>Booked On: ${esc(formatEnglishDate(b.bookingDate))}</div>
        <div>Event: ${esc(b.eventDate)} · ${esc(b.eventTime)} WIB</div>
        <div style="margin-top:6px"><span class="badge">${esc(badgeLabel)}</span></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>${esc(fmt.serviceColLabel || 'Service Description')}</th>
          <th class="right">${esc(fmt.amountColLabel || 'Amount')}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <strong>${b.service}</strong> — ${stageLabel}
            <div style="font-size:12px;color:#555555;margin-top:4px">
              Total package value: ${formatIDR(b.totalPrice)}
            </div>
          </td>
          <td class="right"><strong>${formatIDR(amount)}</strong></td>
        </tr>
        ${
          !isDp
            ? `<tr class="dp-sync-row">
          <td colspan="2">
            ${
              b.dpLunas || b.dpPosted || b.dpPaidDate
                ? `${dpPercent}% Down Payment (<strong>${formatIDR(dpAmount)}</strong>) received · ${formatEnglishDate(b.dpPaidDate)}`
                : `${dpPercent}% Down Payment not yet recorded.`
            }
          </td>
        </tr>`
            : ''
        }
        <tr class="total-row">
          <td>${isPaid ? 'Total Paid' : 'Total Due'} — ${stageShort}</td>
          <td class="right">${formatIDR(amount)}</td>
        </tr>
      </tbody>
    </table>

    ${
      fmt.paymentMethodTitle || fmt.paymentMethodText
        ? `<div class="plain-section">
      <div class="plain-title">${esc(fmt.paymentMethodTitle || 'Payment Method')}</div>
      <div>${esc(fmt.paymentMethodText)}</div>
    </div>`
        : ''
    }

    ${
      termsLines.length > 0
        ? `<div class="plain-section">
      <div class="plain-title">${esc(fmt.termsTitle || 'Terms & Conditions')}</div>
      <ul>
        ${termsLines.map((line) => `<li>${esc(line)}</li>`).join('')}
      </ul>
    </div>`
        : ''
    }

    ${
      fmt.footerNote
        ? `<div class="footer">${esc(fmt.footerNote)}</div>`
        : ''
    }
  </div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => { try { window.print(); } catch (e) {} }, 250);
    });
  </script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=760,height=900');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      alert('Please allow browser pop-ups to print the invoice.');
    }
  };

  const openAddInventory = () => {
    setEditingInvId(null);
    setNewInv({
      name: '',
      brand: '',
      category: 'High End',
      brandCountry: 'Prancis (France)',
      productType: 'Foundation',
      shade: '',
      stock: 1,
      minStock: 1,
      unit: 'pcs',
      unitPrice: 500000,
      supplier: '',
      lastRestocked: new Date().toISOString().slice(0, 10),
      expiryDate: '',
    });
    setInvModalOpen(true);
  };

  const openEditInventory = (item: InventoryItem) => {
    setEditingInvId(item.id);
    setNewInv({
      name: item.name,
      brand: item.brand,
      category: item.category,
      brandCountry: item.brandCountry || 'Indonesia',
      productType: item.productType || 'Lainnya',
      shade: item.shade || '',
      stock: item.stock,
      minStock: item.minStock,
      unit: item.unit,
      unitPrice: item.unitPrice,
      supplier: item.supplier,
      lastRestocked: item.lastRestocked,
      expiryDate: item.expiryDate || '',
    });
    setInvModalOpen(true);
  };

  const openHistoryModal = (item: InventoryItem) => {
    setHistoryItem(item);
    setRestockForm({
      date: new Date().toISOString().slice(0, 10),
      qty: 1,
      unitPrice: item.unitPrice,
      supplier: item.supplier,
      note: '',
    });
  };

  const [newExp, setNewExp] = useState({
    date: '2026-12-24',
    description: '',
    receiptImage: '',
    taxInvoiceNumber: '',
    taxCounterparty: '',
  });
  const [journalDraftLines, setJournalDraftLines] = useState<StoredJournalLine[]>([
    { accountCode: '5-101', debit: 0, credit: 0 },
    { accountCode: '1-102', debit: 0, credit: 0 },
  ]);
  const [aiJournalPrompt, setAiJournalPrompt] = useState('');
  const [aiJournalLoading, setAiJournalLoading] = useState(false);
  const [aiJournalNote, setAiJournalNote] = useState<string | null>(null);

  const updateDraftLine = (
    idx: number,
    patch: Partial<StoredJournalLine>
  ) => {
    setJournalDraftLines((prev) =>
      prev.map((line, i) => {
        if (i !== idx) return line;
        const next = { ...line, ...patch };
        if (typeof patch.debit === 'number' && patch.debit > 0) {
          next.credit = 0;
        } else if (typeof patch.credit === 'number' && patch.credit > 0) {
          next.debit = 0;
        }
        return next;
      })
    );
  };

  const applyTwoLineAmount = (amount: number) => {
    const clean = Math.max(0, Math.round(amount));
    setJournalDraftLines((prev) => {
      if (prev.length === 2) {
        return [
          { ...prev[0], debit: clean, credit: 0 },
          { ...prev[1], debit: 0, credit: clean },
        ];
      }
      return prev;
    });
  };

  const draftTotalDebit = useMemo(
    () => journalDraftLines.reduce((s, l) => s + Math.max(0, Number(l.debit) || 0), 0),
    [journalDraftLines]
  );
  const draftTotalCredit = useMemo(
    () => journalDraftLines.reduce((s, l) => s + Math.max(0, Number(l.credit) || 0), 0),
    [journalDraftLines]
  );
  const draftHasPpn = useMemo(
    () =>
      journalDraftLines.some(
        (l) =>
          (l.accountCode === PPN_MASUKAN_CODE || l.accountCode === PPN_KELUARAN_CODE) &&
          ((Number(l.debit) || 0) > 0 || (Number(l.credit) || 0) > 0)
      ),
    [journalDraftLines]
  );
  const draftClassification = useMemo(
    () => inferJournalClassification(journalDraftLines),
    [journalDraftLines]
  );

  const [autoPostFromReceipt, setAutoPostFromReceipt] = useState(true);
  const [aiJournalError, setAiJournalError] = useState<string | null>(null);

  const compressReceiptFile = (file: File): Promise<string> =>
    compressFileToDataUrl(file, 260_000, 1000);

  const postSuggestionDirectly = (
    suggestion: Awaited<ReturnType<typeof requestJournalAiSuggestion>>,
    receiptDataUrl: string,
    fallbackDate: string
  ): boolean => {
    const validLines: StoredJournalLine[] = suggestion.lines
      .map((l) => ({
        accountCode: l.accountCode,
        debit: Math.max(0, Math.round(Number(l.debit) || 0)),
        credit: Math.max(0, Math.round(Number(l.credit) || 0)),
      }))
      .filter((l) => l.accountCode && (l.debit > 0 || l.credit > 0));

    const debitLines = validLines.filter((l) => l.debit > 0);
    const creditLines = validLines.filter((l) => l.credit > 0);
    const totalD = debitLines.reduce((s, l) => s + l.debit, 0);
    const totalC = creditLines.reduce((s, l) => s + l.credit, 0);

    if (
      validLines.length < 2 ||
      debitLines.length === 0 ||
      creditLines.length === 0 ||
      totalD <= 0 ||
      totalD !== totalC
    ) {
      return false;
    }

    const orderedLines = [...debitLines, ...creditLines];
    const inferred = inferJournalClassification(orderedLines);
    const hasDpReclassDebit = debitLines.some((l) => l.accountCode === '2-101');
    const cashBankDebit = debitLines
      .filter((l) => l.accountCode === '1-101' || l.accountCode === '1-102')
      .reduce((s, l) => s + l.debit, 0);
    const storedAmount =
      inferred.type === 'income' && hasDpReclassDebit && cashBankDebit > 0
        ? cashBankDebit
        : totalD;

    const entryDate = suggestion.date || fallbackDate || getTodayIso();
    const entryDesc = suggestion.description.trim() || 'Transaksi dari Bukti';

    onAddExpense({
      date: entryDate,
      type: inferred.type,
      category: inferred.category,
      description: entryDesc,
      amount: storedAmount,
      receiptImage: receiptDataUrl || undefined,
      debitAccountCode: debitLines[0].accountCode,
      creditAccountCode: creditLines[0].accountCode,
      journalLines: orderedLines,
      taxInvoiceNumber: inferred.hasPpnAccount
        ? suggestion.taxInvoiceNumber?.trim() || undefined
        : undefined,
      taxCounterparty: inferred.hasPpnAccount
        ? suggestion.taxCounterparty?.trim() || undefined
        : undefined,
    });

    setExpModalOpen(false);
    alert(
      `✓ Bukti berhasil dibaca AI & otomatis terposting ke Jurnal Umum!\n\n` +
        `Tanggal: ${entryDate}\n` +
        `Keterangan: ${entryDesc}\n` +
        `Total: ${formatIDR(totalD)}\n` +
        `(${suggestion.explanation})`
    );
    return true;
  };

  const handleAskJournalAi = async (
    customPrompt?: string,
    overrideReceipt?: string,
    allowAutoPost = false
  ) => {
    const receiptToUse = overrideReceipt ?? newExp.receiptImage;
    const query = (customPrompt ?? aiJournalPrompt).trim() || newExp.description.trim();
    if (!query && !receiptToUse) {
      alert('Upload bukti transaksi atau tuliskan keterangan terlebih dahulu agar AI dapat membantu.');
      return;
    }
    setAiJournalLoading(true);
    setAiJournalNote(null);
    setAiJournalError(null);
    try {
      const suggestion = await requestJournalAiSuggestion(
        query,
        receiptToUse || undefined
      );
      if (suggestion.error && suggestion.lines.length < 2) {
        setAiJournalError(suggestion.error);
        return;
      }
      if (suggestion.lines.length >= 2) {
        setJournalDraftLines(suggestion.lines);
      }
      setNewExp((prev) => ({
        ...prev,
        date: suggestion.date || prev.date,
        description: suggestion.description || prev.description,
        taxInvoiceNumber: suggestion.taxInvoiceNumber || prev.taxInvoiceNumber,
        taxCounterparty: suggestion.taxCounterparty || prev.taxCounterparty,
      }));
      setAiJournalNote(suggestion.explanation);

      if (
        allowAutoPost &&
        autoPostFromReceipt &&
        !editingExpId &&
        suggestion.source === 'gemini'
      ) {
        postSuggestionDirectly(suggestion, receiptToUse || '', newExp.date);
      }
    } finally {
      setAiJournalLoading(false);
    }
  };

  const handleReceiptUploadAndScan = async (
    file: File | undefined,
    triggerScan: boolean
  ) => {
    if (!file) return;
    setAiJournalError(null);
    try {
      const compressed = await compressReceiptFile(file);
      setNewExp((prev) => ({ ...prev, receiptImage: compressed }));
      if (triggerScan) {
        await handleAskJournalAi(aiJournalPrompt, compressed, true);
      }
    } catch (err) {
      setAiJournalError(
        err instanceof Error ? err.message : 'Gagal membaca file gambar bukti.'
      );
    }
  };

  const [syncToInventory, setSyncToInventory] = useState(true);
  const [syncInvId, setSyncInvId] = useState('');
  const [syncInvQty, setSyncInvQty] = useState(1);
  const [newJournalInv, setNewJournalInv] = useState({
    brand: '',
    name: '',
    unit: 'pcs',
  });
  const [syncToBooking, setSyncToBooking] = useState(true);
  const [syncBookingId, setSyncBookingId] = useState('');
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

  const studioInfo = useMemo(
    () => ({
      brandName: siteContent.brandName,
      email: siteContent.footerEmail,
      phone: siteContent.footerPhone || '',
      invoiceSettings: printSettings?.invoice,
    }),
    [
      siteContent.brandName,
      siteContent.footerEmail,
      siteContent.footerPhone,
      printSettings?.invoice,
    ]
  );

  const [companyDraft, setCompanyDraft] = useState({
    brandName: siteContent.brandName,
    footerEmail: siteContent.footerEmail,
    footerPhone: siteContent.footerPhone || '',
    footerInstagram: siteContent.footerInstagram,
    footerThreads: siteContent.footerThreads || '',
    footerAddress: siteContent.footerAddress,
    footerHours: siteContent.footerHours,
  });
  const [companySavedMsg, setCompanySavedMsg] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem('makeupartist_byagnayu_last_backup');
    } catch {
      return null;
    }
  });

  const handleDownloadDatabaseBackup = async () => {
    try {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
        now.getDate()
      )}-${pad(now.getHours())}${pad(now.getMinutes())}`;
      const filename = `Backup-MUA-Byagnayu-${stamp}.json`;

      const backupObj = {
        app: 'MakeUpArtistByagnayu',
        version: 1,
        database: 'byagnayu-mua-db',
        exportedAt: now.toISOString(),
        exportedBy: userEmail || '',
        counts: {
          bookings: bookings.length,
          inventory: inventory.length,
          expenses: expenses.length,
        },
        data: {
          bookings,
          inventory,
          expenses,
          siteContent,
          printSettings,
        },
      };

      const jsonStr = JSON.stringify(backupObj, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const file = new File([blob], filename, { type: 'application/json' });

      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
      let shared = false;
      if (isMobile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: 'Backup Database Make Up Artist Byagnayu',
            files: [file],
          });
          shared = true;
        } catch {
          // Fallback ke unduh langsung
        }
      }

      if (!shared) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }

      const readableTime = now.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastBackupAt(readableTime);
      try {
        localStorage.setItem('makeupartist_byagnayu_last_backup', readableTime);
      } catch {
        // Ignore storage quota errors
      }
      setBackupMsg(
        `✓ File backup ${filename} berhasil diunduh (${bookings.length} booking, ${inventory.length} inventory, ${expenses.length} jurnal).`
      );
    } catch (err) {
      setBackupMsg(
        `Gagal membuat file backup: ${err instanceof Error ? err.message : 'Terjadi kesalahan.'}`
      );
    }
  };

  const handleRestoreDatabaseFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setRestoringBackup(true);
    setBackupMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const dataNode = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;

      const bCount = Array.isArray(dataNode?.bookings) ? dataNode.bookings.length : 0;
      const iCount = Array.isArray(dataNode?.inventory) ? dataNode.inventory.length : 0;
      const eCount = Array.isArray(dataNode?.expenses) ? dataNode.expenses.length : 0;
      const hasSite = Boolean(dataNode?.siteContent && typeof dataNode.siteContent === 'object');
      const hasPrint = Boolean(dataNode?.printSettings && typeof dataNode.printSettings === 'object');

      if (bCount === 0 && iCount === 0 && eCount === 0 && !hasSite && !hasPrint) {
        setBackupMsg('Gagal: file JSON tidak berisi data backup Make Up Artist Byagnayu yang valid.');
        return;
      }

      const exportedLabel = parsed?.exportedAt
        ? new Date(parsed.exportedAt).toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : file.name;

      const ok = window.confirm(
        `Pulihkan data dari backup (${exportedLabel})?\n\n` +
          `Isi file: ${bCount} booking, ${iCount} inventory, ${eCount} jurnal` +
          `${hasSite ? ', konten website' : ''}${hasPrint ? ', format cetak' : ''}.\n\n` +
          `Data akan disinkronkan ke cloud Firestore.`
      );
      if (!ok) return;

      const result = await onRestoreBackup({
        bookings: Array.isArray(dataNode.bookings) ? dataNode.bookings : undefined,
        inventory: Array.isArray(dataNode.inventory) ? dataNode.inventory : undefined,
        expenses: Array.isArray(dataNode.expenses) ? dataNode.expenses : undefined,
        siteContent: hasSite ? dataNode.siteContent : undefined,
        printSettings: hasPrint ? dataNode.printSettings : undefined,
      });
      setBackupMsg(result.message);
    } catch (err) {
      setBackupMsg(
        `Gagal membaca file backup: ${err instanceof Error ? err.message : 'Format JSON tidak valid.'}`
      );
    } finally {
      setRestoringBackup(false);
    }
  };

  React.useEffect(() => {
    setCompanyDraft({
      brandName: siteContent.brandName,
      footerEmail: siteContent.footerEmail,
      footerPhone: siteContent.footerPhone || '',
      footerInstagram: siteContent.footerInstagram,
      footerThreads: siteContent.footerThreads || '',
      footerAddress: siteContent.footerAddress,
      footerHours: siteContent.footerHours,
    });
  }, [
    siteContent.brandName,
    siteContent.footerEmail,
    siteContent.footerPhone,
    siteContent.footerInstagram,
    siteContent.footerThreads,
    siteContent.footerAddress,
    siteContent.footerHours,
  ]);

  const [newBk, setNewBk] = useState({
    clientName: '',
    phone: '',
    bookingDate: getTodayIso(),
    eventDate: '2027-01-20',
    eventTime: '06:00',
    service: 'Signature Bridal',
    location: '',
    totalPrice: 7500000,
    dpPercent: 50,
    dpPaid: 3750000,
    status: 'DP Diterima' as BookingItem['status'],
    lookNotes: '',
  });

  const restockItems = useMemo(
    () => inventory.filter((item) => item.stock <= 0),
    [inventory]
  );

  const upcomingBookings = useMemo(() => {
    const today = getTodayIso();
    const upcoming = bookings
      .filter((b) => b.eventDate >= today && b.status !== 'Selesai')
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    const source =
      upcoming.length > 0
        ? upcoming
        : [...bookings]
            .filter((b) => b.status !== 'Selesai')
            .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    return source.slice(0, 3);
  }, [bookings]);

  const totalRevenue = useMemo(
    () => bookings.reduce((sum, b) => sum + b.totalPrice, 0),
    [bookings]
  );
  const totalDpCollected = useMemo(
    () => bookings.reduce((sum, b) => sum + b.dpPaid, 0),
    [bookings]
  );
  const totalIncome = useMemo(
    () =>
      expenses
        .filter((e) => e.type === 'income')
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );
  const incomeCount = useMemo(
    () => expenses.filter((e) => e.type === 'income').length,
    [expenses]
  );
  const totalExpenses = useMemo(
    () =>
      expenses
        .filter((e) => (e.type || 'expense') !== 'income')
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );
  const expenseCount = useMemo(
    () => expenses.filter((e) => (e.type || 'expense') !== 'income').length,
    [expenses]
  );
  const receivables = useMemo(
    () =>
      bookings
        .map((b) => ({
          booking: b,
          remaining: Math.max(0, b.totalPrice - b.dpPaid),
        }))
        .filter((item) => item.remaining > 0),
    [bookings]
  );
  const totalReceivables = useMemo(
    () => receivables.reduce((sum, item) => sum + item.remaining, 0),
    [receivables]
  );
  const totalKitValue = useMemo(
    () => inventory.reduce((sum, i) => sum + i.stock * i.unitPrice, 0),
    [inventory]
  );
  const estRestockCost = useMemo(
    () =>
      restockItems.reduce(
        (sum, i) => sum + Math.max(1, 1 - i.stock) * i.unitPrice,
        0
      ),
    [restockItems]
  );

  // Unified Accounting Ledger (Posted Payments + Manual Income + Expenses/Restocks)
  const ledgerEntries = useMemo(() => {
    return expenses
      .map((e) => ({
        id: e.id,
        sourceId: e.id,
        date: e.date,
        type: (e.type || 'expense') as 'income' | 'expense',
        category: e.category,
        description: e.description,
        amount: e.amount,
        receiptImage: e.receiptImage,
        expenseRef: e as ExpenseItem | undefined,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses]);

  const getEntryPeriodKey = (dateStr: string, mode: FinancePeriodMode) => {
    if (mode === 'all') return 'all';
    if (mode === 'custom') return `${customStartDate}_${customEndDate}`;
    if (!dateStr) return 'tanpa-tanggal';
    if (mode === 'day') return dateStr.slice(0, 10);
    if (mode === 'week') return getWeekKeyFromDate(dateStr);
    if (mode === 'month') return dateStr.slice(0, 7);
    if (mode === 'quarter') {
      const y = dateStr.slice(0, 4);
      const m = parseInt(dateStr.slice(5, 7), 10);
      if (!y || Number.isNaN(m) || m < 1 || m > 12) return 'tanpa-tanggal';
      return `${y}-Q${Math.floor((m - 1) / 3) + 1}`;
    }
    if (mode === 'semester') {
      const y = dateStr.slice(0, 4);
      const m = parseInt(dateStr.slice(5, 7), 10);
      if (!y || Number.isNaN(m) || m < 1 || m > 12) return 'tanpa-tanggal';
      return `${y}-S${m <= 6 ? 1 : 2}`;
    }
    return dateStr.slice(0, 4);
  };

  const changeFinancePeriod = (nextMode: FinancePeriodMode) => {
    setFinancePeriod(nextMode);
    const today = getTodayIso();
    if (nextMode === 'all') setSelectedPeriodKey('all');
    else if (nextMode === 'custom') setSelectedPeriodKey(`${customStartDate}_${customEndDate}`);
    else setSelectedPeriodKey(getEntryPeriodKey(today, nextMode));
  };

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    const startYear = 2026;
    const endYear = startYear + 80;
    for (let y = startYear; y <= endYear; y++) {
      years.add(String(y));
    }
    for (const row of ledgerEntries) {
      if (row.date && /^\d{4}/.test(row.date)) {
        const y = parseInt(row.date.slice(0, 4), 10);
        if (y >= startYear) years.add(String(y));
      }
    }
    return Array.from(years).sort((a, b) => a.localeCompare(b));
  }, [ledgerEntries]);

  const availablePeriodOptions = useMemo(() => {
    if (financePeriod === 'all') {
      return [{ key: 'all', label: 'Semua Periode' }];
    }
    if (financePeriod === 'custom') {
      return [
        {
          key: `${customStartDate}_${customEndDate}`,
          label: formatPeriodLabel('custom', '', customStartDate, customEndDate),
        },
      ];
    }
    const keys = new Set<string>();
    const today = getTodayIso();
    keys.add(getEntryPeriodKey(today, financePeriod));
    for (const row of ledgerEntries) {
      if (row.date) keys.add(getEntryPeriodKey(row.date, financePeriod));
    }
    return Array.from(keys)
      .sort((a, b) => b.localeCompare(a))
      .map((key) => ({
        key,
        label: formatPeriodLabel(financePeriod, key),
      }));
  }, [ledgerEntries, financePeriod, customStartDate, customEndDate]);

  const activePeriodKey = useMemo(() => {
    if (financePeriod === 'all') return 'all';
    if (financePeriod === 'custom') return `${customStartDate}_${customEndDate}`;
    const validPatterns: Record<Exclude<FinancePeriodMode, 'all' | 'custom'>, RegExp> = {
      day: /^\d{4}-\d{2}-\d{2}$/,
      week: /^\d{4}-W\d{2}$/,
      month: /^\d{4}-\d{2}$/,
      quarter: /^\d{4}-Q[1-4]$/,
      semester: /^\d{4}-S[1-2]$/,
      year: /^\d{4}$/,
    };
    if (validPatterns[financePeriod].test(selectedPeriodKey)) {
      return selectedPeriodKey;
    }
    return getEntryPeriodKey(getTodayIso(), financePeriod);
  }, [financePeriod, selectedPeriodKey, customStartDate, customEndDate]);

  const activePeriodLabel = useMemo(
    () => formatPeriodLabel(financePeriod, activePeriodKey, customStartDate, customEndDate, adminLang),
    [financePeriod, activePeriodKey, customStartDate, customEndDate, adminLang]
  );

  const periodEntries = useMemo(() => {
    if (financePeriod === 'all' || activePeriodKey === 'all') return ledgerEntries;
    if (financePeriod === 'custom') {
      const start = customStartDate <= customEndDate ? customStartDate : customEndDate;
      const end = customStartDate <= customEndDate ? customEndDate : customStartDate;
      return ledgerEntries.filter((row) => {
        if (!row.date) return false;
        if (start && row.date < start) return false;
        if (end && row.date > end) return false;
        return true;
      });
    }
    return ledgerEntries.filter(
      (row) => getEntryPeriodKey(row.date, financePeriod) === activePeriodKey
    );
  }, [ledgerEntries, financePeriod, activePeriodKey, customStartDate, customEndDate]);

  const periodIncome = useMemo(
    () =>
      periodEntries
        .filter((r) => r.type === 'income')
        .reduce((sum, r) => sum + r.amount, 0),
    [periodEntries]
  );
  const periodIncomeCount = useMemo(
    () => periodEntries.filter((r) => r.type === 'income').length,
    [periodEntries]
  );
  const periodExpense = useMemo(
    () =>
      periodEntries
        .filter((r) => r.type === 'expense')
        .reduce((sum, r) => sum + r.amount, 0),
    [periodEntries]
  );
  const periodExpenseCount = useMemo(
    () => periodEntries.filter((r) => r.type === 'expense').length,
    [periodEntries]
  );
  const periodNet = periodIncome - periodExpense;
  const periodMargin =
    periodIncome > 0 ? Math.round((periodNet / periodIncome) * 100) : 0;

  const periodExpenseByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const row of periodEntries) {
      if (row.type === 'expense') {
        map[row.category] = (map[row.category] || 0) + row.amount;
      }
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount]) => ({
        category,
        amount,
        pct: periodExpense > 0 ? Math.round((amount / periodExpense) * 100) : 0,
      }));
  }, [periodEntries, periodExpense]);

  const filteredLedger = useMemo(() => {
    if (ledgerFilter === 'all') return periodEntries;
    return periodEntries.filter((row) => row.type === ledgerFilter);
  }, [periodEntries, ledgerFilter]);

  const filteredLedgerIncome = useMemo(
    () =>
      filteredLedger
        .filter((r) => r.type === 'income')
        .reduce((sum, r) => sum + r.amount, 0),
    [filteredLedger]
  );
  const filteredLedgerExpense = useMemo(
    () =>
      filteredLedger
        .filter((r) => r.type === 'expense')
        .reduce((sum, r) => sum + r.amount, 0),
    [filteredLedger]
  );

  // Period breakdown helper (Week / Month / Year)
  const periodSummaries = useMemo(() => {
    const groupMode: FinancePeriodMode =
      financePeriod === 'custom' ? 'month' : financePeriod;
    const sourceRows = financePeriod === 'custom' ? periodEntries : ledgerEntries;
    const groups: Record<
      string,
      { key: string; label: string; income: number; expense: number; count: number }
    > = {};

    for (const row of sourceRows) {
      const key = getEntryPeriodKey(row.date, groupMode);
      const label = formatPeriodLabel(groupMode, key, undefined, undefined, adminLang);
      if (!groups[key]) {
        groups[key] = { key, label, income: 0, expense: 0, count: 0 };
      }
      if (row.type === 'income') groups[key].income += row.amount;
      else groups[key].expense += row.amount;
      groups[key].count += 1;
    }

    return Object.values(groups).sort((a, b) => b.key.localeCompare(a.key));
  }, [ledgerEntries, periodEntries, financePeriod, adminLang]);

  const [archivingFinanceDrive, setArchivingFinanceDrive] = useState(false);
  const [financeDriveNotice, setFinanceDriveNotice] = useState<{
    ok: boolean;
    text: string;
    webViewLink?: string;
  } | null>(null);

  const handleExportFinancePdf = async (
    selection?: FinanceReportSelection,
    options?: { archiveToDrive?: boolean; archiveOnly?: boolean }
  ) => {
    const isArchiveOnly = Boolean(options?.archiveOnly);
    const shouldArchive = isArchiveOnly || Boolean(options?.archiveToDrive);
    if (isArchiveOnly) setArchivingFinanceDrive(true);
    else setExportingFinancePdf(true);
    if (shouldArchive) setFinanceDriveNotice(null);
    try {
      const hasCustomOverride = Boolean(
        selection?.customStartDate && selection?.customEndDate
      );
      const expMode: FinancePeriodMode = hasCustomOverride ? 'custom' : financePeriod;
      const cStart = selection?.customStartDate || customStartDate;
      const cEnd = selection?.customEndDate || customEndDate;
      const rangeStart = cStart <= cEnd ? cStart : cEnd;
      const rangeEnd = cStart <= cEnd ? cEnd : cStart;

      const exportEntries = hasCustomOverride
        ? ledgerEntries.filter((row) => {
            if (!row.date) return false;
            return row.date >= rangeStart && row.date <= rangeEnd;
          })
        : periodEntries;

      const expIncome = exportEntries
        .filter((r) => r.type === 'income')
        .reduce((s, r) => s + r.amount, 0);
      const expExpense = exportEntries
        .filter((r) => r.type === 'expense')
        .reduce((s, r) => s + r.amount, 0);

      const catMap: Record<string, number> = {};
      for (const row of exportEntries) {
        if (row.type === 'expense') {
          catMap[row.category] = (catMap[row.category] || 0) + row.amount;
        }
      }
      const expByCat = Object.entries(catMap)
        .sort((a, b) => b[1] - a[1])
        .map(([category, amount]) => ({
          category,
          amount,
          pct: expExpense > 0 ? Math.round((amount / expExpense) * 100) : 0,
        }));

      const expPeriodKey = hasCustomOverride
        ? `${rangeStart}_${rangeEnd}`
        : activePeriodKey;
      const expPeriodLabel = hasCustomOverride
        ? formatPeriodLabel('custom', expPeriodKey, rangeStart, rangeEnd)
        : activePeriodLabel;

      const periodJournal = buildGeneralJournal(exportEntries);
      const periodLedgerAccounts = buildGeneralLedger(periodJournal);
      const trialBalance = buildTrialBalance(periodLedgerAccounts, totalReceivables);
      const clientLedger = buildClientLedger(bookings, formatBookingCode);
      const statements = buildFinancialStatements(
        periodJournal,
        periodLedgerAccounts,
        clientLedger.totalReceivables,
        totalKitValue
      );
      const taxReport = buildTaxFiscalReport(
        exportEntries,
        bookings,
        formatBookingCode
      );
      const seriesPoints = [...periodSummaries]
        .sort((a, b) => a.key.localeCompare(b.key))
        .map((p) => ({
          label: p.key === 'all' ? 'Semua' : p.key,
          income: p.income,
          expense: p.expense,
        }));

      const pdfPayload = {
        mode: expMode,
        periodKey: expPeriodKey,
        periodLabel: expPeriodLabel,
        income: expIncome,
        expense: expExpense,
        receivablesTotal: totalReceivables,
        receivables: receivables.map(({ booking, remaining }) => ({
          booking,
          bookingCode: formatBookingCode(booking),
          remaining,
        })),
        entries: exportEntries.map((row) => ({
          id: row.id,
          date: row.date,
          type: row.type,
          category: row.category,
          description: row.description,
          amount: row.amount,
        })),
        expenseByCategory: expByCat,
        seriesPoints,
        generalLedger: periodLedgerAccounts,
        trialBalance,
        clientLedger,
        statements,
        taxReport,
        selection,
        studio: {
          brandName: siteContent.brandName,
          email: siteContent.footerEmail,
          phone: siteContent.footerPhone,
          address: siteContent.footerAddress,
        },
        formatSettings: printSettings?.finance,
      };

      const pdfResult = isArchiveOnly
        ? generateFinanceReportPdf(pdfPayload)
        : await downloadFinanceReportPdf(pdfPayload);

      if (shouldArchive) {
        try {
          setArchivingFinanceDrive(true);
          const { file, folder } = await archiveBlobToStudioFolder({
            blob: pdfResult.blob,
            fileName: pdfResult.filename,
            folderName: STUDIO_DRIVE_FOLDERS.financialReports,
            mimeType: 'application/pdf',
            userHint: userEmail || 'makeupartistbyagungayu@gmail.com',
          });
          setFinanceDriveNotice({
            ok: true,
            text:
              adminLang === 'en'
                ? `Archived "${file.name}" to Google Drive → ${folder.name}.`
                : `Berhasil diarsipkan "${file.name}" ke Google Drive → ${folder.name}.`,
            webViewLink: file.webViewLink,
          });
        } catch (driveErr) {
          const msg = driveErr instanceof Error ? driveErr.message : String(driveErr);
          setFinanceDriveNotice({
            ok: false,
            text:
              adminLang === 'en'
                ? `Google Drive archive failed: ${msg}`
                : `Gagal arsip ke Google Drive: ${msg}`,
          });
        }
      }
    } catch {
      alert('Gagal membuat PDF laporan keuangan. Silakan coba lagi.');
    } finally {
      setExportingFinancePdf(false);
      setArchivingFinanceDrive(false);
    }
  };

  const filteredBookings = useMemo(() => {
    const list = bookings.filter(
      (b) =>
        b.clientName.toLowerCase().includes(bookingSearch.toLowerCase()) ||
        b.service.toLowerCase().includes(bookingSearch.toLowerCase()) ||
        b.location.toLowerCase().includes(bookingSearch.toLowerCase())
    );
    return [...list].sort((a, b) => {
      const seqA = a.bookingSeq ?? bookingSeqMap.get(a.id) ?? 0;
      const seqB = b.bookingSeq ?? bookingSeqMap.get(b.id) ?? 0;
      if (bookingSort === 'book-asc') return seqA - seqB;
      if (bookingSort === 'book-desc') return seqB - seqA;
      if (bookingSort === 'date-asc') return a.eventDate.localeCompare(b.eventDate);
      if (bookingSort === 'date-desc') return b.eventDate.localeCompare(a.eventDate);
      if (bookingSort === 'name') return a.clientName.localeCompare(b.clientName);
      if (bookingSort === 'price-desc') return b.totalPrice - a.totalPrice;
      return a.status.localeCompare(b.status);
    });
  }, [bookings, bookingSearch, bookingSort, bookingSeqMap]);

  const filteredInventory = inventory.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(invSearch.toLowerCase()) ||
      item.brand.toLowerCase().includes(invSearch.toLowerCase()) ||
      item.category.toLowerCase().includes(invSearch.toLowerCase());
    const matchesRestock = !onlyRestock || item.stock <= 0;
    return matchesSearch && matchesRestock;
  });

  const getStockBadge = (item: InventoryItem) => {
    if (item.stock <= 0) return <span className="badge badge-danger">Habis · Restock</span>;
    return <span className="badge badge-ok">Stok Aman</span>;
  };

  return (
    <div className="admin-shell">
      {/* Compact Mobile PWA Topbar */}
      <header className="mobile-admin-topbar">
        <div className="brand-name" style={{ fontSize: '0.92rem', color: '#f5f5f5', letterSpacing: '0.05em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {siteContent.brandName}
        </div>
        <button
          type="button"
          onClick={onBackToSite}
          aria-label={ui.publicWebsite}
          style={{ color: '#e5e5e5', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.74rem', flexShrink: 0 }}
        >
          <ArrowLeft size={15} /> {ui.publicWebShort}
        </button>
      </header>

      {/* Sidebar (Desktop) */}
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <div className="brand-name" style={{ fontSize: '0.9rem', color: '#f5f5f5', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>
            {siteContent.brandName}
          </div>
          <div className="brand-sub" style={{ color: 'rgba(245,245,245,0.45)' }}>
            {ui.studioMgmtSub}
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Menu studio admin">
          <button
            type="button"
            className={`sidebar-link ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <span className="sidebar-link-left">
              <LayoutDashboard size={17} />
              {labels.overview.navLabel}
            </span>
          </button>

          <button
            type="button"
            className={`sidebar-link ${activeTab === 'bookings' ? 'active' : ''}`}
            onClick={() => setActiveTab('bookings')}
          >
            <span className="sidebar-link-left">
              <Calendar size={17} />
              {labels.bookings.navLabel}
            </span>
          </button>

          <button
            type="button"
            className={`sidebar-link ${activeTab === 'inventory' ? 'active' : ''}`}
            onClick={() => setActiveTab('inventory')}
          >
            <span className="sidebar-link-left">
              <Package size={17} />
              {labels.inventory.navLabel}
            </span>
            {restockItems.length > 0 && (
              <span className="sidebar-count">{restockItems.length}</span>
            )}
          </button>

          <button
            type="button"
            className={`sidebar-link ${activeTab === 'finance' ? 'active' : ''}`}
            onClick={() => setActiveTab('finance')}
          >
            <span className="sidebar-link-left">
              <Wallet size={17} />
              {labels.finance.navLabel}
            </span>
          </button>

          <button
            type="button"
            className={`sidebar-link ${activeTab === 'tasks' ? 'active' : ''}`}
            onClick={() => setActiveTab('tasks')}
          >
            <span className="sidebar-link-left">
              <CheckSquare size={17} />
              {labels.tasks.navLabel}
            </span>
          </button>

          <button
            type="button"
            className={`sidebar-link ${activeTab === 'cms' ? 'active' : ''}`}
            onClick={() => setActiveTab('cms')}
          >
            <span className="sidebar-link-left">
              <FileEdit size={17} />
              {labels.cms.navLabel}
            </span>
          </button>

          <button
            type="button"
            className={`sidebar-link ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            <span className="sidebar-link-left">
              <User size={17} />
              {labels.profile.navLabel}
            </span>
          </button>
        </nav>

        <div style={{ marginTop: 18, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {userEmail && (
            <div
              style={{
                fontSize: '0.68rem',
                color: 'rgba(245,245,245,0.52)',
                padding: '0 10px 4px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={userEmail}
            >
              {userEmail}
            </div>
          )}
          <button type="button" className="sidebar-link" onClick={onBackToSite}>
            <span className="sidebar-link-left">
              <ArrowLeft size={16} />
              {ui.publicWebsite}
            </span>
          </button>
          <button type="button" className="sidebar-link" onClick={onLogout}>
            <span className="sidebar-link-left">
              <LogOut size={16} />
              {ui.signOut}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main">
        {/* Topbar */}
        <div className="admin-topbar">
          <div>
            <h1 className="admin-page-title">{labels[activeTab].pageTitle}</h1>
            <p className="admin-page-sub">{labels[activeTab].pageSubtitle}</p>
          </div>
          <div className="toolbar">
            {musicConfig.enabled && (
              <button
                type="button"
                className={`sound-toggle-btn ${
                  audioState === 'playing' ? 'is-playing' : ''
                }`}
                onClick={() => void ambientAudio.toggle()}
                aria-label={
                  audioState === 'playing'
                    ? adminLang === 'en'
                      ? 'Mute studio music'
                      : 'Matikan musik studio'
                    : adminLang === 'en'
                    ? 'Play studio music'
                    : 'Putar musik studio'
                }
                title={
                  audioState === 'playing'
                    ? adminLang === 'en'
                      ? 'Mute studio music'
                      : 'Matikan musik studio'
                    : adminLang === 'en'
                    ? 'Play studio music'
                    : 'Putar musik studio'
                }
              >
                {audioState === 'playing' ? (
                  <span className="sound-eq" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                ) : (
                  <VolumeX size={14} />
                )}
              </button>
            )}
            <div className="lang-switch" role="group" aria-label={ui.langSwitchAria}>
              <button
                type="button"
                className={`lang-switch-btn ${adminLang === 'id' ? 'is-active' : ''}`}
                aria-pressed={adminLang === 'id'}
                onClick={() => handleSelectAdminLang('id')}
              >
                ID
              </button>
              <button
                type="button"
                className={`lang-switch-btn ${adminLang === 'en' ? 'is-active' : ''}`}
                aria-pressed={adminLang === 'en'}
                onClick={() => handleSelectAdminLang('en')}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              className="btn-outline btn-sm"
              title={`${ui.editDisplay} ${labels[activeTab].navLabel}`}
              onClick={() => openEditLabelsModal(activeTab)}
            >
              <Pencil size={14} />
              {ui.editDisplay}
            </button>
            {activeTab === 'bookings' && (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => {
                  const defaultPkg = siteContent.packages[0];
                  setEditingBkId(null);
                  setNewBk({
                    clientName: '',
                    phone: '',
                    bookingDate: getTodayIso(),
                    eventDate: '2027-01-20',
                    eventTime: '06:00',
                    service: defaultPkg?.name || 'Signature Bridal',
                    location: '',
                    totalPrice: defaultPkg?.price ?? 0,
                    dpPercent: 50,
                    dpPaid: 0,
                    status: 'On Process',
                    lookNotes: '',
                  });
                  setBkModalOpen(true);
                }}
              >
                <Plus size={15} />
                {ui.newBooking}
              </button>
            )}
            {activeTab === 'inventory' && (
              <>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  disabled={exportingInvPdf}
                  onClick={async () => {
                    setExportingInvPdf(true);
                    try {
                      await downloadInventoryReportPdf({
                        items: filteredInventory,
                        totalKitValue: filteredInventory.reduce(
                          (sum, i) => sum + i.stock * i.unitPrice,
                          0
                        ),
                        restockCount: filteredInventory.filter(
                          (i) => i.stock <= 0
                        ).length,
                        estRestockCost: filteredInventory
                          .filter((i) => i.stock <= 0)
                          .reduce(
                            (sum, i) =>
                              sum + Math.max(1, 1 - i.stock) * i.unitPrice,
                            0
                          ),
                        onlyRestock,
                        studio: {
                          brandName: siteContent.brandName,
                          email: siteContent.footerEmail,
                          phone: siteContent.footerPhone,
                          address: siteContent.footerAddress,
                        },
                      });
                    } catch {
                      alert(
                        adminLang === 'en'
                          ? 'Failed to generate inventory PDF. Please try again.'
                          : 'Gagal membuat PDF inventory. Silakan coba lagi.'
                      );
                    } finally {
                      setExportingInvPdf(false);
                    }
                  }}
                >
                  <Printer size={15} />
                  {exportingInvPdf ? ui.creatingPdf : ui.printBtn}
                </button>
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={openAddInventory}
                >
                  <Plus size={15} />
                  {ui.addKitItem}
                </button>
              </>
            )}
          </div>
        </div>

        {/* =====================================================
            TAB: OVERVIEW
           ===================================================== */}
        {activeTab === 'overview' && (
          <>
            <StudioCalendar
              bookings={bookings}
              tasks={studioTasks}
              buildGoogleCalendarUrl={buildGoogleCalendarUrl}
              adminLang={adminLang}
            />

            <div className="overview-digest-grid">
              <div className="digest-card">
                <div className="digest-header">
                  <span className="digest-title">{ui.upcomingBookings}</span>
                  <button
                    type="button"
                    className="digest-link"
                    onClick={() => setActiveTab('bookings')}
                  >
                    {ui.viewAll}
                  </button>
                </div>
                {upcomingBookings.length === 0 ? (
                  <div className="digest-empty">
                    {adminLang === 'en' ? 'No active bookings yet.' : 'Belum ada jadwal booking aktif.'}
                  </div>
                ) : (
                  <div className="digest-list">
                    {upcomingBookings.map((b) => {
                      const isPaidFull = b.dpPaid >= b.totalPrice && b.totalPrice > 0;
                      const hasDp = b.dpPaid > 0 && !isPaidFull;
                      return (
                        <div key={b.id} className="digest-row">
                          <div className="digest-row-main">
                            <div className="digest-row-title">{b.clientName}</div>
                            <div className="digest-row-sub">
                              {b.eventDate} · {b.eventTime} · {b.service}
                            </div>
                          </div>
                          <span
                            className={`badge ${
                              isPaidFull ? 'badge-ok' : hasDp ? 'badge-warn' : 'badge-neutral'
                            }`}
                          >
                            {isPaidFull
                              ? adminLang === 'en'
                                ? 'Paid'
                                : 'Lunas'
                              : hasDp
                              ? 'DP'
                              : adminLang === 'en'
                              ? 'Unpaid'
                              : 'Belum'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="digest-card">
                <div className="digest-header">
                  <span className="digest-title">
                    {ui.lowStockTitle} ({restockItems.length})
                  </span>
                  <button
                    type="button"
                    className="digest-link"
                    onClick={() => setActiveTab('inventory')}
                  >
                    {adminLang === 'en' ? 'Manage' : 'Kelola'}
                  </button>
                </div>
                {restockItems.length === 0 ? (
                  <div className="digest-empty">
                    {inventory.length === 0
                      ? adminLang === 'en'
                        ? 'No inventory records yet.'
                        : 'Belum ada data inventory.'
                      : adminLang === 'en'
                      ? 'All kit stock levels are safe.'
                      : 'Semua stok produk aman.'}
                  </div>
                ) : (
                  <div className="digest-list">
                    {restockItems.slice(0, 3).map((item) => (
                      <div key={item.id} className="digest-row">
                        <div className="digest-row-main">
                          <div className="digest-row-title">
                            {item.brand} {item.name}
                          </div>
                          <div className="digest-row-sub">
                            {adminLang === 'en' ? 'Remaining' : 'Sisa'} {item.stock}/1 {item.unit}
                          </div>
                        </div>
                        <span
                          className={`badge ${item.stock <= 0 ? 'badge-danger' : 'badge-warn'}`}
                        >
                          {item.stock <= 0
                            ? adminLang === 'en'
                              ? 'Out'
                              : 'Habis'
                            : adminLang === 'en'
                            ? 'Low'
                            : 'Menipis'}
                        </span>
                      </div>
                    ))}
                    <div className="digest-kv-row" style={{ paddingTop: 4 }}>
                      <span className="digest-kv-label">
                        {adminLang === 'en' ? 'Est. restock' : 'Estimasi restock'}
                      </span>
                      <span className="digest-kv-value">{formatIDR(estRestockCost)}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="digest-card">
                <div className="digest-header">
                  <span className="digest-title">{ui.financeDigestTitle}</span>
                  <button
                    type="button"
                    className="digest-link"
                    onClick={() => setActiveTab('finance')}
                  >
                    {adminLang === 'en' ? 'Open report' : 'Buka laporan'}
                  </button>
                </div>
                <div className="digest-list">
                  <div className="digest-kv-row">
                    <span className="digest-kv-label">
                      {adminLang === 'en' ? 'Income' : 'Pemasukan'} ({incomeCount})
                    </span>
                    <span className="digest-kv-value" style={{ color: '#2f6b47' }}>
                      {formatIDR(totalIncome)}
                    </span>
                  </div>
                  <div className="digest-kv-row">
                    <span className="digest-kv-label">
                      {adminLang === 'en' ? 'Expenses' : 'Pengeluaran'} ({expenseCount})
                    </span>
                    <span className="digest-kv-value">{formatIDR(totalExpenses)}</span>
                  </div>
                  <div className="digest-kv-row" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8 }}>
                    <span className="digest-kv-label">
                      {adminLang === 'en' ? 'Net Profit (Cash)' : 'Laba Bersih (Kas)'}
                    </span>
                    <span className="digest-kv-value">{formatIDR(totalIncome - totalExpenses)}</span>
                  </div>
                  <div className="digest-kv-row">
                    <span className="digest-kv-label">
                      {adminLang === 'en' ? 'Receivables' : 'Piutang'} ({receivables.length} booking)
                    </span>
                    <span
                      className="digest-kv-value"
                      style={{ color: totalReceivables > 0 ? '#7a5c36' : 'var(--text-primary)' }}
                    >
                      {formatIDR(totalReceivables)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="overview-simple-strip">
              <div className="simple-stat-item">
                <span className="simple-stat-label">{labels.overview.card1Label}</span>
                <span className="simple-stat-value">{formatIDR(totalRevenue)}</span>
                <span className="simple-stat-sub">
                  {bookings.length} {adminLang === 'en' ? 'total clients' : 'total klien'}
                </span>
              </div>

              <div className="simple-stat-item">
                <span className="simple-stat-label">{labels.overview.card2Label}</span>
                <span className="simple-stat-value">{formatIDR(totalDpCollected)}</span>
                <span className="simple-stat-sub">
                  {adminLang === 'en' ? 'Receivables' : 'Piutang'}{' '}
                  {formatIDR(Math.max(0, totalRevenue - totalDpCollected))}
                </span>
              </div>

              <div className="simple-stat-item">
                <span className="simple-stat-label">{labels.overview.card3Label}</span>
                <span className="simple-stat-value">{formatIDR(totalKitValue)}</span>
                <span className="simple-stat-sub">
                  {inventory.length}{' '}
                  {adminLang === 'en' ? 'products & brushes SKUs' : 'SKU produk & kuas'}
                </span>
              </div>
            </div>
          </>
        )}

        {/* =====================================================
            TAB: BOOKINGS
           ===================================================== */}
        {activeTab === 'bookings' && (
          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">{labels.bookings.panelTitle} ({filteredBookings.length})</h2>
              <div className="toolbar">
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => openWaGreetingModal('dp')}
                  title={
                    adminLang === 'en'
                      ? 'Edit WhatsApp greeting template for DP & Settlement invoices'
                      : 'Edit template pesan WA untuk Invoice DP & Pelunasan'
                  }
                >
                  <MessageSquare size={14} />
                  {adminLang === 'en' ? 'WA Greeting' : 'Template Pesan WA'}
                </button>
                <select
                  className="form-select"
                  style={{ padding: '8px 12px', fontSize: '0.8rem', width: 'auto' }}
                  value={bookingSort}
                  onChange={(e) =>
                    setBookingSort(
                      e.target.value as
                        | 'date-asc'
                        | 'date-desc'
                        | 'book-asc'
                        | 'book-desc'
                        | 'name'
                        | 'price-desc'
                        | 'status'
                    )
                  }
                  aria-label={adminLang === 'en' ? 'Sort bookings' : 'Sortir booking'}
                >
                  <option value="book-asc">
                    {adminLang === 'en' ? `Sort: ${ui.sortBookAsc}` : `Sortir: ${ui.sortBookAsc}`}
                  </option>
                  <option value="book-desc">
                    {adminLang === 'en' ? `Sort: ${ui.sortBookDesc}` : `Sortir: ${ui.sortBookDesc}`}
                  </option>
                  <option value="date-asc">
                    {adminLang === 'en' ? `Sort: ${ui.sortDateAsc}` : `Sortir: ${ui.sortDateAsc}`}
                  </option>
                  <option value="date-desc">
                    {adminLang === 'en' ? `Sort: ${ui.sortDateDesc}` : `Sortir: ${ui.sortDateDesc}`}
                  </option>
                  <option value="name">
                    {adminLang === 'en' ? `Sort: ${ui.sortName}` : `Sortir: ${ui.sortName}`}
                  </option>
                  <option value="price-desc">
                    {adminLang === 'en' ? `Sort: ${ui.sortPriceDesc}` : `Sortir: ${ui.sortPriceDesc}`}
                  </option>
                  <option value="status">
                    {adminLang === 'en' ? `Sort: ${ui.sortStatus}` : `Sortir: ${ui.sortStatus}`}
                  </option>
                </select>
                <div className="search-box">
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder={ui.searchBookingPlaceholder}
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="desktop-only-table">
              <table className="data-table" style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ width: '19%', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>
                      {adminLang === 'en' ? 'Client & Schedule' : 'Klien & Jadwal'}
                    </th>
                    <th style={{ width: '16%', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>
                      {adminLang === 'en' ? 'Package & Look' : 'Paket & Look'}
                    </th>
                    <th style={{ width: '41%', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>
                      Payment
                    </th>
                    <th style={{ width: '16%', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>
                      {adminLang === 'en' ? 'Status & D-1' : 'Status & H-1'}
                    </th>
                    <th style={{ width: '8%', textAlign: 'center', padding: '12px 8px' }}>
                      {adminLang === 'en' ? 'Action' : 'Aksi'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map((b) => {
                    const bookingCode = formatBookingCode(b);
                    const { dpPercent, settlementPercent, dpAmount, settlementAmount } =
                      getBookingPaymentBreakdown(b);
                    return (
                    <tr key={b.id}>
                      <td style={{ wordBreak: 'break-word', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>
                        <div style={{ fontSize: '0.67rem', fontWeight: 700, color: 'var(--accent-gold-dark)', letterSpacing: '0.03em', marginBottom: 2 }}>
                          {bookingCode}
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{b.clientName}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          {b.eventDate} · {b.eventTime} WIB
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                          {b.phone ? (
                            <a
                              href={`https://wa.me/${(() => {
                                const d = b.phone.replace(/\D/g, '');
                                return d.startsWith('0') ? `62${d.slice(1)}` : d;
                              })()}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Chat klien via WhatsApp"
                              style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: '2px' }}
                            >
                              {b.phone}
                            </a>
                          ) : (
                            '-'
                          )}
                        </div>
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                          {b.location ? (
                            <a
                              href={
                                /^https?:\/\//i.test(b.location.trim())
                                  ? b.location.trim()
                                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.location.trim())}`
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka lokasi di Google Maps"
                              style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: '2px' }}
                            >
                              {b.location}
                            </a>
                          ) : (
                            '-'
                          )}
                        </div>
                      </td>
                      <td style={{ wordBreak: 'break-word', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>
                        <div style={{ fontWeight: 500, fontSize: '0.81rem' }}>{b.service}</div>
                        {b.lookNotes && (
                          <div style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                            {b.lookNotes}
                          </div>
                        )}
                      </td>
                      <td style={{ borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.82rem', marginBottom: 6 }}>
                          Total: {formatIDR(b.totalPrice)}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, flexWrap: 'nowrap', fontSize: '0.71rem' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', overflow: 'hidden' }}>
                                <span style={{ color: 'var(--text-muted)' }}>DP</span>
                                <select
                                  className="form-select"
                                  aria-label={`Persentase DP ${b.clientName}`}
                                  value={dpPercent}
                                  disabled={b.dpPosted}
                                  onChange={(e) => {
                                    const nextPct = Number(e.target.value);
                                    onUpdateBooking(b.id, { dpPercent: nextPct });
                                  }}
                                  style={{
                                    padding: '1px 14px 1px 4px',
                                    fontSize: '0.64rem',
                                    width: 'auto',
                                    minWidth: 0,
                                    height: 21,
                                    borderRadius: 5,
                                    fontWeight: 600,
                                    background: 'var(--bg-surface)',
                                    color: 'var(--text-primary)',
                                    border: '1px solid var(--border-subtle)',
                                  }}
                                >
                                  {DP_PERCENT_OPTIONS.map((pct) => (
                                    <option key={pct} value={pct}>
                                      {pct}%
                                    </option>
                                  ))}
                                </select>
                                <strong>{formatIDR(dpAmount)}</strong>
                              </span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                                <select
                                  className="form-select"
                                  aria-label={`Status DP ${b.clientName}`}
                                  value={b.dpLunas || b.dpPosted ? 'lunas' : 'belum'}
                                  disabled={b.dpPosted}
                                  onChange={(e) => {
                                    onUpdateBooking(b.id, {
                                      dpLunas: e.target.value === 'lunas',
                                    });
                                  }}
                                  style={{
                                    padding: '2px 16px 2px 5px',
                                    fontSize: '0.66rem',
                                    width: 'auto',
                                    minWidth: 0,
                                    height: 23,
                                    borderRadius: 6,
                                    fontWeight: 600,
                                    background: b.dpLunas || b.dpPosted ? '#EAF4EE' : '#F5EFE6',
                                    color: b.dpLunas || b.dpPosted ? '#245A3A' : '#7A5C36',
                                    border: `1px solid ${b.dpLunas || b.dpPosted ? '#BFD8C8' : '#E0D3BE'}`,
                                  }}
                                >
                                  <option value="belum">{adminLang === 'en' ? 'Unpaid' : 'Belum'}</option>
                                  <option value="lunas">{adminLang === 'en' ? 'Paid' : 'Lunas'}</option>
                                </select>
                                <button
                                  type="button"
                                  className={b.dpPosted || !(b.dpLunas || b.dpPosted) ? 'btn-outline btn-sm' : 'btn-gold btn-sm'}
                                  style={{
                                    padding: '2px 6px',
                                    fontSize: '0.64rem',
                                    height: 23,
                                    whiteSpace: 'nowrap',
                                    opacity: b.dpPosted || !(b.dpLunas || b.dpPosted) ? 0.6 : 1,
                                  }}
                                  disabled={b.dpPosted || !(b.dpLunas || b.dpPosted)}
                                  title={
                                    b.dpPosted
                                      ? adminLang === 'en'
                                        ? 'Already posted to Finance'
                                        : 'Sudah diposting ke Keuangan'
                                      : b.dpLunas
                                      ? adminLang === 'en'
                                        ? 'Post DP to Finance'
                                        : 'Posting DP ke Keuangan'
                                      : adminLang === 'en'
                                      ? 'Change DP status to Paid first'
                                      : 'Ubah status DP ke Lunas dulu'
                                  }
                                  onClick={() => onPostPayment(b.id, 'dp', b.dpPaidDate || getTodayIso())}
                                >
                                  {b.dpPosted ? (adminLang === 'en' ? 'Posted ✓' : 'Terposting ✓') : adminLang === 'en' ? 'Post' : 'Posting'}
                                </button>
                                <button
                                  type="button"
                                  className="btn-outline btn-sm"
                                  title={adminLang === 'en' ? 'Print 50% DP Invoice' : 'Cetak Invoice DP 50%'}
                                  style={{ padding: '2px 6px', fontSize: '0.64rem', height: 23, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                  onClick={() => handlePrintInvoice(b, 'dp')}
                                >
                                  <Printer size={11} /> Inv
                                </button>
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5, fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <span>{adminLang === 'en' ? 'DP Paid Date:' : 'Tgl bayar DP:'}</span>
                                <input
                                  type="date"
                                  aria-label={`Tanggal bayar DP ${b.clientName}`}
                                  value={b.dpPaidDate || ''}
                                  onChange={(e) => onUpdateBooking(b.id, { dpPaidDate: e.target.value })}
                                  style={{
                                    fontSize: '0.65rem',
                                    padding: '1px 5px',
                                    height: 20,
                                    borderRadius: 5,
                                    border: '1px solid var(--border-subtle)',
                                    background: 'var(--bg-surface)',
                                    color: 'var(--text-primary)',
                                  }}
                                />
                              </span>
                              {(b.dpLunas || b.dpPosted) && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    title={adminLang === 'en' ? 'Copy / Edit DP WhatsApp message for this client' : 'Salin / Edit pesan WA DP untuk klien ini'}
                                    style={{ padding: '1px 6px', fontSize: '0.62rem', height: 20, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                    onClick={() => openClientWaMessageModal(b, bookingCode, 'dp', studioInfo)}
                                  >
                                    <Copy size={10} /> {adminLang === 'en' ? 'Copy WA' : 'Salin WA'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-gold btn-sm"
                                    title={adminLang === 'en' ? 'Send DP Invoice PDF to Client WhatsApp' : 'Kirim PDF Invoice DP ke WhatsApp Klien'}
                                    style={{ padding: '1px 6px', fontSize: '0.62rem', height: 20, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                    onClick={() => sendInvoicePdfToWhatsApp(b, bookingCode, 'dp', studioInfo)}
                                  >
                                    <Send size={10} /> WA
                                  </button>
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, flexWrap: 'nowrap', fontSize: '0.71rem' }}>
                              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                <span style={{ color: 'var(--text-muted)' }}>
                                  {adminLang === 'en'
                                    ? `Settlement ${settlementPercent}%:`
                                    : `Pelunasan ${settlementPercent}%:`}
                                </span>{' '}
                                <strong>{formatIDR(settlementAmount)}</strong>
                              </span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                                <select
                                  className="form-select"
                                  aria-label={`Status Pelunasan ${b.clientName}`}
                                  value={b.settlementLunas || b.settlementPosted ? 'lunas' : 'belum'}
                                  disabled={b.settlementPosted}
                                  onChange={(e) => {
                                    onUpdateBooking(b.id, {
                                      settlementLunas: e.target.value === 'lunas',
                                    });
                                  }}
                                  style={{
                                    padding: '2px 16px 2px 5px',
                                    fontSize: '0.66rem',
                                    width: 'auto',
                                    minWidth: 0,
                                    height: 23,
                                    borderRadius: 6,
                                    fontWeight: 600,
                                    background: b.settlementLunas || b.settlementPosted ? '#EAF4EE' : '#F5EFE6',
                                    color: b.settlementLunas || b.settlementPosted ? '#245A3A' : '#7A5C36',
                                    border: `1px solid ${b.settlementLunas || b.settlementPosted ? '#BFD8C8' : '#E0D3BE'}`,
                                  }}
                                >
                                  <option value="belum">{adminLang === 'en' ? 'Unpaid' : 'Belum'}</option>
                                  <option value="lunas">{adminLang === 'en' ? 'Paid' : 'Lunas'}</option>
                                </select>
                                <button
                                  type="button"
                                  className={b.settlementPosted || !(b.settlementLunas || b.settlementPosted) ? 'btn-outline btn-sm' : 'btn-gold btn-sm'}
                                  style={{
                                    padding: '2px 6px',
                                    fontSize: '0.64rem',
                                    height: 23,
                                    whiteSpace: 'nowrap',
                                    opacity: b.settlementPosted || !(b.settlementLunas || b.settlementPosted) ? 0.6 : 1,
                                  }}
                                  disabled={b.settlementPosted || !(b.settlementLunas || b.settlementPosted)}
                                  title={
                                    b.settlementPosted
                                      ? adminLang === 'en'
                                        ? 'Already posted to Finance'
                                        : 'Sudah diposting ke Keuangan'
                                      : b.settlementLunas
                                      ? adminLang === 'en'
                                        ? 'Post Settlement to Finance'
                                        : 'Posting Pelunasan ke Keuangan'
                                      : adminLang === 'en'
                                      ? 'Change Settlement status to Paid first'
                                      : 'Ubah status Pelunasan ke Lunas dulu'
                                  }
                                  onClick={() => onPostPayment(b.id, 'settlement', b.settlementPaidDate || getTodayIso())}
                                >
                                  {b.settlementPosted ? (adminLang === 'en' ? 'Posted ✓' : 'Terposting ✓') : adminLang === 'en' ? 'Post' : 'Posting'}
                                </button>
                                <button
                                  type="button"
                                  className="btn-outline btn-sm"
                                  title={adminLang === 'en' ? 'Print 50% Settlement Invoice' : 'Cetak Invoice Pelunasan 50%'}
                                  style={{ padding: '2px 6px', fontSize: '0.64rem', height: 23, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                  onClick={() => handlePrintInvoice(b, 'settlement')}
                                >
                                  <Printer size={11} /> Inv
                                </button>
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5, fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <span>{adminLang === 'en' ? 'Settlement Date:' : 'Tgl bayar Lunas:'}</span>
                                <input
                                  type="date"
                                  aria-label={`Tanggal bayar Pelunasan ${b.clientName}`}
                                  value={b.settlementPaidDate || ''}
                                  onChange={(e) => onUpdateBooking(b.id, { settlementPaidDate: e.target.value })}
                                  style={{
                                    fontSize: '0.65rem',
                                    padding: '1px 5px',
                                    height: 20,
                                    borderRadius: 5,
                                    border: '1px solid var(--border-subtle)',
                                    background: 'var(--bg-surface)',
                                    color: 'var(--text-primary)',
                                  }}
                                />
                              </span>
                              {(b.settlementLunas || b.settlementPosted) && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    title={adminLang === 'en' ? 'Copy / Edit Settlement WhatsApp message for this client' : 'Salin / Edit pesan WA Pelunasan untuk klien ini'}
                                    style={{ padding: '1px 6px', fontSize: '0.62rem', height: 20, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                    onClick={() => openClientWaMessageModal(b, bookingCode, 'settlement', studioInfo)}
                                  >
                                    <Copy size={10} /> {adminLang === 'en' ? 'Copy WA' : 'Salin WA'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-gold btn-sm"
                                    title={adminLang === 'en' ? 'Send Settlement Invoice PDF to Client WhatsApp' : 'Kirim PDF Invoice Pelunasan ke WhatsApp Klien'}
                                    style={{ padding: '1px 6px', fontSize: '0.62rem', height: 20, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                    onClick={() => sendInvoicePdfToWhatsApp(b, bookingCode, 'settlement', studioInfo)}
                                  >
                                    <Send size={10} /> WA
                                  </button>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
                          <select
                            className="form-select"
                            style={{ padding: '5px 8px', fontSize: '0.74rem', width: '100%' }}
                            value={b.status}
                            onChange={(e) =>
                              onUpdateBookingStatus(
                                b.id,
                                e.target.value as BookingItem['status']
                              )
                            }
                          >
                            <option value="On Process">On Process</option>
                            <option value="Selesai">{adminLang === 'en' ? 'Completed' : 'Selesai'}</option>
                          </select>
                          <button
                            type="button"
                            className={`badge ${b.reminderSent ? 'badge-ok' : 'badge-neutral'}`}
                            style={{ fontSize: '0.69rem', padding: '4px 8px', whiteSpace: 'nowrap' }}
                            onClick={() => onToggleReminder(b.id)}
                          >
                            {b.reminderSent
                              ? adminLang === 'en'
                                ? 'D-1 Sent'
                                : 'H-1 Terkirim'
                              : adminLang === 'en'
                              ? 'Send D-1'
                              : 'Kirim H-1'}
                          </button>
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', padding: '12px 8px' }}>
                        <div className="action-menu-wrap">
                          <button
                            type="button"
                            className={`action-trigger ${openMenuId === b.id ? 'open' : ''}`}
                            onClick={() =>
                              setOpenMenuId(openMenuId === b.id ? null : b.id)
                            }
                            aria-label="Menu aksi booking"
                          >
                            <MoreVertical size={16} />
                          </button>
                          {openMenuId === b.id && (
                            <div className="action-popover">
                              <a
                                href={buildGoogleCalendarUrl(b)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="action-popover-item"
                                onClick={() => setOpenMenuId(null)}
                              >
                                <Calendar size={14} /> Tambah ke Google Calendar
                              </a>
                              <button
                                type="button"
                                className="action-popover-item"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setEditingBkId(b.id);
                                  setNewBk({
                                    clientName: b.clientName,
                                    phone: b.phone,
                                    bookingDate: b.bookingDate || getTodayIso(),
                                    eventDate: b.eventDate,
                                    eventTime: b.eventTime,
                                    service: b.service,
                                    location: b.location,
                                    totalPrice: b.totalPrice,
                                    dpPercent: b.dpPercent ?? 50,
                                    dpPaid: b.dpPaid,
                                    status: b.status,
                                    lookNotes: b.lookNotes,
                                  });
                                  setBkModalOpen(true);
                                }}
                              >
                                <Pencil size={14} /> Edit Booking
                              </button>
                              <button
                                type="button"
                                className="action-popover-item danger"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  if (
                                    window.confirm(
                                      `Hapus jadwal booking "${b.clientName}"?`
                                    )
                                  ) {
                                    onDeleteBooking(b.id);
                                  }
                                }}
                              >
                                <Trash2 size={14} /> Hapus Booking
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile / iPhone Booking Cards (Zero Horizontal Scroll) */}
            <div className="mobile-bk-list">
              {filteredBookings.map((b) => {
                const bookingCode = formatBookingCode(b);
                const { dpPercent, settlementPercent, dpAmount, settlementAmount } =
                  getBookingPaymentBreakdown(b);
                return (
                <div key={b.id} className="bk-card">
                  <div className="bk-card-top">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.69rem', fontWeight: 700, color: 'var(--accent-gold-dark)', letterSpacing: '0.03em', marginBottom: 2 }}>
                        {bookingCode}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 2 }}>
                        {b.eventDate} · {b.eventTime} WIB
                      </div>
                      <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)' }}>
                        {b.clientName}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2, display: 'flex', flexWrap: 'wrap', gap: '4px 6px', alignItems: 'center' }}>
                        {b.phone && (
                          <a
                            href={`https://wa.me/${(() => {
                              const d = b.phone.replace(/\D/g, '');
                              return d.startsWith('0') ? `62${d.slice(1)}` : d;
                            })()}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: '2px' }}
                          >
                            {b.phone}
                          </a>
                        )}
                        {b.phone && b.location && <span>·</span>}
                        {b.location && (
                          <a
                            href={
                              /^https?:\/\//i.test(b.location.trim())
                                ? b.location.trim()
                                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.location.trim())}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: '2px' }}
                          >
                            {b.location}
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="action-menu-wrap">
                      <button
                        type="button"
                        className={`action-trigger ${openMenuId === b.id ? 'open' : ''}`}
                        onClick={() =>
                          setOpenMenuId(openMenuId === b.id ? null : b.id)
                        }
                        aria-label="Menu aksi booking"
                      >
                        <MoreVertical size={17} />
                      </button>
                      {openMenuId === b.id && (
                        <div className="action-popover">
                          <a
                            href={buildGoogleCalendarUrl(b)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="action-popover-item"
                            onClick={() => setOpenMenuId(null)}
                          >
                            <Calendar size={14} /> Tambah ke Google Calendar
                          </a>
                          <button
                            type="button"
                            className="action-popover-item"
                            onClick={() => {
                              setOpenMenuId(null);
                              setEditingBkId(b.id);
                              setNewBk({
                                clientName: b.clientName,
                                phone: b.phone,
                                bookingDate: b.bookingDate || getTodayIso(),
                                eventDate: b.eventDate,
                                eventTime: b.eventTime,
                                service: b.service,
                                location: b.location,
                                totalPrice: b.totalPrice,
                                dpPercent: b.dpPercent ?? 50,
                                dpPaid: b.dpPaid,
                                status: b.status,
                                lookNotes: b.lookNotes,
                              });
                              setBkModalOpen(true);
                            }}
                          >
                            <Pencil size={14} /> Edit Booking
                          </button>
                          <button
                            type="button"
                            className="action-popover-item danger"
                            onClick={() => {
                              setOpenMenuId(null);
                              if (window.confirm(`Hapus jadwal booking "${b.clientName}"?`)) {
                                onDeleteBooking(b.id);
                              }
                            }}
                          >
                            <Trash2 size={14} /> Hapus Booking
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="badge badge-gold">{b.service}</span>
                    {b.lookNotes && (
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 6 }}>
                        {b.lookNotes}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                    <div>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem', display: 'block' }}>Total</span>
                      <strong>{formatIDR(b.totalPrice)}</strong>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem', display: 'block' }}>DP Masuk</span>
                      <strong>{formatIDR(b.dpPaid)}</strong>
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', fontSize: '0.78rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <span style={{ color: 'var(--text-muted)' }}>DP</span>
                          <select
                            className="form-select"
                            aria-label={`Persentase DP ${b.clientName}`}
                            value={dpPercent}
                            disabled={b.dpPosted}
                            onChange={(e) => {
                              const nextPct = Number(e.target.value);
                              onUpdateBooking(b.id, { dpPercent: nextPct });
                            }}
                            style={{
                              padding: '1px 16px 1px 5px',
                              fontSize: '0.7rem',
                              width: 'auto',
                              minWidth: 0,
                              height: 24,
                              borderRadius: 6,
                              fontWeight: 600,
                              background: 'var(--bg-surface)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            {DP_PERCENT_OPTIONS.map((pct) => (
                              <option key={pct} value={pct}>
                                {pct}%
                              </option>
                            ))}
                          </select>
                          <strong>{formatIDR(dpAmount)}</strong>
                        </span>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <select
                            className="form-select"
                            aria-label={`Status DP ${b.clientName}`}
                            value={b.dpLunas || b.dpPosted ? 'lunas' : 'belum'}
                            disabled={b.dpPosted}
                            onChange={(e) => {
                              onUpdateBooking(b.id, {
                                dpLunas: e.target.value === 'lunas',
                              });
                            }}
                            style={{
                              padding: '2px 18px 2px 6px',
                              fontSize: '0.7rem',
                              width: 'auto',
                              minWidth: 0,
                              height: 26,
                              borderRadius: 6,
                              fontWeight: 600,
                              background: b.dpLunas || b.dpPosted ? '#EAF4EE' : '#F5EFE6',
                              color: b.dpLunas || b.dpPosted ? '#245A3A' : '#7A5C36',
                              border: `1px solid ${b.dpLunas || b.dpPosted ? '#BFD8C8' : '#E0D3BE'}`,
                            }}
                          >
                            <option value="belum">{adminLang === 'en' ? 'Unpaid' : 'Belum'}</option>
                            <option value="lunas">{adminLang === 'en' ? 'Paid' : 'Lunas'}</option>
                          </select>
                          <button
                            type="button"
                            className={b.dpPosted || !(b.dpLunas || b.dpPosted) ? 'btn-outline btn-sm' : 'btn-gold btn-sm'}
                            style={{
                              padding: '4px 8px',
                              fontSize: '0.7rem',
                              height: 26,
                              opacity: b.dpPosted || !(b.dpLunas || b.dpPosted) ? 0.6 : 1,
                            }}
                            disabled={b.dpPosted || !(b.dpLunas || b.dpPosted)}
                            onClick={() => onPostPayment(b.id, 'dp', b.dpPaidDate || getTodayIso())}
                          >
                            {b.dpPosted ? (adminLang === 'en' ? 'Posted ✓' : 'Terposting ✓') : adminLang === 'en' ? 'Post' : 'Posting'}
                          </button>
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                            onClick={() => handlePrintInvoice(b, 'dp')}
                          >
                            <Printer size={12} /> Inv
                          </button>
                          {(b.dpLunas || b.dpPosted) && (
                            <>
                              <button
                                type="button"
                                className="btn-outline btn-sm"
                                title={adminLang === 'en' ? 'Copy / Edit DP WhatsApp message for this client' : 'Salin / Edit pesan WA DP untuk klien ini'}
                                style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                onClick={() => openClientWaMessageModal(b, bookingCode, 'dp', studioInfo)}
                              >
                                <Copy size={11} /> {adminLang === 'en' ? 'Copy' : 'Salin'}
                              </button>
                              <button
                                type="button"
                                className="btn-gold btn-sm"
                                title={adminLang === 'en' ? 'Send DP Invoice PDF to Client WhatsApp' : 'Kirim PDF Invoice DP ke WhatsApp Klien'}
                                style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                onClick={() => sendInvoicePdfToWhatsApp(b, bookingCode, 'dp', studioInfo)}
                              >
                                <Send size={11} /> WA
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        <span>{adminLang === 'en' ? 'DP Paid Date:' : 'Tgl bayar DP:'}</span>
                        <input
                          type="date"
                          value={b.dpPaidDate || ''}
                          onChange={(e) => onUpdateBooking(b.id, { dpPaidDate: e.target.value })}
                          style={{
                            fontSize: '0.72rem',
                            padding: '2px 6px',
                            borderRadius: 6,
                            border: '1px solid var(--border-subtle)',
                            background: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', fontSize: '0.78rem' }}>
                        <span>
                          <span style={{ color: 'var(--text-muted)', marginRight: 4 }}>
                            {adminLang === 'en'
                              ? `Settlement ${settlementPercent}%:`
                              : `Pelunasan ${settlementPercent}%:`}
                          </span>
                          <strong>{formatIDR(settlementAmount)}</strong>
                        </span>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <select
                            className="form-select"
                            aria-label={`Status Pelunasan ${b.clientName}`}
                            value={b.settlementLunas || b.settlementPosted ? 'lunas' : 'belum'}
                            disabled={b.settlementPosted}
                            onChange={(e) => {
                              onUpdateBooking(b.id, {
                                settlementLunas: e.target.value === 'lunas',
                              });
                            }}
                            style={{
                              padding: '2px 18px 2px 6px',
                              fontSize: '0.7rem',
                              width: 'auto',
                              minWidth: 0,
                              height: 26,
                              borderRadius: 6,
                              fontWeight: 600,
                              background: b.settlementLunas || b.settlementPosted ? '#EAF4EE' : '#F5EFE6',
                              color: b.settlementLunas || b.settlementPosted ? '#245A3A' : '#7A5C36',
                              border: `1px solid ${b.settlementLunas || b.settlementPosted ? '#BFD8C8' : '#E0D3BE'}`,
                            }}
                          >
                            <option value="belum">{adminLang === 'en' ? 'Unpaid' : 'Belum'}</option>
                            <option value="lunas">{adminLang === 'en' ? 'Paid' : 'Lunas'}</option>
                          </select>
                          <button
                            type="button"
                            className={b.settlementPosted || !(b.settlementLunas || b.settlementPosted) ? 'btn-outline btn-sm' : 'btn-gold btn-sm'}
                            style={{
                              padding: '4px 8px',
                              fontSize: '0.7rem',
                              height: 26,
                              opacity: b.settlementPosted || !(b.settlementLunas || b.settlementPosted) ? 0.6 : 1,
                            }}
                            disabled={b.settlementPosted || !(b.settlementLunas || b.settlementPosted)}
                            onClick={() => onPostPayment(b.id, 'settlement', b.settlementPaidDate || getTodayIso())}
                          >
                            {b.settlementPosted ? (adminLang === 'en' ? 'Posted ✓' : 'Terposting ✓') : adminLang === 'en' ? 'Post' : 'Posting'}
                          </button>
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                            onClick={() => handlePrintInvoice(b, 'settlement')}
                          >
                            <Printer size={12} /> Inv
                          </button>
                          {(b.settlementLunas || b.settlementPosted) && (
                            <>
                              <button
                                type="button"
                                className="btn-outline btn-sm"
                                title={adminLang === 'en' ? 'Copy / Edit Settlement WhatsApp message for this client' : 'Salin / Edit pesan WA Pelunasan untuk klien ini'}
                                style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                onClick={() => openClientWaMessageModal(b, bookingCode, 'settlement', studioInfo)}
                              >
                                <Copy size={11} /> {adminLang === 'en' ? 'Copy' : 'Salin'}
                              </button>
                              <button
                                type="button"
                                className="btn-gold btn-sm"
                                title={adminLang === 'en' ? 'Send Settlement Invoice PDF to Client WhatsApp' : 'Kirim PDF Invoice Pelunasan ke WhatsApp Klien'}
                                style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                onClick={() => sendInvoicePdfToWhatsApp(b, bookingCode, 'settlement', studioInfo)}
                              >
                                <Send size={11} /> WA
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        <span>{adminLang === 'en' ? 'Settlement Date:' : 'Tgl bayar Lunas:'}</span>
                        <input
                          type="date"
                          value={b.settlementPaidDate || ''}
                          onChange={(e) => onUpdateBooking(b.id, { settlementPaidDate: e.target.value })}
                          style={{
                            fontSize: '0.72rem',
                            padding: '2px 6px',
                            borderRadius: 6,
                            border: '1px solid var(--border-subtle)',
                            background: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bk-card-controls">
                    <select
                      className="form-select"
                      style={{ padding: '6px 10px', fontSize: '0.76rem', width: 'auto', flex: 1 }}
                      value={b.status}
                      onChange={(e) =>
                        onUpdateBookingStatus(b.id, e.target.value as BookingItem['status'])
                      }
                    >
                      <option value="On Process">On Process</option>
                      <option value="Selesai">{adminLang === 'en' ? 'Completed' : 'Selesai'}</option>
                    </select>
                    <button
                      type="button"
                      className={`badge ${b.reminderSent ? 'badge-ok' : 'badge-neutral'}`}
                      style={{ padding: '7px 11px' }}
                      onClick={() => onToggleReminder(b.id)}
                    >
                      {b.reminderSent
                        ? adminLang === 'en'
                          ? 'D-1 Sent'
                          : 'H-1 Terkirim'
                        : adminLang === 'en'
                        ? 'Send D-1'
                        : 'Kirim H-1'}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =====================================================
            TAB: INVENTORY
           ===================================================== */}
        {activeTab === 'inventory' && (
          <>
            <div className="kpi-grid-3">
              <div className="kpi-card">
                <div className="kpi-label">{labels.inventory.card1Label}</div>
                <div className="kpi-value">{formatIDR(totalKitValue)}</div>
                <div className="kpi-hint">
                  {adminLang === 'en'
                    ? 'Based on stock × unit price'
                    : 'Berdasarkan stok × harga satuan'}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">{labels.inventory.card2Label}</div>
                <div className="kpi-value" style={{ color: 'var(--status-danger)' }}>
                  {restockItems.length} {adminLang === 'en' ? 'Products' : 'Produk'}
                </div>
                <div className="kpi-hint">
                  {adminLang === 'en'
                    ? 'At or below minimum threshold'
                    : 'Di bawah atau sama dengan batas minimum'}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">{labels.inventory.card3Label}</div>
                <div className="kpi-value">{formatIDR(estRestockCost)}</div>
                <div className="kpi-hint">
                  {adminLang === 'en'
                    ? 'To restore stock to safe levels'
                    : 'Untuk mengembalikan stok ke level aman'}
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">
                  {labels.inventory.panelTitle} ({filteredInventory.length})
                </h2>
                <div className="toolbar">
                  <button
                    type="button"
                    className={`filter-btn ${onlyRestock ? 'active' : ''}`}
                    onClick={() => setOnlyRestock(!onlyRestock)}
                  >
                    {onlyRestock
                      ? adminLang === 'en'
                        ? 'Show All'
                        : 'Tampilkan Semua'
                      : adminLang === 'en'
                      ? 'Needs Restock Only'
                      : 'Hanya Perlu Restock'}
                  </button>
                  <div className="search-box">
                    <Search size={15} />
                    <input
                      type="text"
                      placeholder={ui.searchInventoryPlaceholder}
                      value={invSearch}
                      onChange={(e) => setInvSearch(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="desktop-only-table" style={{ width: '100%' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 44 }}>No</th>
                      <th>{adminLang === 'en' ? 'Product & Brand' : 'Produk & Brand'}</th>
                      <th>{adminLang === 'en' ? 'Category & Type' : 'Kategori & Jenis'}</th>
                      <th>{adminLang === 'en' ? 'Purchase Price' : 'Harga Beli'}</th>
                      <th>{adminLang === 'en' ? 'Stock & Status' : 'Stok & Status'}</th>
                      <th style={{ width: 64, textAlign: 'right' }}>
                        {adminLang === 'en' ? 'Action' : 'Aksi'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInventory.map((item, idx) => (
                      <tr key={item.id}>
                        <td style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                          {idx + 1}
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            style={{ textAlign: 'left', display: 'block', width: '100%' }}
                          >
                            <div style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                              {item.brand}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                              {item.name}
                              {item.shade ? ` · ${item.shade}` : ''}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>
                              {item.brandCountry || '—'}
                              {item.expiryDate ? ` · Exp: ${item.expiryDate}` : ''}
                            </div>
                          </button>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-start' }}>
                            <span className="badge badge-gold">{item.category}</span>
                            <span className="badge badge-neutral">
                              {item.productType || 'Lainnya'}
                            </span>
                          </div>
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                          {formatIDR(item.unitPrice)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-start' }}>
                            <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                              {item.stock} <span style={{ fontWeight: 400, fontSize: '0.76rem', color: 'var(--text-muted)' }}>{item.unit}</span>
                            </div>
                            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: -3 }}>
                              Min: 1 {item.unit}
                            </div>
                            {getStockBadge(item)}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div className="action-menu-wrap">
                            <button
                              type="button"
                              className={`action-trigger ${openMenuId === item.id ? 'open' : ''}`}
                              onClick={() =>
                                setOpenMenuId(openMenuId === item.id ? null : item.id)
                              }
                              aria-label="Menu aksi"
                            >
                              <MoreVertical size={16} />
                            </button>

                            {openMenuId === item.id && (
                              <div className="action-popover">
                                <button
                                  type="button"
                                  className="action-popover-item"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDetailItem(item);
                                  }}
                                >
                                  <Eye size={14} /> Detail Lengkap
                                </button>
                                <button
                                  type="button"
                                  className="action-popover-item"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    openHistoryModal(item);
                                  }}
                                >
                                  <History size={14} /> History Restock ({item.restockHistory?.length || 0})
                                </button>
                                <button
                                  type="button"
                                  className="action-popover-item"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    openEditInventory(item);
                                  }}
                                >
                                  <Pencil size={14} /> Edit Produk
                                </button>
                                <button
                                  type="button"
                                  className="action-popover-item danger"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    if (
                                      window.confirm(
                                        `Hapus "${item.brand} ${item.name}" dari inventory?`
                                      )
                                    ) {
                                      onDeleteInventory(item.id);
                                    }
                                  }}
                                >
                                  <Trash2 size={14} /> Hapus Item
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredInventory.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          style={{
                            textAlign: 'center',
                            padding: '32px 16px',
                            color: 'var(--text-muted)',
                            fontSize: '0.86rem',
                          }}
                        >
                          Belum ada data inventory. Tambahkan lewat{' '}
                          <strong>Keuangan → Entri Jurnal</strong> atau tombol{' '}
                          <strong>Tambah Item Kit</strong>.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile / iPhone Card View (Zero Clipping) */}
              <div className="mobile-inv-list">
                {filteredInventory.length === 0 && (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '28px 16px',
                      color: 'var(--text-muted)',
                      fontSize: '0.84rem',
                      background: 'var(--bg-ivory)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    Belum ada data inventory. Tambahkan lewat{' '}
                    <strong>Keuangan → Entri Jurnal</strong> atau tombol{' '}
                    <strong>Tambah Item Kit</strong>.
                  </div>
                )}
                {filteredInventory.map((item, idx) => (
                  <div key={item.id} className="inv-card">
                    <div className="inv-card-top">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        style={{ textAlign: 'left', flex: 1, minWidth: 0 }}
                      >
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 2 }}>
                          #{idx + 1} · {item.brandCountry || '—'}
                          {item.expiryDate ? ` · Exp: ${item.expiryDate}` : ''}
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)' }}>
                          {item.brand}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                          {item.name}
                          {item.shade ? ` · ${item.shade}` : ''}
                        </div>
                      </button>

                      <div className="action-menu-wrap">
                        <button
                          type="button"
                          className={`action-trigger ${openMenuId === item.id ? 'open' : ''}`}
                          onClick={() =>
                            setOpenMenuId(openMenuId === item.id ? null : item.id)
                          }
                          aria-label="Menu aksi"
                        >
                          <MoreVertical size={17} />
                        </button>

                        {openMenuId === item.id && (
                          <div className="action-popover">
                            <button
                              type="button"
                              className="action-popover-item"
                              onClick={() => {
                                setOpenMenuId(null);
                                setDetailItem(item);
                              }}
                            >
                              <Eye size={14} /> Detail Lengkap
                            </button>
                            <button
                              type="button"
                              className="action-popover-item"
                              onClick={() => {
                                setOpenMenuId(null);
                                openHistoryModal(item);
                              }}
                            >
                              <History size={14} /> History Restock ({item.restockHistory?.length || 0})
                            </button>
                            <button
                              type="button"
                              className="action-popover-item"
                              onClick={() => {
                                setOpenMenuId(null);
                                openEditInventory(item);
                              }}
                            >
                              <Pencil size={14} /> Edit Produk
                            </button>
                            <button
                              type="button"
                              className="action-popover-item danger"
                              onClick={() => {
                                setOpenMenuId(null);
                                if (
                                  window.confirm(
                                    `Hapus "${item.brand} ${item.name}" dari inventory?`
                                  )
                                ) {
                                  onDeleteInventory(item.id);
                                }
                              }}
                            >
                              <Trash2 size={14} /> Hapus Item
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="inv-card-badges">
                      <span className="badge badge-gold">{item.category}</span>
                      <span className="badge badge-neutral">{item.productType || 'Lainnya'}</span>
                      {getStockBadge(item)}
                    </div>

                    <div className="inv-card-bottom">
                      <div>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                          Harga Beli
                        </span>
                        <strong style={{ fontSize: '0.94rem' }}>{formatIDR(item.unitPrice)}</strong>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                          Stok (Min: 1)
                        </span>
                        <strong style={{ fontSize: '0.94rem' }}>
                          {item.stock} {item.unit}
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* =====================================================
            TAB: FINANCE
           ===================================================== */}
        {activeTab === 'finance' && (
          <FinanceTab
            labels={labels.finance}
            adminLang={adminLang}
            bookings={bookings}
            financePeriod={financePeriod}
            onChangeFinancePeriod={changeFinancePeriod}
            availablePeriodOptions={availablePeriodOptions}
            availableYears={availableYears}
            activePeriodKey={activePeriodKey}
            activePeriodLabel={activePeriodLabel}
            onSelectPeriodKey={setSelectedPeriodKey}
            customStartDate={customStartDate}
            customEndDate={customEndDate}
            onChangeCustomStartDate={setCustomStartDate}
            onChangeCustomEndDate={setCustomEndDate}
            periodIncome={periodIncome}
            periodIncomeCount={periodIncomeCount}
            periodExpense={periodExpense}
            periodExpenseCount={periodExpenseCount}
            periodNet={periodNet}
            periodMargin={periodMargin}
            totalRevenue={totalRevenue}
            periodExpenseByCategory={periodExpenseByCategory}
            ledgerFilter={ledgerFilter}
            onChangeLedgerFilter={setLedgerFilter}
            filteredLedger={filteredLedger}
            filteredLedgerIncome={filteredLedgerIncome}
            filteredLedgerExpense={filteredLedgerExpense}
            periodEntriesCount={periodEntries.length}
            periodSummaries={periodSummaries}
            receivables={receivables}
            totalReceivables={totalReceivables}
            totalKitValue={totalKitValue}
            formatBookingCode={formatBookingCode}
            openMenuId={openMenuId}
            onToggleMenu={setOpenMenuId}
            onEditExpense={(exp) => {
              setEditingExpId(exp.id);
              setAiJournalPrompt('');
              setAiJournalNote(null);
              setAiJournalError(null);
              setNewExp({
                date: exp.date,
                description: exp.description,
                receiptImage: exp.receiptImage || '',
                taxInvoiceNumber: exp.taxInvoiceNumber || '',
                taxCounterparty: exp.taxCounterparty || '',
              });
              if (exp.journalLines && exp.journalLines.length >= 2) {
                setJournalDraftLines(
                  exp.journalLines.map((l) => ({
                    accountCode: l.accountCode,
                    debit: Number(l.debit) || 0,
                    credit: Number(l.credit) || 0,
                  }))
                );
              } else {
                const resolvedTx = buildGeneralJournal(ledgerEntries).find(
                  (tx) => tx.sourceId === exp.id
                );
                if (resolvedTx && resolvedTx.lines.length >= 2) {
                  setJournalDraftLines(
                    resolvedTx.lines.map((l) => ({
                      accountCode: l.accountCode,
                      debit: l.debit,
                      credit: l.credit,
                    }))
                  );
                } else {
                  const mapped = mapEntryToAccounts({
                    id: exp.id,
                    sourceId: exp.id,
                    date: exp.date,
                    type: exp.type || 'expense',
                    category: exp.category,
                    description: exp.description,
                    amount: exp.amount,
                    expenseRef: exp,
                  });
                  setJournalDraftLines([
                    { accountCode: mapped.debitCode, debit: exp.amount, credit: 0 },
                    { accountCode: mapped.creditCode, debit: 0, credit: exp.amount },
                  ]);
                }
              }
              setExpModalOpen(true);
            }}
            onOpenJournalModal={() => {
              setEditingExpId(null);
              setAiJournalPrompt('');
              setAiJournalNote(null);
              setAiJournalError(null);
              setSyncToInventory(false);
              setSyncInvId(inventory[0]?.id || '__NEW__');
              setSyncInvQty(1);
              setNewJournalInv({ brand: '', name: '', unit: 'pcs' });
              setSyncToBooking(false);
              setSyncBookingId(bookings[0]?.id || '');
              setNewExp({
                date: getTodayIso(),
                description: '',
                receiptImage: '',
                taxInvoiceNumber: '',
                taxCounterparty: '',
              });
              setJournalDraftLines([
                { accountCode: '5-101', debit: 0, credit: 0 },
                { accountCode: '1-102', debit: 0, credit: 0 },
              ]);
              setExpModalOpen(true);
            }}
            onDeleteExpense={onDeleteExpense}
            onPreviewReceipt={setReceiptPreview}
            exportingPdf={exportingFinancePdf}
            archivingDrive={archivingFinanceDrive}
            driveNotice={financeDriveNotice}
            onClearDriveNotice={() => setFinanceDriveNotice(null)}
            onExportCustomPdf={(sel, autoArchive) =>
              void handleExportFinancePdf(sel, { archiveToDrive: autoArchive })
            }
            onArchiveCustomPdf={(sel) =>
              void handleExportFinancePdf(sel, { archiveOnly: true })
            }
          />
        )}

        {/* =====================================================
            TAB: TASKS & INSTAGRAM CONTENT
           ===================================================== */}
        {activeTab === 'tasks' && (
          <StudioTasksTab
            adminLang={adminLang}
            userEmail={userEmail || undefined}
            siteContent={siteContent}
            instagramHandle={siteContent.footerInstagram}
            tasks={studioTasks}
            posts={socialPosts}
            onSaveTasks={handleSaveStudioTasks}
            onSavePosts={handleSaveSocialPosts}
          />
        )}

        {/* =====================================================
            TAB: CMS (Content Management)
           ===================================================== */}
        {activeTab === 'cms' && (
          <CmsEditor
            content={siteContent}
            printSettings={printSettings}
            adminLang={adminLang}
            onSavePrintSettings={onSavePrintSettings}
            onSave={onSaveSiteContent}
            onReset={onResetSiteContent}
          />
        )}

        {/* =====================================================
            TAB: PROFILE
           ===================================================== */}
        {activeTab === 'profile' && (
          <div className="admin-profile-grid">
            <div className="admin-profile-col">
              {/* Card 1: Akun Google & Cloud Sync */}
              <div className="panel admin-profile-card">
                <div className="admin-profile-card-head">
                  <div className="admin-profile-identity">
                    <div className="admin-profile-avatar">
                      <User size={19} />
                    </div>
                    <div className="admin-profile-meta">
                      <div className="admin-profile-email">
                        {userEmail || (adminLang === 'en' ? 'Authenticated Admin' : 'Admin Terautentikasi')}
                      </div>
                      <div className="admin-profile-sub">
                        {adminLang === 'en' ? 'Google Sign-In · Sole Studio Owner' : 'Google Sign-In · Pemilik Studio'}
                      </div>
                    </div>
                  </div>
                  <span className="admin-profile-status-pill">
                    <span className="admin-profile-dot" />
                    {adminLang === 'en' ? 'Active' : 'Aktif'}
                  </span>
                </div>

                <div className="admin-profile-chips">
                  <span className="admin-profile-chip">
                    <span className="admin-profile-chip-label">{labels.profile.card1Label}:</span>{' '}
                    <strong>Google Auth</strong>
                  </span>
                  <span className="admin-profile-chip">
                    <span className="admin-profile-chip-label">{labels.profile.card2Label}:</span>{' '}
                    <strong>byagnayu-mua-db</strong>
                  </span>
                </div>

                {syncStatus && (
                  <div
                    className={`admin-profile-alert ${
                      syncStatus.startsWith('✓')
                        ? 'is-ok'
                        : syncStatus.startsWith('Gagal')
                        ? 'is-err'
                        : 'is-info'
                    }`}
                  >
                    {syncStatus}
                  </div>
                )}

                <div className="admin-profile-actions">
                  <button
                    type="button"
                    className="btn-gold admin-profile-btn"
                    onClick={onSyncToCloud}
                  >
                    {adminLang === 'en' ? 'Sync Cloud' : 'Sinkron Cloud'}
                  </button>
                  <button
                    type="button"
                    className="btn-outline admin-profile-btn"
                    onClick={onBackToSite}
                  >
                    <ArrowLeft size={14} />
                    {adminLang === 'en' ? 'Public Web' : 'Web Publik'}
                  </button>
                  <button
                    type="button"
                    className="btn-outline admin-profile-btn admin-profile-btn-logout"
                    onClick={onLogout}
                  >
                    <LogOut size={14} />
                    {adminLang === 'en' ? 'Sign Out' : 'Keluar'}
                  </button>
                </div>
              </div>

              {/* Card 2: Database & Backup */}
              <div className="panel admin-profile-card">
                <div className="admin-profile-card-head">
                  <div className="admin-profile-title-row">
                    <Database size={15} />
                    <h2 className="admin-profile-section-title">Database &amp; Backup</h2>
                  </div>
                  <span className="admin-profile-status-pill">
                    <span className="admin-profile-dot" />
                    {adminLang === 'en' ? 'Cloud Active' : 'Cloud Aktif'}
                  </span>
                </div>

                <div className="admin-profile-stats">
                  <div className="admin-profile-stat">
                    <span className="admin-profile-stat-val">{bookings.length}</span>
                    <span className="admin-profile-stat-lbl">Booking</span>
                  </div>
                  <div className="admin-profile-stat">
                    <span className="admin-profile-stat-val">{inventory.length}</span>
                    <span className="admin-profile-stat-lbl">Inventory</span>
                  </div>
                  <div className="admin-profile-stat">
                    <span className="admin-profile-stat-val">{expenses.length}</span>
                    <span className="admin-profile-stat-lbl">
                      {adminLang === 'en' ? 'Journals' : 'Jurnal'}
                    </span>
                  </div>
                </div>

                <div className="admin-profile-backup-meta">
                  {adminLang === 'en' ? 'Last backup:' : 'Backup terakhir:'}{' '}
                  <strong>
                    {lastBackupAt ||
                      (adminLang === 'en' ? 'Not yet downloaded' : 'Belum pernah diunduh')}
                  </strong>
                </div>

                {backupMsg && (
                  <div
                    className={`admin-profile-alert ${
                      backupMsg.startsWith('✓') ? 'is-ok' : 'is-err'
                    }`}
                  >
                    {backupMsg}
                  </div>
                )}

                <div className="admin-profile-backup-actions">
                  <button
                    type="button"
                    className="btn-primary admin-profile-btn"
                    onClick={handleDownloadDatabaseBackup}
                  >
                    <Download size={14} />
                    {adminLang === 'en' ? 'Download .json' : 'Unduh .json'}
                  </button>
                  <label
                    className="btn-outline admin-profile-btn"
                    style={{
                      cursor: restoringBackup ? 'wait' : 'pointer',
                      opacity: restoringBackup ? 0.65 : 1,
                    }}
                  >
                    <Upload size={14} />
                    {restoringBackup
                      ? adminLang === 'en'
                        ? 'Restoring...'
                        : 'Memulihkan...'
                      : 'Restore .json'}
                    <input
                      type="file"
                      accept="application/json,.json"
                      disabled={restoringBackup}
                      onChange={handleRestoreDatabaseFile}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Right Column: Identitas & Kontak Perusahaan */}
            <div className="admin-profile-col">
              <div className="panel admin-profile-card">
                <div className="admin-profile-card-head" style={{ marginBottom: 4 }}>
                  <div>
                    <h2 className="admin-profile-section-title">{labels.profile.card3Label}</h2>
                    <p className="admin-profile-sub" style={{ marginTop: 2 }}>
                      {adminLang === 'en'
                        ? 'Displayed on Public Website, Invoices (PDF/Print), and Pricelist.'
                        : 'Tampil di Website Publik, Invoice (PDF/Cetak), dan Pricelist.'}
                    </p>
                  </div>
                </div>

                <form
                  className="admin-profile-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSaveSiteContent({
                      ...siteContent,
                      brandName: companyDraft.brandName.trim() || siteContent.brandName,
                      footerEmail: companyDraft.footerEmail.trim(),
                      footerPhone: companyDraft.footerPhone.trim(),
                      footerInstagram: companyDraft.footerInstagram.trim(),
                      footerThreads: companyDraft.footerThreads.trim(),
                      footerAddress: companyDraft.footerAddress.trim(),
                      footerHours: companyDraft.footerHours.trim(),
                    });
                    setCompanySavedMsg(
                      adminLang === 'en'
                        ? '✓ Company contact saved & synced.'
                        : '✓ Kontak perusahaan berhasil disimpan & disinkronkan.'
                    );
                    setTimeout(() => setCompanySavedMsg(null), 4000);
                  }}
                >
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">
                        {adminLang === 'en' ? 'Studio / Brand Name' : 'Nama Studio / Brand'}
                      </label>
                      <input
                        className="form-input"
                        required
                        value={companyDraft.brandName}
                        onChange={(e) =>
                          setCompanyDraft({ ...companyDraft, brandName: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">
                        {adminLang === 'en' ? 'Company Email' : 'Email Perusahaan'}
                      </label>
                      <input
                        type="email"
                        className="form-input"
                        required
                        placeholder="makeupartistbyagungayu@gmail.com"
                        value={companyDraft.footerEmail}
                        onChange={(e) =>
                          setCompanyDraft({ ...companyDraft, footerEmail: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">
                        {adminLang === 'en' ? 'Phone / WhatsApp' : 'No. HP / WhatsApp'}
                      </label>
                      <input
                        className="form-input"
                        placeholder="0812-3456-7890"
                        value={companyDraft.footerPhone}
                        onChange={(e) =>
                          setCompanyDraft({ ...companyDraft, footerPhone: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Instagram</label>
                      <input
                        className="form-input"
                        placeholder="@makeupartist.byagnayu"
                        value={companyDraft.footerInstagram}
                        onChange={(e) =>
                          setCompanyDraft({ ...companyDraft, footerInstagram: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Threads</label>
                    <input
                      className="form-input"
                      placeholder="@makeupartist.byagnayu"
                      value={companyDraft.footerThreads}
                      onChange={(e) =>
                        setCompanyDraft({ ...companyDraft, footerThreads: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">
                      {adminLang === 'en' ? 'Studio Address' : 'Alamat Studio'}
                    </label>
                    <input
                      className="form-input"
                      value={companyDraft.footerAddress}
                      onChange={(e) =>
                        setCompanyDraft({ ...companyDraft, footerAddress: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">
                      {adminLang === 'en' ? 'Operating Hours' : 'Jam Operasional'}
                    </label>
                    <input
                      className="form-input"
                      value={companyDraft.footerHours}
                      onChange={(e) =>
                        setCompanyDraft({ ...companyDraft, footerHours: e.target.value })
                      }
                    />
                  </div>
                  {companySavedMsg && (
                    <div className="admin-profile-alert is-ok">{companySavedMsg}</div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                    <button type="submit" className="btn-primary admin-profile-save-btn">
                      {adminLang === 'en' ? 'Save Company Contact' : 'Simpan Kontak Perusahaan'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modal: Add / Edit Inventory Item */}
      {invModalOpen && (
        <div className="modal-backdrop" onClick={() => setInvModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingInvId ? 'Edit Item Pro-Kit' : 'Tambah Item Pro-Kit'}
              </h3>
              <button type="button" onClick={() => setInvModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (editingInvId) {
                    onUpdateInventory(editingInvId, newInv);
                  } else {
                    onAddInventory({
                      ...newInv,
                      restockHistory: [
                        {
                          date: newInv.lastRestocked,
                          qty: newInv.stock,
                          unitPrice: newInv.unitPrice,
                          supplier: newInv.supplier || 'Pembelian Awal',
                          note: 'Stok awal',
                        },
                      ],
                    });
                  }
                  setInvModalOpen(false);
                }}
              >
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Brand</label>
                    <input
                      className="form-input"
                      required
                      placeholder="mis. Dior / Charlotte Tilbury"
                      value={newInv.brand}
                      onChange={(e) => setNewInv({ ...newInv, brand: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nama Produk</label>
                    <input
                      className="form-input"
                      required
                      placeholder="mis. Backstage Foundation"
                      value={newInv.name}
                      onChange={(e) => setNewInv({ ...newInv, name: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Kategori (Tier Brand)</label>
                    <select
                      className="form-select"
                      value={newInv.category}
                      onChange={(e) => setNewInv({ ...newInv, category: e.target.value })}
                    >
                      {BRAND_TIERS.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Brand Country</label>
                    <select
                      className="form-select"
                      value={newInv.brandCountry}
                      onChange={(e) => setNewInv({ ...newInv, brandCountry: e.target.value })}
                    >
                      {WORLD_COUNTRIES.map((country) => (
                        <option key={country} value={country}>
                          {country}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Jenis Produk</label>
                    <select
                      className="form-select"
                      value={newInv.productType}
                      onChange={(e) => setNewInv({ ...newInv, productType: e.target.value })}
                    >
                      {PRODUCT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Shade / Varian</label>
                    <input
                      className="form-input"
                      placeholder="mis. 2W / Pillow Talk"
                      value={newInv.shade}
                      onChange={(e) => setNewInv({ ...newInv, shade: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Harga Satuan / Beli (IDR)</label>
                    <input
                      type="number"
                      className="form-input"
                      min={0}
                      value={newInv.unitPrice}
                      onChange={(e) =>
                        setNewInv({ ...newInv, unitPrice: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Supplier</label>
                    <input
                      className="form-input"
                      placeholder="mis. Sephora Indonesia"
                      value={newInv.supplier}
                      onChange={(e) => setNewInv({ ...newInv, supplier: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Stok</label>
                    <input
                      type="number"
                      className="form-input"
                      min={0}
                      value={newInv.stock}
                      onChange={(e) => setNewInv({ ...newInv, stock: Number(e.target.value) })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Batas Minimum</label>
                    <input
                      type="number"
                      className="form-input"
                      min={1}
                      value={newInv.minStock}
                      onChange={(e) =>
                        setNewInv({ ...newInv, minStock: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Satuan</label>
                    <input
                      className="form-input"
                      placeholder="pcs / botol / palet / set"
                      value={newInv.unit}
                      onChange={(e) => setNewInv({ ...newInv, unit: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tanggal Expired (Opsional)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="date"
                        className="form-input"
                        value={newInv.expiryDate}
                        onChange={(e) => setNewInv({ ...newInv, expiryDate: e.target.value })}
                      />
                      {newInv.expiryDate && (
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          style={{ padding: '6px 10px', whiteSpace: 'nowrap' }}
                          onClick={() => setNewInv({ ...newInv, expiryDate: '' })}
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                  {editingInvId ? 'Simpan Perubahan Item' : 'Simpan ke Inventory'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Detail Produk Pop-Up */}
      {detailItem && (
        <div className="modal-backdrop" onClick={() => setDetailItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div style={{ fontSize: '0.72rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--accent-gold)' }}>
                  {detailItem.category} · {detailItem.productType || 'Lainnya'}
                </div>
                <h3 className="modal-title">{detailItem.brand}</h3>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  {detailItem.name}
                  {detailItem.shade ? ` — ${detailItem.shade}` : ''}
                </div>
              </div>
              <button type="button" onClick={() => setDetailItem(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-box">
                  <div className="detail-box-label">Brand Country</div>
                  <div className="detail-box-value">{detailItem.brandCountry || '—'}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-box-label">Supplier</div>
                  <div className="detail-box-value">{detailItem.supplier || '—'}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-box-label">Harga Satuan / Beli</div>
                  <div className="detail-box-value">{formatIDR(detailItem.unitPrice)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-box-label">Total Nilai Stok</div>
                  <div className="detail-box-value">
                    {formatIDR(detailItem.stock * detailItem.unitPrice)}
                  </div>
                </div>
                <div className="detail-box">
                  <div className="detail-box-label">Stok / Minimum</div>
                  <div className="detail-box-value" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {detailItem.stock} / 1 {detailItem.unit}
                    {getStockBadge(detailItem)}
                  </div>
                </div>
                <div className="detail-box">
                  <div className="detail-box-label">Tanggal Expired</div>
                  <div className="detail-box-value">{detailItem.expiryDate || 'Tidak ada'}</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-gold btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    const target = detailItem;
                    setDetailItem(null);
                    openHistoryModal(target);
                  }}
                >
                  <History size={14} /> History Restock ({detailItem.restockHistory?.length || 0})
                </button>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => {
                    const target = detailItem;
                    setDetailItem(null);
                    openEditInventory(target);
                  }}
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  style={{ color: 'var(--status-danger)', borderColor: 'var(--status-danger-bg)' }}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Hapus "${detailItem.brand} ${detailItem.name}" dari inventory?`
                      )
                    ) {
                      onDeleteInventory(detailItem.id);
                      setDetailItem(null);
                    }
                  }}
                >
                  <Trash2 size={14} /> Hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: History Restock */}
      {historyItem && (
        <div className="modal-backdrop" onClick={() => setHistoryItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">History Restock</h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {historyItem.brand} — {historyItem.name}
                </div>
              </div>
              <button type="button" onClick={() => setHistoryItem(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onRecordRestock(historyItem.id, restockForm);
                  setHistoryItem((prev) =>
                    prev
                      ? {
                          ...prev,
                          stock: prev.stock + restockForm.qty,
                          lastRestocked: restockForm.date,
                          restockHistory: [restockForm, ...(prev.restockHistory || [])],
                        }
                      : null
                  );
                  setRestockForm({ ...restockForm, qty: 1, note: '' });
                }}
                style={{
                  background: 'var(--bg-ivory)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 14,
                  marginBottom: 18,
                }}
              >
                <div style={{ fontWeight: 600, fontSize: '0.84rem', marginBottom: 10 }}>
                  + Catat Restock Baru
                </div>
                <div className="form-grid">
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label">Tanggal</label>
                    <input
                      type="date"
                      className="form-input"
                      required
                      value={restockForm.date}
                      onChange={(e) => setRestockForm({ ...restockForm, date: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label">Jumlah (+)</label>
                    <input
                      type="number"
                      className="form-input"
                      min={1}
                      required
                      value={restockForm.qty}
                      onChange={(e) =>
                        setRestockForm({ ...restockForm, qty: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>
                <div className="form-grid">
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label">Harga Beli (IDR)</label>
                    <input
                      type="number"
                      className="form-input"
                      min={0}
                      value={restockForm.unitPrice}
                      onChange={(e) =>
                        setRestockForm({ ...restockForm, unitPrice: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label">Supplier</label>
                    <input
                      className="form-input"
                      value={restockForm.supplier}
                      onChange={(e) =>
                        setRestockForm({ ...restockForm, supplier: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 10 }}>
                  <label className="form-label">Catatan</label>
                  <input
                    className="form-input"
                    placeholder="mis. Batch baru / promo Sephora"
                    value={restockForm.note}
                    onChange={(e) => setRestockForm({ ...restockForm, note: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn-gold btn-sm" style={{ width: '100%' }}>
                  Simpan Log Restock & Tambah Stok
                </button>
              </form>

              <div className="alert-list">
                {(historyItem.restockHistory || []).length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    Belum ada riwayat restock.
                  </p>
                ) : (
                  (historyItem.restockHistory || []).map((log, i) => (
                    <div key={i} className="alert-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                        <strong style={{ fontSize: '0.84rem' }}>
                          {log.date} · +{log.qty} {historyItem.unit}
                        </strong>
                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-gold-dark)' }}>
                          {formatIDR(log.unitPrice)}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                        Supplier: {log.supplier}
                        {log.note ? ` · ${log.note}` : ''}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Entri Jurnal Umum Terpadu + Asisten AI */}
      {expModalOpen && (
        <div className="modal-backdrop" onClick={() => setExpModalOpen(false)}>
          <div
            className="modal-card modal-card-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title">
                {editingExpId ? 'Edit Entri Jurnal Umum' : 'Entri Jurnal Umum'}
              </h3>
              <button type="button" onClick={() => setExpModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const validLines: StoredJournalLine[] = journalDraftLines
                    .map((l) => ({
                      accountCode: l.accountCode,
                      debit: Math.max(0, Math.round(Number(l.debit) || 0)),
                      credit: Math.max(0, Math.round(Number(l.credit) || 0)),
                    }))
                    .filter((l) => l.accountCode && (l.debit > 0 || l.credit > 0));

                  const totalD = validLines.reduce((s, l) => s + l.debit, 0);
                  const totalC = validLines.reduce((s, l) => s + l.credit, 0);
                  const debitLines = validLines.filter((l) => l.debit > 0);
                  const creditLines = validLines.filter((l) => l.credit > 0);

                  if (validLines.length < 2 || debitLines.length === 0 || creditLines.length === 0) {
                    alert('Minimal harus ada 1 akun Debit dan 1 akun Kredit dengan nominal lebih dari Rp0.');
                    return;
                  }
                  if (totalD <= 0 || totalD !== totalC) {
                    alert(
                      `Jurnal belum seimbang! Total Debit (${formatIDR(totalD)}) harus sama dengan Total Kredit (${formatIDR(totalC)}).`
                    );
                    return;
                  }

                  const orderedLines: StoredJournalLine[] = [...debitLines, ...creditLines];
                  const firstDebitCode = debitLines[0].accountCode;
                  const firstCreditCode = creditLines[0].accountCode;
                  const inferred = inferJournalClassification(orderedLines);

                  // Jika jurnal mengakui pelunasan dengan reklasifikasi DP (D 1-101/1-102 + D 2-101 / K 4-1xx),
                  // nominal arus kas transaksi adalah bagian kas/bank agar tidak double-count dengan entri DP sebelumnya.
                  const hasDpReclassDebit = debitLines.some((l) => l.accountCode === '2-101');
                  const cashBankDebit = debitLines
                    .filter((l) => l.accountCode === '1-101' || l.accountCode === '1-102')
                    .reduce((s, l) => s + l.debit, 0);
                  const storedAmount =
                    inferred.type === 'income' && hasDpReclassDebit && cashBankDebit > 0
                      ? cashBankDebit
                      : totalD;

                  const commonJournalFields = {
                    debitAccountCode: firstDebitCode,
                    creditAccountCode: firstCreditCode,
                    journalLines: orderedLines,
                    taxInvoiceNumber: inferred.hasPpnAccount
                      ? newExp.taxInvoiceNumber.trim() || undefined
                      : undefined,
                    taxCounterparty: inferred.hasPpnAccount
                      ? newExp.taxCounterparty.trim() || undefined
                      : undefined,
                  };

                  if (editingExpId) {
                    onUpdateExpense(editingExpId, {
                      date: newExp.date,
                      type: inferred.type,
                      category: inferred.category,
                      description: newExp.description,
                      amount: storedAmount,
                      receiptImage: newExp.receiptImage || '',
                      ...commonJournalFields,
                      taxInvoiceNumber: inferred.hasPpnAccount
                        ? newExp.taxInvoiceNumber.trim()
                        : '',
                      taxCounterparty: inferred.hasPpnAccount
                        ? newExp.taxCounterparty.trim()
                        : '',
                    });
                    setEditingExpId(null);
                  } else if (
                    inferred.hasBookingIncomeAccount &&
                    syncToBooking &&
                    syncBookingId
                  ) {
                    const target = bookings.find((b) => b.id === syncBookingId);
                    if (target) {
                      const nextDp = target.dpPaid + storedAmount;
                      const nextStatus: BookingItem['status'] =
                        nextDp >= target.totalPrice ? 'Selesai' : 'On Process';
                      onUpdateBooking(syncBookingId, {
                        dpPaid: nextDp,
                        status: nextStatus,
                      });
                    }
                    onAddExpense({
                      date: newExp.date,
                      type: 'income',
                      category: 'Pemasukan Lainnya',
                      description:
                        newExp.description ||
                        `Transfer klien ${target?.clientName || ''}`,
                      amount: storedAmount,
                      receiptImage: newExp.receiptImage || undefined,
                      bookingId: syncBookingId,
                      ...commonJournalFields,
                    });
                  } else if (
                    inferred.hasInventoryAccount &&
                    syncToInventory
                  ) {
                    const qty = Math.max(1, syncInvQty);
                    const nonPpnDebit = debitLines
                      .filter((l) => l.accountCode !== PPN_MASUKAN_CODE)
                      .reduce((s, l) => s + l.debit, 0);
                    const invBaseTotal = nonPpnDebit > 0 ? nonPpnDebit : totalD;
                    const journalMeta: JournalExpenseMeta = {
                      category: inferred.category,
                      description: newExp.description || undefined,
                      receiptImage: newExp.receiptImage || undefined,
                      ...commonJournalFields,
                      amountOverride: totalD,
                    };

                    if (syncInvId === '__NEW__' || !syncInvId) {
                      const brandVal = newJournalInv.brand.trim() || 'Umum';
                      const nameVal =
                        newJournalInv.name.trim() ||
                        newExp.description.trim() ||
                        'Produk Baru';
                      const unitVal = newJournalInv.unit.trim() || 'pcs';
                      const unitPrice = Math.round(invBaseTotal / qty);
                      onAddInventory(
                        {
                          name: nameVal,
                          brand: brandVal,
                          category: 'Mid Range',
                          brandCountry: 'Indonesia',
                          productType:
                            inferred.category === 'Studio & Peralatan'
                              ? 'Brushes & Tools'
                              : 'Lainnya',
                          shade: '',
                          stock: qty,
                          minStock: 1,
                          unit: unitVal,
                          unitPrice,
                          supplier:
                            newExp.taxCounterparty.trim() || 'Pembelian via Jurnal',
                          lastRestocked: newExp.date,
                          expiryDate: '',
                          restockHistory: [
                            {
                              date: newExp.date,
                              qty,
                              unitPrice,
                              supplier:
                                newExp.taxCounterparty.trim() || 'Pembelian via Jurnal',
                              note: newExp.description || 'Entri Jurnal Keuangan',
                            },
                          ],
                        },
                        {
                          ...journalMeta,
                          description:
                            newExp.description ||
                            `Pembelian ${brandVal} ${nameVal} (${qty} ${unitVal})`,
                        }
                      );
                    } else {
                      const target = inventory.find((i) => i.id === syncInvId);
                      const unitPrice = Math.round(invBaseTotal / qty);
                      onRecordRestock(
                        syncInvId,
                        {
                          date: newExp.date,
                          qty,
                          unitPrice,
                          supplier:
                            newExp.taxCounterparty.trim() ||
                            target?.supplier ||
                            'Pembelian via Jurnal',
                          note: newExp.description || 'Entri Jurnal Keuangan',
                        },
                        journalMeta
                      );
                    }
                  } else {
                    onAddExpense({
                      date: newExp.date,
                      type: inferred.type,
                      category: inferred.category,
                      description: newExp.description,
                      amount: storedAmount,
                      receiptImage: newExp.receiptImage || undefined,
                      ...commonJournalFields,
                    });
                  }
                  setExpModalOpen(false);
                }}
              >
                {/* AI Accounting Assistant & Auto-Scan Bukti Box */}
                <div className="journal-ai-box">
                  <div className="journal-ai-head">
                    <span className="journal-ai-title">
                      <Sparkles size={14} />
                      Asisten AI &amp; Scan Bukti Otomatis
                    </span>
                    <span className="journal-ai-sub">
                      Upload bukti / ketik transaksi → otomatis isi tanggal, akun &amp; nominal
                    </span>
                  </div>

                  {/* Upload / Foto Bukti -> AI Auto-Read & Optional Auto-Post */}
                  <div className="journal-scan-box">
                    <div className="journal-scan-top">
                      <label
                        className={`btn-primary btn-sm journal-scan-btn ${
                          aiJournalLoading ? 'is-disabled' : ''
                        }`}
                      >
                        <Camera size={14} />
                        {aiJournalLoading
                          ? 'Membaca Bukti...'
                          : 'Upload / Foto Bukti (Auto-Jurnal AI)'}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={aiJournalLoading}
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleReceiptUploadAndScan(f, true);
                          }}
                        />
                      </label>
                      {newExp.receiptImage && (
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          disabled={aiJournalLoading}
                          onClick={() => handleAskJournalAi(aiJournalPrompt, newExp.receiptImage, false)}
                        >
                          <Sparkles size={13} /> Scan Ulang
                        </button>
                      )}
                    </div>

                    {!editingExpId && (
                      <label className="journal-autopost-toggle">
                        <input
                          type="checkbox"
                          checked={autoPostFromReceipt}
                          onChange={(e) => setAutoPostFromReceipt(e.target.checked)}
                        />
                        <span>
                          Langsung posting otomatis ke Jurnal Umum setelah bukti terbaca seimbang
                        </span>
                      </label>
                    )}
                  </div>

                  <div className="journal-ai-row">
                    <input
                      type="text"
                      className="form-input journal-ai-input"
                      placeholder="Atau ketik transaksi: mis. 29/12/2026 Beli kosmetik Dior 2jt + PPN 11% via Bank..."
                      value={aiJournalPrompt}
                      onChange={(e) => setAiJournalPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAskJournalAi();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn-secondary btn-sm journal-ai-btn"
                      disabled={aiJournalLoading}
                      onClick={() => handleAskJournalAi()}
                    >
                      <Sparkles size={14} />
                      {aiJournalLoading ? 'Menganalisis...' : 'Tentukan Akun'}
                    </button>
                  </div>
                  <div className="journal-ai-chips">
                    {[
                      'Beli kosmetik 1,5jt via Bank Mandiri',
                      'Beli peralatan 2jt + PPN 11% dari PT Sephora',
                      'Terima jasa bridal 5jt tunai 2jt & transfer 3jt',
                      'Bayar fee asisten 750rb tunai',
                    ].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        className="journal-ai-chip"
                        onClick={() => {
                          setAiJournalPrompt(sample);
                          handleAskJournalAi(sample);
                        }}
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                  {aiJournalError && (
                    <div className="journal-ai-error">
                      <span>{aiJournalError}</span>
                      <button
                        type="button"
                        onClick={() => setAiJournalError(null)}
                        aria-label="Tutup pesan error AI"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  )}
                  {aiJournalNote && (
                    <div className="journal-ai-note">
                      <span>{aiJournalNote}</span>
                      <button
                        type="button"
                        onClick={() => setAiJournalNote(null)}
                        aria-label="Tutup catatan AI"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Unified Header Row: Tanggal + Auto-detected Account Type */}
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Tanggal Transaksi</label>
                    <input
                      type="date"
                      className="form-input"
                      required
                      value={newExp.date}
                      onChange={(e) => setNewExp({ ...newExp, date: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Klasifikasi Otomatis (dari Akun)</label>
                    <div className="journal-auto-class">
                      <span
                        className={`badge ${
                          draftClassification.type === 'income'
                            ? 'badge-success'
                            : 'badge-neutral'
                        }`}
                      >
                        {draftClassification.badgeLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <label className="form-label" style={{ marginBottom: 4 }}>
                      Deskripsi / Keterangan Jurnal
                    </label>
                    {newExp.description.trim().length > 3 && !aiJournalPrompt.trim() && (
                      <button
                        type="button"
                        className="journal-inline-ai-link"
                        disabled={aiJournalLoading}
                        onClick={() => handleAskJournalAi(newExp.description)}
                      >
                        <Sparkles size={11} /> Sarankan akun via AI
                      </button>
                    )}
                  </div>
                  <input
                    className="form-input"
                    required
                    placeholder="mis. Restock kosmetik, terima DP klien, bayar listrik studio, dll."
                    value={newExp.description}
                    onChange={(e) => setNewExp({ ...newExp, description: e.target.value })}
                  />
                </div>

                {/* Multi-line Compound Journal Entry Builder */}
                <div className="journal-lines-box">
                  <div className="journal-lines-head">
                    <div>
                      <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                        Baris Akun Jurnal (Debit &amp; Kredit)
                      </strong>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        Jenis transaksi &amp; PPN otomatis mengikuti akun yang dipilih · bisa &gt;1 Debit / &gt;1 Kredit
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => {
                        const diff = draftTotalDebit - draftTotalCredit;
                        setJournalDraftLines((prev) => [
                          ...prev,
                          {
                            accountCode: diff > 0 ? '1-102' : '5-110',
                            debit: diff < 0 ? Math.abs(diff) : 0,
                            credit: diff > 0 ? diff : 0,
                          },
                        ]);
                      }}
                    >
                      <Plus size={14} /> Tambah Baris
                    </button>
                  </div>

                  <div className="journal-lines-list">
                    {journalDraftLines.map((line, idx) => (
                      <div key={idx} className="journal-line-row">
                        <div className="journal-line-top">
                          <span className="journal-line-idx">#{idx + 1}</span>
                          <select
                            className="form-select journal-line-select"
                            aria-label={`Akun baris ${idx + 1}`}
                            value={line.accountCode}
                            onChange={(e) =>
                              updateDraftLine(idx, { accountCode: e.target.value })
                            }
                          >
                            {(['Aset', 'Liabilitas', 'Ekuitas', 'Pendapatan', 'Beban'] as const).map(
                              (grp) => (
                                <optgroup key={grp} label={grp}>
                                  {INDONESIAN_COA.filter((a) => a.group === grp).map((acc) => (
                                    <option key={acc.code} value={acc.code}>
                                      {acc.code} · {acc.name}
                                    </option>
                                  ))}
                                </optgroup>
                              )
                            )}
                          </select>
                          {journalDraftLines.length > 2 && (
                            <button
                              type="button"
                              className="journal-line-del"
                              title="Hapus baris akun"
                              aria-label={`Hapus baris ${idx + 1}`}
                              onClick={() =>
                                setJournalDraftLines((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>

                        <div className="journal-line-amounts">
                          <div className="journal-amt-field">
                            <label>Debit (Rp)</label>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              placeholder="0"
                              className={`form-input ${line.debit > 0 ? 'has-debit' : ''}`}
                              value={line.debit === 0 ? '' : line.debit}
                              onChange={(e) =>
                                updateDraftLine(idx, {
                                  debit: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                            />
                          </div>
                          <div className="journal-amt-field">
                            <label>Kredit (Rp)</label>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              placeholder="0"
                              className={`form-input ${line.credit > 0 ? 'has-credit' : ''}`}
                              value={line.credit === 0 ? '' : line.credit}
                              onChange={(e) =>
                                updateDraftLine(idx, {
                                  credit: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Live Balance Summary */}
                  {(() => {
                    const diff = Math.abs(draftTotalDebit - draftTotalCredit);
                    const isBalanced =
                      draftTotalDebit > 0 &&
                      draftTotalDebit === draftTotalCredit &&
                      journalDraftLines.filter((l) => l.debit > 0 || l.credit > 0).length >= 2;
                    return (
                      <div
                        className={`journal-balance-bar ${
                          isBalanced ? 'is-balanced' : 'is-unbalanced'
                        }`}
                      >
                        <div className="journal-balance-nums">
                          <div>
                            <span>Total Debit</span>
                            <strong style={{ color: '#2f6b47' }}>
                              {formatIDR(draftTotalDebit)}
                            </strong>
                          </div>
                          <div>
                            <span>Total Kredit</span>
                            <strong>{formatIDR(draftTotalCredit)}</strong>
                          </div>
                          <div>
                            <span>Selisih</span>
                            <strong style={{ color: diff === 0 ? '#2f6b47' : '#8c2f2f' }}>
                              {formatIDR(diff)}
                            </strong>
                          </div>
                        </div>
                        <div className="journal-balance-status">
                          {isBalanced ? (
                            <span style={{ color: '#245a3a', fontWeight: 600 }}>
                              ✓ Jurnal Seimbang — otomatis masuk Buku Besar Umum
                            </span>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                              <span style={{ color: '#8c2f2f', fontWeight: 600 }}>
                                {draftTotalDebit === 0 && draftTotalCredit === 0
                                  ? 'Isi nominal pada kolom Debit & Kredit'
                                  : `⚠ Belum seimbang (selisih ${formatIDR(diff)})`}
                              </span>
                              {diff > 0 && (
                                <button
                                  type="button"
                                  className="badge badge-gold"
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => {
                                    const delta = draftTotalDebit - draftTotalCredit;
                                    setJournalDraftLines((prev) => {
                                      const next = [...prev];
                                      const lastIdx = next.length - 1;
                                      if (delta > 0) {
                                        next[lastIdx] = {
                                          ...next[lastIdx],
                                          debit: 0,
                                          credit: (next[lastIdx].credit || 0) + delta,
                                        };
                                      } else {
                                        next[lastIdx] = {
                                          ...next[lastIdx],
                                          debit: (next[lastIdx].debit || 0) + Math.abs(delta),
                                          credit: 0,
                                        };
                                      }
                                      return next;
                                    });
                                  }}
                                >
                                  Samakan baris #{journalDraftLines.length}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        {!draftClassification.hasPpnAccount && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4 }}>
                            Tanpa akun PPN Masukan (1-107) / PPN Keluaran (2-105), transaksi ini tidak dicatat ke arsip Faktur Pajak (Coretax).
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Coretax Faktur Pajak Metadata — ONLY shown when PPN 1-107 or 2-105 is selected */}
                {draftClassification.hasPpnAccount && (
                  <div className="coretax-meta-box">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.8rem', color: '#245a3a' }}>
                        Arsip Faktur Pajak (Coretax)
                      </strong>
                      <span className="badge badge-success">
                        {draftHasPpn ? 'Otomatis Masuk Data Faktur Pajak' : 'Isi nominal PPN'}
                      </span>
                    </div>
                    <div className="form-grid">
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">No. Seri Faktur Pajak (Opsional)</label>
                        <input
                          className="form-input"
                          placeholder="mis. 010.000-26.00000001"
                          value={newExp.taxInvoiceNumber}
                          onChange={(e) =>
                            setNewExp({ ...newExp, taxInvoiceNumber: e.target.value })
                          }
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Lawan Transaksi / NPWP (Opsional)</label>
                        <input
                          className="form-input"
                          placeholder="mis. PT Sephora Indonesia"
                          value={newExp.taxCounterparty}
                          onChange={(e) =>
                            setNewExp({ ...newExp, taxCounterparty: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}

                {!editingExpId &&
                  draftClassification.hasBookingIncomeAccount &&
                  bookings.length > 0 && (
                    <div
                      style={{
                        background: 'var(--bg-ivory)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        padding: 12,
                        marginBottom: 14,
                      }}
                    >
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          marginBottom: syncToBooking ? 10 : 0,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={syncToBooking}
                          onChange={(e) => setSyncToBooking(e.target.checked)}
                        />
                        Sinkronkan transfer ke pembayaran Booking
                      </label>
                      {syncToBooking && (
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Pilih Klien Booking</label>
                          <select
                            className="form-select"
                            value={syncBookingId}
                            onChange={(e) => {
                              const id = e.target.value;
                              setSyncBookingId(id);
                              const found = bookings.find((b) => b.id === id);
                              if (found) {
                                const sisa = Math.max(0, found.totalPrice - found.dpPaid);
                                setNewExp((prev) => ({
                                  ...prev,
                                  description:
                                    prev.description ||
                                    `Transfer ${found.clientName} — ${found.service}`,
                                }));
                                applyTwoLineAmount(sisa > 0 ? sisa : found.totalPrice);
                              }
                            }}
                          >
                            {bookings.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.clientName} — {b.service} (sisa{' '}
                                {formatIDR(Math.max(0, b.totalPrice - b.dpPaid))})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                {!editingExpId && draftClassification.hasInventoryAccount && (
                  <div
                    style={{
                      background: 'var(--bg-ivory)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      padding: 12,
                      marginBottom: 14,
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        marginBottom: syncToInventory ? 10 : 0,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={syncToInventory}
                        onChange={(e) => setSyncToInventory(e.target.checked)}
                      />
                      Sinkronkan otomatis ke Inventory &amp; History Restock
                    </label>

                    {syncToInventory && (
                      <>
                        <div className="form-grid" style={{ marginBottom: syncInvId === '__NEW__' ? 10 : 0 }}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Pilih Produk / Alat</label>
                            <select
                              className="form-select"
                              value={syncInvId || '__NEW__'}
                              onChange={(e) => {
                                const id = e.target.value;
                                setSyncInvId(id);
                                if (id !== '__NEW__') {
                                  const found = inventory.find((i) => i.id === id);
                                  if (found) {
                                    setNewExp((prev) => ({
                                      ...prev,
                                      description:
                                        prev.description ||
                                        `Pembelian ${found.brand} ${found.name}`,
                                    }));
                                    applyTwoLineAmount(found.unitPrice * syncInvQty);
                                  }
                                }
                              }}
                            >
                              <option value="__NEW__">+ Produk Baru ke Inventory</option>
                              {inventory.map((i) => (
                                <option key={i.id} value={i.id}>
                                  {i.brand} — {i.name} (stok {i.stock})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Qty Masuk (+)</label>
                            <input
                              type="number"
                              className="form-input"
                              min={1}
                              value={syncInvQty}
                              onChange={(e) => {
                                const q = Math.max(1, Number(e.target.value));
                                setSyncInvQty(q);
                                const found = inventory.find((i) => i.id === syncInvId);
                                if (found) {
                                  applyTwoLineAmount(found.unitPrice * q);
                                }
                              }}
                            />
                          </div>
                        </div>

                        {(syncInvId === '__NEW__' || !syncInvId) && (
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                              gap: 8,
                            }}
                          >
                            <input
                              className="form-input"
                              required
                              placeholder="Brand (mis. Dior)"
                              value={newJournalInv.brand}
                              onChange={(e) =>
                                setNewJournalInv({ ...newJournalInv, brand: e.target.value })
                              }
                            />
                            <input
                              className="form-input"
                              required
                              placeholder="Nama Produk / Alat"
                              value={newJournalInv.name}
                              onChange={(e) =>
                                setNewJournalInv({ ...newJournalInv, name: e.target.value })
                              }
                            />
                            <input
                              className="form-input"
                              placeholder="Unit"
                              value={newJournalInv.unit}
                              onChange={(e) =>
                                setNewJournalInv({ ...newJournalInv, unit: e.target.value })
                              }
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Lampiran Bukti / Foto (Upload atau Kamera)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="form-input"
                      style={{ padding: '8px 10px', fontSize: '0.8rem', flex: 1, minWidth: 180 }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        void compressFileToDataUrl(file, 260_000, 1000)
                          .then((dataUrl) =>
                            setNewExp((prev) => ({
                              ...prev,
                              receiptImage: dataUrl,
                            }))
                          )
                          .catch(() => {});
                      }}
                    />
                    {newExp.receiptImage && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <img
                          src={newExp.receiptImage}
                          alt="Bukti transaksi"
                          style={{
                            width: 44,
                            height: 44,
                            objectFit: 'cover',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        />
                        <button
                          type="button"
                          className="badge badge-danger"
                          onClick={() => setNewExp((prev) => ({ ...prev, receiptImage: '' }))}
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ width: '100%' }}
                  disabled={draftTotalDebit <= 0 || draftTotalDebit !== draftTotalCredit}
                >
                  {editingExpId ? 'Simpan Perubahan Jurnal' : 'Posting Entri Jurnal'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Receipt / Bukti Preview */}
      {receiptPreview && (
        <div className="modal-backdrop" onClick={() => setReceiptPreview(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3 className="modal-title">Lampiran Bukti</h3>
              <button type="button" onClick={() => setReceiptPreview(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              <img
                src={receiptPreview}
                alt="Lampiran bukti transaksi"
                style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 'var(--radius-sm)' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Booking */}
      {bkModalOpen && (() => {
        const adminBkConflict = findAdminBookingConflict(
          newBk.eventDate,
          newBk.eventTime,
          newBk.service,
          bookings,
          siteContent.packages,
          editingBkId
        );
        return (
        <div className="modal-backdrop" onClick={() => setBkModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingBkId
                  ? adminLang === 'en'
                    ? 'Edit Booking Schedule'
                    : 'Edit Jadwal Booking'
                  : adminLang === 'en'
                  ? 'Add Manual Booking'
                  : 'Tambah Booking Manual'}
              </h3>
              <button type="button" onClick={() => setBkModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (adminBkConflict) return;
                  if (editingBkId) {
                    onUpdateBooking(editingBkId, newBk);
                    setEditingBkId(null);
                  } else {
                    onAddBooking(newBk);
                  }
                  setBkModalOpen(false);
                }}
              >
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Nama Klien</label>
                    <input
                      className="form-input"
                      required
                      value={newBk.clientName}
                      onChange={(e) => setNewBk({ ...newBk, clientName: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">No. WhatsApp</label>
                    <input
                      className="form-input"
                      required
                      value={newBk.phone}
                      onChange={(e) => setNewBk({ ...newBk, phone: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Tanggal Book (No. Booking)</label>
                    <input
                      type="date"
                      className="form-input"
                      value={newBk.bookingDate}
                      onChange={(e) => setNewBk({ ...newBk, bookingDate: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tanggal Acara</label>
                    <input
                      type="date"
                      className="form-input"
                      value={newBk.eventDate}
                      onChange={(e) => setNewBk({ ...newBk, eventDate: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Jam Acara</label>
                    <input
                      type="time"
                      className="form-input"
                      value={newBk.eventTime}
                      onChange={(e) => setNewBk({ ...newBk, eventTime: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Lokasi / Venue</label>
                    <input
                      className="form-input"
                      value={newBk.location}
                      onChange={(e) => setNewBk({ ...newBk, location: e.target.value })}
                    />
                  </div>
                </div>
                {adminBkConflict && (
                  <div
                    role="alert"
                    style={{
                      background: '#faf2f2',
                      border: '1px solid #e0b8b8',
                      color: '#8c2f2f',
                      borderRadius: 'var(--radius-sm)',
                      padding: '11px 13px',
                      marginBottom: 14,
                      fontSize: '0.8rem',
                      lineHeight: 1.5,
                    }}
                  >
                    <strong style={{ display: 'block', marginBottom: 3 }}>
                      {adminLang === 'en'
                        ? 'Schedule Conflict — Cannot Save Booking'
                        : 'Jadwal Bentrok — Tidak Dapat Disimpan'}
                    </strong>
                    {adminLang === 'en' ? (
                      <>
                        This date &amp; time overlaps with{' '}
                        <strong>{adminBkConflict.booking.clientName}</strong> (
                        {adminBkConflict.booking.service},{' '}
                        <strong>{adminBkConflict.range}</strong>). Please choose another
                        date or start time.
                      </>
                    ) : (
                      <>
                        Tanggal &amp; jam ini bentrok dengan jadwal{' '}
                        <strong>{adminBkConflict.booking.clientName}</strong> (
                        {adminBkConflict.booking.service},{' '}
                        <strong>{adminBkConflict.range}</strong>). Silakan pilih tanggal
                        atau jam mulai lain.
                      </>
                    )}
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Pilih Paket &amp; Harga</label>
                  <select
                    className="form-select"
                    value={newBk.service}
                    onChange={(e) => {
                      const selectedName = e.target.value;
                      const matched = siteContent.packages.find(
                        (pkg) => pkg.name === selectedName
                      );
                      setNewBk({
                        ...newBk,
                        service: selectedName,
                        ...(matched ? { totalPrice: matched.price } : {}),
                      });
                    }}
                  >
                    {siteContent.packages.map((pkg) => (
                      <option key={pkg.id} value={pkg.name}>
                        {pkg.name} — {formatIDR(pkg.price)}
                      </option>
                    ))}
                    {newBk.service &&
                      !siteContent.packages.some((pkg) => pkg.name === newBk.service) && (
                        <option value={newBk.service}>
                          {newBk.service} (Custom)
                        </option>
                      )}
                  </select>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 6 }}>
                    <span>{adminLang === 'en' ? 'DP Option:' : 'Pilihan DP:'}</span>
                    <select
                      className="form-select"
                      aria-label={adminLang === 'en' ? 'DP Percentage' : 'Persentase DP'}
                      value={newBk.dpPercent ?? 50}
                      onChange={(e) => {
                        const pct = Number(e.target.value);
                        setNewBk({ ...newBk, dpPercent: pct });
                      }}
                      style={{ width: 'auto', padding: '3px 22px 3px 8px', fontSize: '0.74rem', height: 28 }}
                    >
                      {DP_PERCENT_OPTIONS.map((pct) => (
                        <option key={pct} value={pct}>
                          {pct}%
                        </option>
                      ))}
                    </select>
                    <span>
                      DP {newBk.dpPercent ?? 50}%:{' '}
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {formatIDR(
                          Math.round(((newBk.totalPrice || 0) * (newBk.dpPercent ?? 50)) / 100)
                        )}
                      </strong>
                    </span>
                    <span>
                      · {adminLang === 'en' ? 'Settlement' : 'Pelunasan'} {100 - (newBk.dpPercent ?? 50)}%:{' '}
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {formatIDR(
                          Math.max(
                            0,
                            (newBk.totalPrice || 0) -
                              Math.round(((newBk.totalPrice || 0) * (newBk.dpPercent ?? 50)) / 100)
                          )
                        )}
                      </strong>
                    </span>
                  </div>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Total Harga (IDR)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={newBk.totalPrice}
                      onChange={(e) =>
                        setNewBk({ ...newBk, totalPrice: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">DP Masuk (IDR)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={newBk.dpPaid}
                      onChange={(e) => setNewBk({ ...newBk, dpPaid: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Catatan Makeup / Referensi Look</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={newBk.lookNotes}
                    onChange={(e) => setNewBk({ ...newBk, lookNotes: e.target.value })}
                  />
                </div>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={Boolean(adminBkConflict)}
                  style={{
                    width: '100%',
                    opacity: adminBkConflict ? 0.45 : 1,
                    cursor: adminBkConflict ? 'not-allowed' : 'pointer',
                  }}
                >
                  {adminBkConflict
                    ? adminLang === 'en'
                      ? 'Schedule Conflict — Pick Another Time'
                      : 'Jadwal Bentrok — Pilih Waktu Lain'
                    : editingBkId
                    ? adminLang === 'en'
                      ? 'Save Booking Changes'
                      : 'Simpan Perubahan Booking'
                    : adminLang === 'en'
                    ? 'Save Booking Schedule'
                    : 'Simpan Jadwal Booking'}
                </button>
              </form>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Modal: Per-Booking Payment (DP & Pelunasan) */}
      {paymentItem && (() => {
        const { dpPercent, settlementPercent, dpAmount, settlementAmount } =
          getBookingPaymentBreakdown(paymentItem);
        return (
          <div className="modal-overlay" onClick={() => setPaymentItem(null)}>
            <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>Payment — {paymentItem.clientName}</h3>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setPaymentItem(null)}
                  aria-label="Tutup modal payment"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {paymentItem.service} · {paymentItem.eventDate} · Total:{' '}
                  <strong style={{ color: 'var(--accent-gold-dark)' }}>
                    {formatIDR(paymentItem.totalPrice)}
                  </strong>
                </div>

                <div className="alert-item" style={{ background: 'var(--bg-ivory)', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>
                      DP {dpPercent}%
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>
                      {formatIDR(dpAmount)}
                    </div>
                  </div>
                  <span className={`badge ${paymentItem.dpPosted ? 'badge-ok' : 'badge-warn'}`}>
                    {paymentItem.dpPosted ? 'Sudah' : 'Belum'}
                  </span>
                  <button
                    type="button"
                    className={paymentItem.dpPosted ? 'btn-outline btn-sm' : 'btn-gold btn-sm'}
                    disabled={paymentItem.dpPosted}
                    onClick={() => {
                      onPostPayment(paymentItem.id, 'dp');
                      setPaymentItem({ ...paymentItem, dpPosted: true, dpPaid: Math.max(paymentItem.dpPaid, dpAmount) });
                    }}
                  >
                    {paymentItem.dpPosted ? 'Posted ✓' : 'Posting to Accounting'}
                  </button>
                </div>

                <div className="alert-item" style={{ background: 'var(--bg-ivory)', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>
                      Pelunasan {settlementPercent}%
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>
                      {formatIDR(settlementAmount)}
                    </div>
                  </div>
                  <span className={`badge ${paymentItem.settlementPosted ? 'badge-ok' : 'badge-warn'}`}>
                    {paymentItem.settlementPosted ? 'Sudah' : 'Belum'}
                  </span>
                  <button
                    type="button"
                    className={paymentItem.settlementPosted ? 'btn-outline btn-sm' : 'btn-gold btn-sm'}
                    disabled={paymentItem.settlementPosted}
                    onClick={() => {
                      onPostPayment(paymentItem.id, 'settlement');
                      setPaymentItem({ ...paymentItem, settlementPosted: true, dpPaid: paymentItem.totalPrice });
                    }}
                  >
                    {paymentItem.settlementPosted ? 'Posted ✓' : 'Posting to Accounting'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal: Edit Tampilan Menu (Ringkasan s/d Profile) */}
      {labelModalOpen && (
        <div className="modal-backdrop" onClick={() => setLabelModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Edit Tampilan &amp; Kata Menu</h3>
              <button
                type="button"
                onClick={() => setLabelModalOpen(false)}
                aria-label="Tutup edit tampilan"
              >
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  marginBottom: 16,
                }}
              >
                {(
                  [
                    ['overview', 'Ringkasan'],
                    ['bookings', 'Booking'],
                    ['inventory', 'Inventory'],
                    ['finance', 'Keuangan'],
                    ['tasks', 'Tugas'],
                    ['cms', 'Edit'],
                    ['profile', 'Profile'],
                  ] as const
                ).map(([tabKey, fallbackTitle]) => (
                  <button
                    key={tabKey}
                    type="button"
                    className={`filter-btn ${labelEditTab === tabKey ? 'active' : ''}`}
                    style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                    onClick={() => setLabelEditTab(tabKey)}
                  >
                    {draftLabels[tabKey].mobileLabel || fallbackTitle}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSaveSiteContent({
                    ...siteContent,
                    adminLabels: draftLabels,
                  });
                  setLabelModalOpen(false);
                }}
              >
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Nama Menu (Sidebar Desktop)</label>
                    <input
                      className="form-input"
                      required
                      value={draftLabels[labelEditTab].navLabel}
                      onChange={(e) =>
                        setDraftLabels({
                          ...draftLabels,
                          [labelEditTab]: {
                            ...draftLabels[labelEditTab],
                            navLabel: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nama Tab (Menu Bawah HP)</label>
                    <input
                      className="form-input"
                      required
                      value={draftLabels[labelEditTab].mobileLabel}
                      onChange={(e) =>
                        setDraftLabels({
                          ...draftLabels,
                          [labelEditTab]: {
                            ...draftLabels[labelEditTab],
                            mobileLabel: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Judul Halaman</label>
                  <input
                    className="form-input"
                    required
                    value={draftLabels[labelEditTab].pageTitle}
                    onChange={(e) =>
                      setDraftLabels({
                        ...draftLabels,
                        [labelEditTab]: {
                          ...draftLabels[labelEditTab],
                          pageTitle: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Subjudul / Deskripsi Halaman</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={draftLabels[labelEditTab].pageSubtitle}
                    onChange={(e) =>
                      setDraftLabels({
                        ...draftLabels,
                        [labelEditTab]: {
                          ...draftLabels[labelEditTab],
                          pageSubtitle: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                {DEFAULT_ADMIN_LABELS[labelEditTab].panelTitle !== undefined && (
                  <div className="form-group">
                    <label className="form-label">Judul Kotak / Panel Utama</label>
                    <input
                      className="form-input"
                      value={draftLabels[labelEditTab].panelTitle || ''}
                      onChange={(e) =>
                        setDraftLabels({
                          ...draftLabels,
                          [labelEditTab]: {
                            ...draftLabels[labelEditTab],
                            panelTitle: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                )}
                {(DEFAULT_ADMIN_LABELS[labelEditTab].card1Label !== undefined ||
                  DEFAULT_ADMIN_LABELS[labelEditTab].card2Label !== undefined) && (
                  <div className="form-grid">
                    {DEFAULT_ADMIN_LABELS[labelEditTab].card1Label !== undefined && (
                      <div className="form-group">
                        <label className="form-label">Judul Kotak 1</label>
                        <input
                          className="form-input"
                          value={draftLabels[labelEditTab].card1Label || ''}
                          onChange={(e) =>
                            setDraftLabels({
                              ...draftLabels,
                              [labelEditTab]: {
                                ...draftLabels[labelEditTab],
                                card1Label: e.target.value,
                              },
                            })
                          }
                        />
                      </div>
                    )}
                    {DEFAULT_ADMIN_LABELS[labelEditTab].card2Label !== undefined && (
                      <div className="form-group">
                        <label className="form-label">Judul Kotak 2</label>
                        <input
                          className="form-input"
                          value={draftLabels[labelEditTab].card2Label || ''}
                          onChange={(e) =>
                            setDraftLabels({
                              ...draftLabels,
                              [labelEditTab]: {
                                ...draftLabels[labelEditTab],
                                card2Label: e.target.value,
                              },
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                )}
                {(DEFAULT_ADMIN_LABELS[labelEditTab].card3Label !== undefined ||
                  DEFAULT_ADMIN_LABELS[labelEditTab].card4Label !== undefined) && (
                  <div className="form-grid">
                    {DEFAULT_ADMIN_LABELS[labelEditTab].card3Label !== undefined && (
                      <div className="form-group">
                        <label className="form-label">Judul Kotak 3</label>
                        <input
                          className="form-input"
                          value={draftLabels[labelEditTab].card3Label || ''}
                          onChange={(e) =>
                            setDraftLabels({
                              ...draftLabels,
                              [labelEditTab]: {
                                ...draftLabels[labelEditTab],
                                card3Label: e.target.value,
                              },
                            })
                          }
                        />
                      </div>
                    )}
                    {DEFAULT_ADMIN_LABELS[labelEditTab].card4Label !== undefined && (
                      <div className="form-group">
                        <label className="form-label">Judul Kotak 4</label>
                        <input
                          className="form-input"
                          value={draftLabels[labelEditTab].card4Label || ''}
                          onChange={(e) =>
                            setDraftLabels({
                              ...draftLabels,
                              [labelEditTab]: {
                                ...draftLabels[labelEditTab],
                                card4Label: e.target.value,
                              },
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() =>
                      setDraftLabels({
                        ...draftLabels,
                        [labelEditTab]: DEFAULT_ADMIN_LABELS[labelEditTab],
                      })
                    }
                  >
                    Reset Menu Ini
                  </button>
                  <button type="submit" className="btn-primary btn-sm">
                    Simpan Tampilan
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Template Pesan WA Invoice (DP & Pelunasan) */}
      {waGreetingModalOpen && (() => {
        const isDp = waGreetingTab === 'dp';
        const activeTemplate = isDp ? waGreetingDraftDp : waGreetingDraftSettlement;
        const setActiveTemplate = isDp ? setWaGreetingDraftDp : setWaGreetingDraftSettlement;
        const sampleBooking = bookings[0];
        const sampleCode = sampleBooking ? formatBookingCode(sampleBooking) : 'BK-001-XII-26-234';
        const sampleInvNo = isDp ? `INV-DP-${sampleCode}` : `INV-PL-${sampleCode}`;
        const sampleAmount = sampleBooking
          ? formatIDR(
              isDp
                ? Math.round((sampleBooking.totalPrice || 0) * 0.5)
                : Math.max(0, (sampleBooking.totalPrice || 0) - Math.round((sampleBooking.totalPrice || 0) * 0.5))
            )
          : formatIDR(600000);
        const samplePreview = renderInvoiceWaGreeting(activeTemplate, {
          clientName: sampleBooking?.clientName || 'AYU',
          service: sampleBooking?.service || 'Graduation & Party',
          bookingId: sampleCode,
          invoiceNo: sampleInvNo,
          amount: sampleAmount,
          status: printSettings.invoice.paidLabel || 'PAID',
          paymentDate: formatEnglishDate(
            (isDp ? sampleBooking?.dpPaidDate : sampleBooking?.settlementPaidDate) || '2026-12-27'
          ),
          stageLabel: isDp ? '50% Down Payment (DP)' : '50% Final Settlement',
          brandName: siteContent.brandName || 'Makeupartist.byagnayu',
        });
        const placeholders = [
          { token: '{clientName}', label: adminLang === 'en' ? 'Client Name' : 'Nama Klien' },
          { token: '{service}', label: adminLang === 'en' ? 'Package' : 'Paket' },
          { token: '{bookingId}', label: 'Booking ID' },
          { token: '{invoiceNo}', label: 'Invoice No' },
          { token: '{amount}', label: adminLang === 'en' ? 'Amount' : 'Nominal' },
          { token: '{status}', label: 'Status' },
          { token: '{paymentDate}', label: adminLang === 'en' ? 'Payment Date' : 'Tgl Bayar' },
          { token: '{brandName}', label: 'Brand' },
        ];
        return (
          <div className="modal-backdrop" onClick={() => setWaGreetingModalOpen(false)}>
            <div
              className="modal-card"
              style={{ maxWidth: 640 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <MessageSquare size={17} />
                  {adminLang === 'en'
                    ? 'WhatsApp Invoice Greeting Template'
                    : 'Template Pesan WA Invoice'}
                </h3>
                <button
                  type="button"
                  onClick={() => setWaGreetingModalOpen(false)}
                  aria-label={adminLang === 'en' ? 'Close' : 'Tutup'}
                >
                  <X size={20} />
                </button>
              </div>
              <div className="modal-body">
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 14, lineHeight: 1.5 }}>
                  {adminLang === 'en'
                    ? 'This message is sent automatically together with the PDF when you click WA on a client’s DP or Settlement invoice.'
                    : 'Pesan ini otomatis terisi bersama file PDF saat Anda klik tombol WA di kolom Invoice DP atau Pelunasan klien.'}
                </p>

                <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                  <button
                    type="button"
                    className={`filter-btn ${waGreetingTab === 'dp' ? 'active' : ''}`}
                    style={{ padding: '7px 14px', fontSize: '0.78rem' }}
                    onClick={() => setWaGreetingTab('dp')}
                  >
                    {adminLang === 'en' ? 'DP Invoice (50%)' : 'Invoice DP (50%)'}
                  </button>
                  <button
                    type="button"
                    className={`filter-btn ${waGreetingTab === 'settlement' ? 'active' : ''}`}
                    style={{ padding: '7px 14px', fontSize: '0.78rem' }}
                    onClick={() => setWaGreetingTab('settlement')}
                  >
                    {adminLang === 'en' ? 'Settlement Invoice (50%)' : 'Invoice Pelunasan (50%)'}
                  </button>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                    {adminLang === 'en'
                      ? 'Auto-fill variables (click to insert):'
                      : 'Variabel otomatis (klik untuk sisipkan):'}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {placeholders.map((p) => (
                      <button
                        key={p.token}
                        type="button"
                        className="btn-outline btn-sm"
                        style={{ padding: '3px 8px', fontSize: '0.68rem', height: 'auto' }}
                        onClick={() =>
                          setActiveTemplate((prev) =>
                            prev ? `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${p.token}` : p.token
                          )
                        }
                        title={p.label}
                      >
                        {p.token}
                      </button>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSavePrintSettings({
                      ...printSettings,
                      invoice: {
                        ...printSettings.invoice,
                        waGreetingDp: waGreetingDraftDp.trim() || DEFAULT_INVOICE_WA_GREETING_DP,
                        waGreetingSettlement:
                          waGreetingDraftSettlement.trim() || DEFAULT_INVOICE_WA_GREETING_SETTLEMENT,
                      },
                    });
                    setWaGreetingModalOpen(false);
                  }}
                >
                  <div className="form-group">
                    <label className="form-label">
                      {isDp
                        ? adminLang === 'en'
                          ? 'Greeting Message — 50% DP Invoice'
                          : 'Pesan Sambutan — Invoice DP 50%'
                        : adminLang === 'en'
                        ? 'Greeting Message — 50% Settlement Invoice'
                        : 'Pesan Sambutan — Invoice Pelunasan 50%'}
                    </label>
                    <textarea
                      className="form-textarea"
                      rows={9}
                      style={{ fontFamily: 'inherit', fontSize: '0.8rem', lineHeight: 1.5 }}
                      value={activeTemplate}
                      onChange={(e) => setActiveTemplate(e.target.value)}
                      required
                    />
                  </div>

                  <div
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 10,
                      padding: '10px 12px',
                      marginBottom: 16,
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        color: 'var(--text-muted)',
                        marginBottom: 6,
                      }}
                    >
                      {adminLang === 'en' ? 'Live WhatsApp Preview' : 'Pratinjau Pesan WhatsApp'}
                    </div>
                    <pre
                      style={{
                        margin: 0,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        fontFamily: 'inherit',
                        fontSize: '0.76rem',
                        lineHeight: 1.5,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {samplePreview}
                    </pre>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() =>
                        setActiveTemplate(
                          isDp ? DEFAULT_INVOICE_WA_GREETING_DP : DEFAULT_INVOICE_WA_GREETING_SETTLEMENT
                        )
                      }
                    >
                      {adminLang === 'en' ? 'Reset Default' : 'Reset Default'}
                    </button>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn-outline btn-sm"
                        onClick={() => setWaGreetingModalOpen(false)}
                      >
                        {adminLang === 'en' ? 'Cancel' : 'Batal'}
                      </button>
                      <button type="submit" className="btn-primary btn-sm">
                        {adminLang === 'en' ? 'Save Template' : 'Simpan Template'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal: Pesan WA Per-Klien (Salin / Edit / Download PDF / Kirim WA) */}
      {clientWaModal && (() => {
        const studioForModal = {
          brandName: siteContent.brandName,
          phone: siteContent.footerPhone,
          instagram: siteContent.footerInstagram,
          email: siteContent.footerEmail,
          invoiceSettings: printSettings.invoice,
        };
        const handleCopyClientMsg = async () => {
          try {
            await navigator.clipboard.writeText(clientWaModal.message);
            setClientWaCopied(true);
            setTimeout(() => setClientWaCopied(false), 2600);
          } catch {
            // Fallback select
          }
        };
        const handleDownloadClientInvPdf = () => {
          const { blob, filename } = generateInvoicePdfBlob(
            clientWaModal.booking,
            clientWaModal.bookingCode,
            clientWaModal.stage,
            studioForModal
          );
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        };
        return (
          <div className="modal-backdrop" onClick={() => setClientWaModal(null)}>
            <div
              className="modal-card"
              style={{ maxWidth: 560 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <MessageSquare size={17} />
                  {adminLang === 'en' ? 'Client WhatsApp Message' : 'Pesan WA Klien'}
                </h3>
                <button
                  type="button"
                  onClick={() => setClientWaModal(null)}
                  aria-label={adminLang === 'en' ? 'Close' : 'Tutup'}
                >
                  <X size={20} />
                </button>
              </div>
              <div className="modal-body">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginBottom: 12,
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.76rem',
                  }}
                >
                  <div>
                    <strong>{clientWaModal.booking.clientName}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)' }}>· {clientWaModal.invNo}</span>
                  </div>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: '#EAF4EE',
                      color: '#245A3A',
                      border: '1px solid #BFD8C8',
                    }}
                  >
                    {(() => {
                      const { dpPercent, settlementPercent } = getBookingPaymentBreakdown(
                        clientWaModal.booking
                      );
                      return clientWaModal.stage === 'dp'
                        ? adminLang === 'en'
                          ? `DP ${dpPercent}% Invoice`
                          : `Invoice DP ${dpPercent}%`
                        : adminLang === 'en'
                        ? `Settlement ${settlementPercent}% Invoice`
                        : `Invoice Pelunasan ${settlementPercent}%`;
                    })()}
                  </span>
                </div>

                {clientWaCopied && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      color: '#245A3A',
                      marginBottom: 8,
                    }}
                  >
                    <Check size={14} />
                    {adminLang === 'en'
                      ? 'Copied to clipboard! Ready to paste into WhatsApp.'
                      : 'Pesan sudah tersalin! Siap ditempel (paste) ke WhatsApp.'}
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">
                    {adminLang === 'en'
                      ? 'Message for this client (editable before copying):'
                      : 'Pesan khusus klien ini (bisa diedit sebelum disalin):'}
                  </label>
                  <textarea
                    className="form-textarea"
                    rows={10}
                    style={{ fontFamily: 'inherit', fontSize: '0.8rem', lineHeight: 1.5 }}
                    value={clientWaModal.message}
                    onChange={(e) =>
                      setClientWaModal({ ...clientWaModal, message: e.target.value })
                    }
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    onClick={handleDownloadClientInvPdf}
                  >
                    <Download size={14} />
                    {adminLang === 'en' ? 'Download PDF' : 'Download PDF'}
                  </button>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                      onClick={() => void handleCopyClientMsg()}
                    >
                      {clientWaCopied ? <Check size={14} /> : <Copy size={14} />}
                      {clientWaCopied
                        ? adminLang === 'en'
                          ? 'Copied!'
                          : 'Tersalin!'
                        : adminLang === 'en'
                        ? 'Copy Message'
                        : 'Salin Pesan'}
                    </button>
                    <button
                      type="button"
                      className="btn-gold btn-sm"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                      onClick={() =>
                        void sendInvoicePdfToWhatsApp(
                          clientWaModal.booking,
                          clientWaModal.bookingCode,
                          clientWaModal.stage,
                          studioForModal,
                          clientWaModal.message
                        )
                      }
                    >
                      <Send size={14} />
                      {adminLang === 'en' ? 'Open WA' : 'Kirim WA'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Fixed Mobile PWA Bottom Icon Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Navigasi bawah mobile">
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          <LayoutDashboard size={19} />
          <span>{labels.overview.mobileLabel}</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'bookings' ? 'active' : ''}`}
          onClick={() => setActiveTab('bookings')}
        >
          <Calendar size={19} />
          <span>{labels.bookings.mobileLabel}</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'inventory' ? 'active' : ''}`}
          onClick={() => setActiveTab('inventory')}
        >
          <Package size={19} />
          {restockItems.length > 0 && (
            <span className="mobile-tab-badge">{restockItems.length}</span>
          )}
          <span>{labels.inventory.mobileLabel}</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'finance' ? 'active' : ''}`}
          onClick={() => setActiveTab('finance')}
        >
          <Wallet size={19} />
          <span>{labels.finance.mobileLabel}</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
          onClick={() => setActiveTab('tasks')}
        >
          <CheckSquare size={18} />
          <span>{labels.tasks.mobileLabel}</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'cms' ? 'active' : ''}`}
          onClick={() => setActiveTab('cms')}
        >
          <FileEdit size={18} />
          <span>{labels.cms.mobileLabel}</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          <User size={18} />
          <span>{labels.profile.mobileLabel}</span>
        </button>
      </nav>

      <AiAssistantWidget
        mode="studio"
        lang={adminLang}
        brandName={siteContent.brandName}
        phone={siteContent.footerPhone}
        instagram={siteContent.footerInstagram}
        address={siteContent.footerAddress}
        hours={siteContent.footerHours}
        packages={siteContent.packages}
      />
    </div>
  );
};
