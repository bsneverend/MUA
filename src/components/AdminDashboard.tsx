import React, { useMemo, useState } from 'react';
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
  Paperclip,
  Send,
  Mail,
} from 'lucide-react';
import {
  formatEnglishDate,
  sendInvoicePdfToEmail,
  sendInvoicePdfToWhatsApp,
} from '../utils/invoicePdf';
import {
  DEFAULT_ADMIN_LABELS,
  BRAND_TIERS,
  PRODUCT_TYPES,
  WORLD_COUNTRIES,
  MONTHLY_STATS,
  formatIDR,
  type AdminLabels,
  type BookingItem,
  type InventoryItem,
  type ExpenseItem,
  type SiteContent,
  type RestockEntry,
} from '../data/studioData';
import { CmsEditor } from './CmsEditor';
import { StudioCalendar } from './StudioCalendar';

interface AdminDashboardProps {
  bookings: BookingItem[];
  inventory: InventoryItem[];
  expenses: ExpenseItem[];
  siteContent: SiteContent;
  userEmail?: string | null;
  syncStatus?: string | null;
  onSyncToCloud: () => void;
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
    expenseMeta?: {
      category?: ExpenseItem['category'];
      description?: string;
      receiptImage?: string;
    }
  ) => void;
  onUpdateInventory: (id: string, updated: Partial<InventoryItem>) => void;
  onRecordRestock: (id: string, entry: RestockEntry) => void;
  onDeleteInventory: (id: string) => void;
  onAddExpense: (expense: Omit<ExpenseItem, 'id'>) => void;
  onUpdateExpense: (id: string, updated: Partial<ExpenseItem>) => void;
  onDeleteExpense: (id: string) => void;
}

type AdminTab = 'overview' | 'bookings' | 'inventory' | 'finance' | 'cms' | 'profile';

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
  userEmail,
  syncStatus,
  onSyncToCloud,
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
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [labelModalOpen, setLabelModalOpen] = useState(false);
  const [labelEditTab, setLabelEditTab] = useState<AdminTab>('overview');
  const [draftLabels, setDraftLabels] = useState<AdminLabels>(DEFAULT_ADMIN_LABELS);

  const labels = useMemo<AdminLabels>(() => {
    const custom = siteContent.adminLabels;
    return {
      overview: { ...DEFAULT_ADMIN_LABELS.overview, ...(custom?.overview || {}) },
      bookings: { ...DEFAULT_ADMIN_LABELS.bookings, ...(custom?.bookings || {}) },
      inventory: { ...DEFAULT_ADMIN_LABELS.inventory, ...(custom?.inventory || {}) },
      finance: { ...DEFAULT_ADMIN_LABELS.finance, ...(custom?.finance || {}) },
      cms: { ...DEFAULT_ADMIN_LABELS.cms, ...(custom?.cms || {}) },
      profile: { ...DEFAULT_ADMIN_LABELS.profile, ...(custom?.profile || {}) },
    };
  }, [siteContent.adminLabels]);

  const openEditLabelsModal = (tab: AdminTab) => {
    setLabelEditTab(tab);
    setDraftLabels(labels);
    setLabelModalOpen(true);
  };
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
  const [financePeriod, setFinancePeriod] = useState<'all' | 'week' | 'month' | 'year'>('month');

  const [newInv, setNewInv] = useState({
    name: '',
    brand: '',
    category: 'High End',
    brandCountry: 'Prancis (France)',
    productType: 'Foundation',
    shade: '',
    stock: 2,
    minStock: 2,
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
    const dpAmount = Math.round(b.totalPrice * 0.5);
    const settlementAmount = b.totalPrice - dpAmount;
    const isDp = stage === 'dp';
    const amount = isDp ? dpAmount : settlementAmount;
    const isPaid = isDp
      ? Boolean(b.dpLunas || b.dpPosted)
      : Boolean(b.settlementLunas || b.settlementPosted);
    const stageLabel = isDp ? '50% Down Payment (DP)' : '50% Final Payment';
    const stageShort = isDp ? '50% Down Payment' : '50% Final Payment';
    const invNo = `INV-${isDp ? 'DP' : 'LS'}-${bookingCode}`;
    const paymentDateIso = isDp ? b.dpPaidDate : b.settlementPaidDate;
    const paymentDateEn = formatEnglishDate(paymentDateIso);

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
        <div class="brand">${siteContent.brandName}</div>
        <div class="brand-sub">Luxury Bridal &amp; Editorial Makeup Studio</div>
        <div class="brand-sub">${siteContent.footerEmail}${siteContent.footerPhone ? ` · ${siteContent.footerPhone}` : ''}</div>
      </div>
      <div class="inv-title">
        <h1>INVOICE</h1>
        <div><strong>${invNo}</strong></div>
        <div>Payment Date: ${paymentDateEn}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <div class="label">Billed To</div>
        <div><strong>${b.clientName}</strong></div>
        <div>${b.phone}</div>
        <div>${b.location}</div>
      </div>
      <div style="text-align:right">
        <div class="label">Booking ID &amp; Schedule</div>
        <div><strong>${bookingCode}</strong></div>
        <div>Booked On: ${formatEnglishDate(b.bookingDate)}</div>
        <div>Event: ${b.eventDate} · ${b.eventTime} WIB</div>
        <div style="margin-top:6px"><span class="badge">${isPaid ? 'PAID' : 'UNPAID'}</span></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Service Description</th>
          <th class="right">Amount</th>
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
                ? `50% Down Payment (<strong>${formatIDR(dpAmount)}</strong>) received · ${formatEnglishDate(b.dpPaidDate)}`
                : '50% Down Payment not yet recorded.'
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

    <div class="plain-section">
      <div class="plain-title">Payment Method (Bank Transfer)</div>
      <div>Bank Mandiri · a.n. I Gusti Agung Ayu Iswara · Account No: 1450015803519</div>
    </div>

    <div class="plain-section">
      <div class="plain-title">Terms &amp; Conditions</div>
      <ul>
        <li>Slot is secured upon receipt of a 50% down payment (DP).</li>
        <li>Cancellations result in forfeiture of the down payment (non-refundable).</li>
        <li>Final payment is due no later than H-1 at 17:00 WIB.</li>
      </ul>
    </div>

    <div class="footer">
      Thank you for trusting Makeupartist.byagnayu with your special moment.
    </div>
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
      minStock: 2,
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
    type: 'expense' as 'expense' | 'income',
    category: 'Restock Kosmetik' as ExpenseItem['category'],
    description: '',
    amount: 0,
    receiptImage: '',
  });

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

  const [sendingEmailKey, setSendingEmailKey] = useState<string | null>(null);

  const studioInfo = useMemo(
    () => ({
      brandName: siteContent.brandName,
      email: siteContent.footerEmail,
      phone: siteContent.footerPhone || '',
    }),
    [siteContent.brandName, siteContent.footerEmail, siteContent.footerPhone]
  );

  const [companyDraft, setCompanyDraft] = useState({
    brandName: siteContent.brandName,
    footerEmail: siteContent.footerEmail,
    footerPhone: siteContent.footerPhone || '',
    footerInstagram: siteContent.footerInstagram,
    footerAddress: siteContent.footerAddress,
    footerHours: siteContent.footerHours,
  });
  const [companySavedMsg, setCompanySavedMsg] = useState<string | null>(null);

  React.useEffect(() => {
    setCompanyDraft({
      brandName: siteContent.brandName,
      footerEmail: siteContent.footerEmail,
      footerPhone: siteContent.footerPhone || '',
      footerInstagram: siteContent.footerInstagram,
      footerAddress: siteContent.footerAddress,
      footerHours: siteContent.footerHours,
    });
  }, [
    siteContent.brandName,
    siteContent.footerEmail,
    siteContent.footerPhone,
    siteContent.footerInstagram,
    siteContent.footerAddress,
    siteContent.footerHours,
  ]);

  const handleSendInvoiceEmail = async (
    b: BookingItem,
    bookingCode: string,
    stage: 'dp' | 'settlement'
  ) => {
    const key = `${b.id}-${stage}`;
    setSendingEmailKey(key);
    try {
      const result = await sendInvoicePdfToEmail(b, bookingCode, stage, studioInfo);
      if (result.ok) {
        alert(`✓ PDF Invoice berhasil dikirim otomatis ke ${result.to}`);
      } else {
        alert(result.error || 'Gagal mengirim email invoice.');
      }
    } catch {
      alert('Gagal menghubungi server untuk mengirim email.');
    } finally {
      setSendingEmailKey(null);
    }
  };

  const [newBk, setNewBk] = useState({
    clientName: '',
    phone: '',
    clientEmail: '',
    bookingDate: getTodayIso(),
    eventDate: '2027-01-20',
    eventTime: '06:00',
    service: 'Signature Bridal',
    location: '',
    totalPrice: 7500000,
    dpPaid: 3750000,
    status: 'DP Diterima' as BookingItem['status'],
    lookNotes: '',
  });

  const restockItems = useMemo(
    () => inventory.filter((item) => item.stock <= item.minStock),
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
        (sum, i) => sum + Math.max(1, i.minStock - i.stock + 1) * i.unitPrice,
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

  const filteredLedger = useMemo(() => {
    if (ledgerFilter === 'all') return ledgerEntries;
    return ledgerEntries.filter((row) => row.type === ledgerFilter);
  }, [ledgerEntries, ledgerFilter]);

  // Period breakdown helper (Week / Month / Year)
  const periodSummaries = useMemo(() => {
    const getWeekKey = (dateStr: string) => {
      const dt = new Date(`${dateStr}T00:00:00`);
      if (Number.isNaN(dt.getTime())) return dateStr;
      const start = new Date(dt.getFullYear(), 0, 1);
      const dayOfYear = Math.floor((dt.getTime() - start.getTime()) / 86400000) + 1;
      const weekNum = Math.ceil(dayOfYear / 7);
      return `${dt.getFullYear()} · Minggu ${String(weekNum).padStart(2, '0')}`;
    };

    const groups: Record<
      string,
      { label: string; income: number; expense: number; count: number }
    > = {};

    for (const row of ledgerEntries) {
      let key = 'Semua Periode';
      if (financePeriod === 'week') {
        key = getWeekKey(row.date);
      } else if (financePeriod === 'month') {
        key = row.date ? row.date.slice(0, 7) : 'Tanpa Tanggal';
      } else if (financePeriod === 'year') {
        key = row.date ? row.date.slice(0, 4) : 'Tanpa Tanggal';
      }
      if (!groups[key]) {
        groups[key] = { label: key, income: 0, expense: 0, count: 0 };
      }
      if (row.type === 'income') groups[key].income += row.amount;
      else groups[key].expense += row.amount;
      groups[key].count += 1;
    }

    return Object.values(groups).sort((a, b) => b.label.localeCompare(a.label));
  }, [ledgerEntries, financePeriod]);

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
    const matchesRestock = !onlyRestock || item.stock <= item.minStock;
    return matchesSearch && matchesRestock;
  });

  const getStockBadge = (item: InventoryItem) => {
    if (item.stock <= 0) return <span className="badge badge-danger">Stok Habis</span>;
    if (item.stock <= item.minStock)
      return <span className="badge badge-warn">Segera Restock</span>;
    return <span className="badge badge-ok">Stok Aman</span>;
  };

  const maxMonthlyVal = Math.max(...MONTHLY_STATS.map((m) => m.income), 1);

  return (
    <div className="admin-shell">
      {/* Compact Mobile PWA Topbar */}
      <header className="mobile-admin-topbar">
        <div className="brand-name" style={{ fontSize: '0.96rem', color: '#f5f5f5', letterSpacing: '0.06em' }}>
          {siteContent.brandName}
        </div>
        <button
          type="button"
          onClick={onBackToSite}
          aria-label="Website Publik"
          style={{ color: '#e5e5e5', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.74rem' }}
        >
          <ArrowLeft size={15} /> Web
        </button>
      </header>

      {/* Sidebar (Desktop) */}
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <div className="brand-name" style={{ fontSize: '0.9rem', color: '#f5f5f5', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>
            {siteContent.brandName}
          </div>
          <div className="brand-sub" style={{ color: 'rgba(245,245,245,0.45)' }}>
            Studio Management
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
              Website Publik
            </span>
          </button>
          <button type="button" className="sidebar-link" onClick={onLogout}>
            <span className="sidebar-link-left">
              <LogOut size={16} />
              Keluar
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
            <button
              type="button"
              className="btn-outline btn-sm"
              title={`Edit nama & narasi menu ${labels[activeTab].navLabel}`}
              onClick={() => openEditLabelsModal(activeTab)}
            >
              <Pencil size={14} />
              Edit Tampilan
            </button>
            {activeTab === 'finance' && (
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => window.print()}
              >
                <Printer size={15} />
                Cetak / PDF
              </button>
            )}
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
                    clientEmail: '',
                    bookingDate: getTodayIso(),
                    eventDate: '2027-01-20',
                    eventTime: '06:00',
                    service: defaultPkg?.name || 'Signature Bridal',
                    location: '',
                    totalPrice: defaultPkg?.price ?? 0,
                    dpPaid: 0,
                    status: 'On Process',
                    lookNotes: '',
                  });
                  setBkModalOpen(true);
                }}
              >
                <Plus size={15} />
                Booking Baru
              </button>
            )}
            {activeTab === 'inventory' && (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={openAddInventory}
              >
                <Plus size={15} />
                Tambah Item Kit
              </button>
            )}
            {activeTab === 'finance' && (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => {
                  setEditingExpId(null);
                  setSyncToInventory(true);
                  setSyncInvId(inventory[0]?.id || '__NEW__');
                  setSyncInvQty(1);
                  setNewJournalInv({ brand: '', name: '', unit: 'pcs' });
                  setSyncToBooking(true);
                  setSyncBookingId(bookings[0]?.id || '');
                  setNewExp({
                    date: new Date().toISOString().slice(0, 10),
                    type: 'expense',
                    category: 'Restock Kosmetik',
                    description: '',
                    amount: 0,
                    receiptImage: '',
                  });
                  setExpModalOpen(true);
                }}
              >
                <Plus size={15} />
                Entri Jurnal
              </button>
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
              buildGoogleCalendarUrl={buildGoogleCalendarUrl}
            />

            <div className="overview-digest-grid">
              <div className="digest-card">
                <div className="digest-header">
                  <span className="digest-title">Booking Terdekat</span>
                  <button
                    type="button"
                    className="digest-link"
                    onClick={() => setActiveTab('bookings')}
                  >
                    Lihat semua
                  </button>
                </div>
                {upcomingBookings.length === 0 ? (
                  <div className="digest-empty">Belum ada jadwal booking aktif.</div>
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
                            {isPaidFull ? 'Lunas' : hasDp ? 'DP' : 'Belum'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="digest-card">
                <div className="digest-header">
                  <span className="digest-title">Perlu Restock ({restockItems.length})</span>
                  <button
                    type="button"
                    className="digest-link"
                    onClick={() => setActiveTab('inventory')}
                  >
                    Kelola
                  </button>
                </div>
                {restockItems.length === 0 ? (
                  <div className="digest-empty">
                    {inventory.length === 0
                      ? 'Belum ada data inventory.'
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
                            Sisa {item.stock}/{item.minStock} {item.unit}
                          </div>
                        </div>
                        <span
                          className={`badge ${item.stock <= 0 ? 'badge-danger' : 'badge-warn'}`}
                        >
                          {item.stock <= 0 ? 'Habis' : 'Menipis'}
                        </span>
                      </div>
                    ))}
                    <div className="digest-kv-row" style={{ paddingTop: 4 }}>
                      <span className="digest-kv-label">Estimasi restock</span>
                      <span className="digest-kv-value">{formatIDR(estRestockCost)}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="digest-card">
                <div className="digest-header">
                  <span className="digest-title">Ringkasan Keuangan</span>
                  <button
                    type="button"
                    className="digest-link"
                    onClick={() => setActiveTab('finance')}
                  >
                    Buka laporan
                  </button>
                </div>
                <div className="digest-list">
                  <div className="digest-kv-row">
                    <span className="digest-kv-label">Pemasukan ({incomeCount})</span>
                    <span className="digest-kv-value" style={{ color: '#2f6b47' }}>
                      {formatIDR(totalIncome)}
                    </span>
                  </div>
                  <div className="digest-kv-row">
                    <span className="digest-kv-label">Pengeluaran ({expenseCount})</span>
                    <span className="digest-kv-value">{formatIDR(totalExpenses)}</span>
                  </div>
                  <div className="digest-kv-row" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8 }}>
                    <span className="digest-kv-label">Laba Bersih (Kas)</span>
                    <span className="digest-kv-value">{formatIDR(totalIncome - totalExpenses)}</span>
                  </div>
                  <div className="digest-kv-row">
                    <span className="digest-kv-label">Piutang ({receivables.length} booking)</span>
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
                <span className="simple-stat-sub">{bookings.length} total klien</span>
              </div>

              <div className="simple-stat-item">
                <span className="simple-stat-label">{labels.overview.card2Label}</span>
                <span className="simple-stat-value">{formatIDR(totalDpCollected)}</span>
                <span className="simple-stat-sub">
                  Piutang {formatIDR(Math.max(0, totalRevenue - totalDpCollected))}
                </span>
              </div>

              <div className="simple-stat-item">
                <span className="simple-stat-label">{labels.overview.card3Label}</span>
                <span className="simple-stat-value">{formatIDR(totalKitValue)}</span>
                <span className="simple-stat-sub">{inventory.length} SKU produk &amp; kuas</span>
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
                  aria-label="Sortir booking"
                >
                  <option value="book-asc">Sortir: No. Book (Kecil–Besar)</option>
                  <option value="book-desc">Sortir: No. Book (Besar–Kecil)</option>
                  <option value="date-asc">Sortir: Tanggal Terdekat</option>
                  <option value="date-desc">Sortir: Tanggal Terjauh</option>
                  <option value="name">Sortir: Nama A–Z</option>
                  <option value="price-desc">Sortir: Harga Tertinggi</option>
                  <option value="status">Sortir: Status</option>
                </select>
                <div className="search-box">
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Cari nama klien, paket, venue..."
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
                    <th style={{ width: '19%', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>Klien &amp; Jadwal</th>
                    <th style={{ width: '16%', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>Paket &amp; Look</th>
                    <th style={{ width: '41%', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>Payment</th>
                    <th style={{ width: '16%', borderRight: '1px solid var(--border-subtle)', padding: '12px 10px' }}>Status &amp; H-1</th>
                    <th style={{ width: '8%', textAlign: 'center', padding: '12px 8px' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map((b) => {
                    const bookingCode = formatBookingCode(b);
                    const dpAmount = Math.round(b.totalPrice * 0.5);
                    const settlementAmount = b.totalPrice - dpAmount;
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
                          {b.phone}
                        </div>
                        {b.clientEmail && (
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                            {b.clientEmail}
                          </div>
                        )}
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                          {b.location}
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
                              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                <span style={{ color: 'var(--text-muted)' }}>DP 50%:</span>{' '}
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
                                  <option value="belum">Belum</option>
                                  <option value="lunas">Lunas</option>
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
                                      ? 'Sudah diposting ke Keuangan'
                                      : b.dpLunas
                                      ? 'Posting DP ke Keuangan'
                                      : 'Ubah status DP ke Lunas dulu'
                                  }
                                  onClick={() => onPostPayment(b.id, 'dp', b.dpPaidDate || getTodayIso())}
                                >
                                  {b.dpPosted ? 'Posted ✓' : 'Posting'}
                                </button>
                                <button
                                  type="button"
                                  className="btn-outline btn-sm"
                                  title="Cetak Invoice DP 50%"
                                  style={{ padding: '2px 6px', fontSize: '0.64rem', height: 23, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                  onClick={() => handlePrintInvoice(b, 'dp')}
                                >
                                  <Printer size={11} /> Inv
                                </button>
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5, fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <span>Tgl bayar DP:</span>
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
                                    className="btn-gold btn-sm"
                                    title="Kirim PDF Invoice DP ke WhatsApp Klien"
                                    style={{ padding: '1px 6px', fontSize: '0.62rem', height: 20, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                    onClick={() => sendInvoicePdfToWhatsApp(b, bookingCode, 'dp', studioInfo)}
                                  >
                                    <Send size={10} /> WA
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-primary btn-sm"
                                    disabled={sendingEmailKey === `${b.id}-dp`}
                                    title="Kirim Otomatis PDF Invoice DP ke Email Klien"
                                    style={{ padding: '1px 6px', fontSize: '0.62rem', height: 20, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                    onClick={() => handleSendInvoiceEmail(b, bookingCode, 'dp')}
                                  >
                                    <Mail size={10} /> {sendingEmailKey === `${b.id}-dp` ? '...' : 'Email'}
                                  </button>
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, flexWrap: 'nowrap', fontSize: '0.71rem' }}>
                              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Pelunasan 50%:</span>{' '}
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
                                  <option value="belum">Belum</option>
                                  <option value="lunas">Lunas</option>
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
                                      ? 'Sudah diposting ke Keuangan'
                                      : b.settlementLunas
                                      ? 'Posting Pelunasan ke Keuangan'
                                      : 'Ubah status Pelunasan ke Lunas dulu'
                                  }
                                  onClick={() => onPostPayment(b.id, 'settlement', b.settlementPaidDate || getTodayIso())}
                                >
                                  {b.settlementPosted ? 'Posted ✓' : 'Posting'}
                                </button>
                                <button
                                  type="button"
                                  className="btn-outline btn-sm"
                                  title="Cetak Invoice Pelunasan 50%"
                                  style={{ padding: '2px 6px', fontSize: '0.64rem', height: 23, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                  onClick={() => handlePrintInvoice(b, 'settlement')}
                                >
                                  <Printer size={11} /> Inv
                                </button>
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5, fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <span>Tgl bayar Lunas:</span>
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
                                    className="btn-gold btn-sm"
                                    title="Kirim PDF Invoice Pelunasan ke WhatsApp Klien"
                                    style={{ padding: '1px 6px', fontSize: '0.62rem', height: 20, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                    onClick={() => sendInvoicePdfToWhatsApp(b, bookingCode, 'settlement', studioInfo)}
                                  >
                                    <Send size={10} /> WA
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-primary btn-sm"
                                    disabled={sendingEmailKey === `${b.id}-settlement`}
                                    title="Kirim Otomatis PDF Invoice Pelunasan ke Email Klien"
                                    style={{ padding: '1px 6px', fontSize: '0.62rem', height: 20, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                    onClick={() => handleSendInvoiceEmail(b, bookingCode, 'settlement')}
                                  >
                                    <Mail size={10} /> {sendingEmailKey === `${b.id}-settlement` ? '...' : 'Email'}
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
                            <option value="Selesai">Selesai</option>
                          </select>
                          <button
                            type="button"
                            className={`badge ${b.reminderSent ? 'badge-ok' : 'badge-neutral'}`}
                            style={{ fontSize: '0.69rem', padding: '4px 8px', whiteSpace: 'nowrap' }}
                            onClick={() => onToggleReminder(b.id)}
                          >
                            {b.reminderSent ? 'H-1 Terkirim' : 'Kirim H-1'}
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
                                    clientEmail: b.clientEmail || '',
                                    bookingDate: b.bookingDate || getTodayIso(),
                                    eventDate: b.eventDate,
                                    eventTime: b.eventTime,
                                    service: b.service,
                                    location: b.location,
                                    totalPrice: b.totalPrice,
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
                const dpAmount = Math.round(b.totalPrice * 0.5);
                const settlementAmount = b.totalPrice - dpAmount;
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
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                        {b.phone} · {b.location}
                      </div>
                      {b.clientEmail && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 1, wordBreak: 'break-all' }}>
                          {b.clientEmail}
                        </div>
                      )}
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
                                clientEmail: b.clientEmail || '',
                                bookingDate: b.bookingDate || getTodayIso(),
                                eventDate: b.eventDate,
                                eventTime: b.eventTime,
                                service: b.service,
                                location: b.location,
                                totalPrice: b.totalPrice,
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
                        <span>
                          <span style={{ color: 'var(--text-muted)', marginRight: 4 }}>DP 50%:</span>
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
                            <option value="belum">Belum</option>
                            <option value="lunas">Lunas</option>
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
                            {b.dpPosted ? 'Posted ✓' : 'Posting'}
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
                                className="btn-gold btn-sm"
                                title="Kirim PDF Invoice DP ke WhatsApp Klien"
                                style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                onClick={() => sendInvoicePdfToWhatsApp(b, bookingCode, 'dp', studioInfo)}
                              >
                                <Send size={11} /> WA
                              </button>
                              <button
                                type="button"
                                className="btn-primary btn-sm"
                                disabled={sendingEmailKey === `${b.id}-dp`}
                                title="Kirim Otomatis PDF Invoice DP ke Email Klien"
                                style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                onClick={() => handleSendInvoiceEmail(b, bookingCode, 'dp')}
                              >
                                <Mail size={11} /> {sendingEmailKey === `${b.id}-dp` ? '...' : 'Email'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        <span>Tgl bayar DP:</span>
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
                          <span style={{ color: 'var(--text-muted)', marginRight: 4 }}>Pelunasan 50%:</span>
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
                            <option value="belum">Belum</option>
                            <option value="lunas">Lunas</option>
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
                            {b.settlementPosted ? 'Posted ✓' : 'Posting'}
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
                                className="btn-gold btn-sm"
                                title="Kirim PDF Invoice Pelunasan ke WhatsApp Klien"
                                style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                onClick={() => sendInvoicePdfToWhatsApp(b, bookingCode, 'settlement', studioInfo)}
                              >
                                <Send size={11} /> WA
                              </button>
                              <button
                                type="button"
                                className="btn-primary btn-sm"
                                disabled={sendingEmailKey === `${b.id}-settlement`}
                                title="Kirim Otomatis PDF Invoice Pelunasan ke Email Klien"
                                style={{ padding: '4px 8px', fontSize: '0.7rem', height: 26, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                onClick={() => handleSendInvoiceEmail(b, bookingCode, 'settlement')}
                              >
                                <Mail size={11} /> {sendingEmailKey === `${b.id}-settlement` ? '...' : 'Email'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        <span>Tgl bayar Lunas:</span>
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
                      <option value="Selesai">Selesai</option>
                    </select>
                    <button
                      type="button"
                      className={`badge ${b.reminderSent ? 'badge-ok' : 'badge-neutral'}`}
                      style={{ padding: '7px 11px' }}
                      onClick={() => onToggleReminder(b.id)}
                    >
                      {b.reminderSent ? 'H-1 Terkirim' : 'Kirim H-1'}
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
                <div className="kpi-hint">Berdasarkan stok × harga satuan</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">{labels.inventory.card2Label}</div>
                <div className="kpi-value" style={{ color: 'var(--status-danger)' }}>
                  {restockItems.length} Produk
                </div>
                <div className="kpi-hint">Di bawah atau sama dengan batas minimum</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">{labels.inventory.card3Label}</div>
                <div className="kpi-value">{formatIDR(estRestockCost)}</div>
                <div className="kpi-hint">Untuk mengembalikan stok ke level aman</div>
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
                    {onlyRestock ? 'Tampilkan Semua' : 'Hanya Perlu Restock'}
                  </button>
                  <div className="search-box">
                    <Search size={15} />
                    <input
                      type="text"
                      placeholder="Cari brand, produk, kategori..."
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
                      <th>Produk & Brand</th>
                      <th>Kategori & Jenis</th>
                      <th>Harga Beli</th>
                      <th>Stok & Status</th>
                      <th style={{ width: 64, textAlign: 'right' }}>Aksi</th>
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
                              Min: {item.minStock} {item.unit}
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
                          Stok (Min: {item.minStock})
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
          <>
            <div className="kpi-grid-4">
              <div className="kpi-card">
                <div className="kpi-label">{labels.finance.card1Label}</div>
                <div className="kpi-value" style={{ color: 'var(--status-ok)' }}>
                  {formatIDR(totalIncome)}
                </div>
                <div className="kpi-hint">
                  {incomeCount} transaksi masuk · Booking {formatIDR(totalRevenue)}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">{labels.finance.card2Label}</div>
                <div className="kpi-value" style={{ color: 'var(--status-danger)' }}>
                  {formatIDR(totalExpenses)}
                </div>
                <div className="kpi-hint">{expenseCount} transaksi keluar &amp; restock</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">{labels.finance.card3Label}</div>
                <div
                  className="kpi-value"
                  style={{
                    color:
                      totalIncome - totalExpenses >= 0
                        ? 'var(--status-ok)'
                        : 'var(--status-danger)',
                  }}
                >
                  {formatIDR(totalIncome - totalExpenses)}
                </div>
                <div className="kpi-hint">Pemasukan − Pengeluaran</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">{labels.finance.card4Label}</div>
                <div
                  className="kpi-value"
                  style={{
                    color:
                      totalReceivables > 0
                        ? 'var(--accent-gold-dark)'
                        : 'var(--status-ok)',
                  }}
                >
                  {formatIDR(totalReceivables)}
                </div>
                <div className="kpi-hint">
                  Sisa dari {receivables.length} booking belum lunas
                </div>
              </div>
            </div>

            {/* Daftar Piutang Klien */}
            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">{labels.finance.panelTitle} ({receivables.length})</h2>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent-gold-dark)' }}>
                  Total Sisa: {formatIDR(totalReceivables)}
                </span>
              </div>
              <div className="desktop-only-table">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>No. Booking &amp; Klien</th>
                      <th>Paket &amp; Acara</th>
                      <th style={{ textAlign: 'right' }}>Total Booking</th>
                      <th style={{ textAlign: 'right' }}>Diterima</th>
                      <th style={{ textAlign: 'right' }}>Sisa Piutang</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receivables.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          style={{
                            textAlign: 'center',
                            padding: '24px 16px',
                            color: 'var(--text-muted)',
                            fontSize: '0.85rem',
                          }}
                        >
                          Tidak ada piutang. Semua booking sudah lunas.
                        </td>
                      </tr>
                    ) : (
                      receivables.map(({ booking: b, remaining }) => (
                        <tr key={b.id}>
                          <td>
                            <div style={{ fontSize: '0.69rem', fontWeight: 700, color: 'var(--accent-gold-dark)' }}>
                              {formatBookingCode(b)}
                            </div>
                            <div style={{ fontWeight: 600 }}>{b.clientName}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{b.service}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Acara: {b.eventDate}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>{formatIDR(b.totalPrice)}</td>
                          <td style={{ textAlign: 'right', color: 'var(--status-ok)' }}>
                            {formatIDR(b.dpPaid)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent-gold-dark)' }}>
                            {formatIDR(remaining)}
                          </td>
                          <td>
                            <span className={`badge ${b.dpPaid > 0 ? 'badge-gold' : 'badge-warn'}`}>
                              {b.dpPaid > 0 ? 'Menunggu Pelunasan' : 'Belum DP'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mobile-inv-list">
                {receivables.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '20px 14px',
                      color: 'var(--text-muted)',
                      fontSize: '0.82rem',
                      background: 'var(--bg-ivory)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    Tidak ada piutang. Semua booking sudah lunas.
                  </div>
                ) : (
                  receivables.map(({ booking: b, remaining }) => (
                    <div key={b.id} className="inv-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--accent-gold-dark)' }}>
                            {formatBookingCode(b)}
                          </div>
                          <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{b.clientName}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {b.service} · {b.eventDate}
                          </div>
                        </div>
                        <span className={`badge ${b.dpPaid > 0 ? 'badge-gold' : 'badge-warn'}`}>
                          {b.dpPaid > 0 ? 'Sisa Pelunasan' : 'Belum DP'}
                        </span>
                      </div>
                      <div className="inv-card-bottom">
                        <div>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>
                            Diterima / Total
                          </span>
                          <strong style={{ fontSize: '0.82rem' }}>
                            {formatIDR(b.dpPaid)} / {formatIDR(b.totalPrice)}
                          </strong>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>
                            Sisa Piutang
                          </span>
                          <strong style={{ fontSize: '0.92rem', color: 'var(--accent-gold-dark)' }}>
                            {formatIDR(remaining)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Detailed Period Summary (Per Minggu / Per Bulan / Per Tahun) */}
            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Rangkuman Detail per Periode</h2>
                <div className="portfolio-filters">
                  {(
                    [
                      ['week', 'Per Minggu'],
                      ['month', 'Per Bulan'],
                      ['year', 'Per Tahun'],
                      ['all', 'Semua'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`filter-btn ${financePeriod === val ? 'active' : ''}`}
                      onClick={() => setFinancePeriod(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="desktop-only-table">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Periode</th>
                      <th>Transaksi</th>
                      <th style={{ textAlign: 'right' }}>Pemasukan</th>
                      <th style={{ textAlign: 'right' }}>Pengeluaran</th>
                      <th style={{ textAlign: 'right' }}>Laba Bersih</th>
                      <th style={{ textAlign: 'right' }}>Margin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {periodSummaries.map((p) => {
                      const net = p.income - p.expense;
                      const margin =
                        p.income > 0 ? Math.round((net / p.income) * 100) : 0;
                      return (
                        <tr key={p.label}>
                          <td style={{ fontWeight: 600 }}>{p.label}</td>
                          <td>{p.count} trx</td>
                          <td style={{ textAlign: 'right', color: 'var(--status-ok)', fontWeight: 600 }}>
                            + {formatIDR(p.income)}
                          </td>
                          <td style={{ textAlign: 'right', color: 'var(--status-danger)', fontWeight: 600 }}>
                            − {formatIDR(p.expense)}
                          </td>
                          <td
                            style={{
                              textAlign: 'right',
                              fontWeight: 700,
                              color: net >= 0 ? 'var(--text-primary)' : 'var(--status-danger)',
                            }}
                          >
                            {formatIDR(net)}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <span
                              className={`badge ${
                                margin >= 50
                                  ? 'badge-ok'
                                  : margin >= 0
                                  ? 'badge-gold'
                                  : 'badge-danger'
                              }`}
                            >
                              {p.income > 0 ? `${margin}%` : '—'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Period Summary Cards */}
              <div className="mobile-exp-list">
                {periodSummaries.map((p) => {
                  const net = p.income - p.expense;
                  const margin =
                    p.income > 0 ? Math.round((net / p.income) * 100) : 0;
                  return (
                    <div
                      key={p.label}
                      className="alert-item"
                      style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '0.88rem' }}>{p.label}</strong>
                        <span
                          className={`badge ${
                            margin >= 50
                              ? 'badge-ok'
                              : margin >= 0
                              ? 'badge-gold'
                              : 'badge-danger'
                          }`}
                        >
                          {p.income > 0 ? `Margin ${margin}%` : `${p.count} trx`}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                        <span style={{ color: 'var(--status-ok)' }}>+ {formatIDR(p.income)}</span>
                        <span style={{ color: 'var(--status-danger)' }}>− {formatIDR(p.expense)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', borderTop: '1px solid var(--border-subtle)', paddingTop: 5 }}>
                        <span style={{ color: 'var(--text-muted)' }}>Laba Bersih</span>
                        <strong style={{ color: net >= 0 ? 'var(--text-primary)' : 'var(--status-danger)' }}>
                          {formatIDR(net)}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Arus Kas 6 Bulan Terakhir</h2>
                <div style={{ display: 'flex', gap: 16, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <i style={{ width: 10, height: 10, background: 'var(--accent-gold)', borderRadius: 2, display: 'inline-block' }} />
                    Pemasukan
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <i style={{ width: 10, height: 10, background: '#c7c7c7', borderRadius: 2, display: 'inline-block' }} />
                    Pengeluaran
                  </span>
                </div>
              </div>
              <div className="panel-body">
                <div className="bar-chart">
                  {MONTHLY_STATS.map((m) => (
                    <div key={m.month} className="bar-col">
                      <div className="bar-pair">
                        <div
                          className="bar-income"
                          style={{ height: `${(m.income / maxMonthlyVal) * 100}%` }}
                          title={`Pemasukan: ${formatIDR(m.income)}`}
                        />
                        <div
                          className="bar-expense"
                          style={{ height: `${(m.expense / maxMonthlyVal) * 100}%` }}
                          title={`Pengeluaran: ${formatIDR(m.expense)}`}
                        />
                      </div>
                      <span className="bar-label">{m.month}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">
                  Jurnal Transaksi ({filteredLedger.length})
                </h2>
                <div className="portfolio-filters">
                  {(
                    [
                      ['all', 'Semua'],
                      ['income', 'Pemasukan'],
                      ['expense', 'Pengeluaran'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`filter-btn ${ledgerFilter === val ? 'active' : ''}`}
                      onClick={() => setLedgerFilter(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="desktop-only-table">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Tipe</th>
                      <th>Kategori</th>
                      <th>Deskripsi</th>
                      <th style={{ textAlign: 'right' }}>Debit / Kredit</th>
                      <th style={{ width: 64, textAlign: 'right' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLedger.map((row) => (
                      <tr key={row.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>{row.date}</td>
                        <td>
                          <span
                            className={`badge ${
                              row.type === 'income' ? 'badge-ok' : 'badge-danger'
                            }`}
                          >
                            {row.type === 'income' ? 'Masuk' : 'Keluar'}
                          </span>
                        </td>
                        <td>
                          <span className="badge badge-neutral">{row.category}</span>
                        </td>
                        <td>
                          {row.description}
                          {row.receiptImage && (
                            <button
                              type="button"
                              className="badge badge-gold"
                              style={{ marginLeft: 8, cursor: 'pointer' }}
                              onClick={() => setReceiptPreview(row.receiptImage!)}
                            >
                              <Paperclip size={11} /> Bukti
                            </button>
                          )}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            whiteSpace: 'nowrap',
                            fontWeight: 600,
                            color:
                              row.type === 'income'
                                ? 'var(--status-ok)'
                                : 'var(--status-danger)',
                          }}
                        >
                          {row.type === 'income' ? '+ ' : '− '}
                          {formatIDR(row.amount)}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {row.expenseRef ? (
                            <div className="action-menu-wrap">
                              <button
                                type="button"
                                className={`action-trigger ${
                                  openMenuId === row.id ? 'open' : ''
                                }`}
                                onClick={() =>
                                  setOpenMenuId(openMenuId === row.id ? null : row.id)
                                }
                                aria-label="Menu aksi transaksi"
                              >
                                <MoreVertical size={16} />
                              </button>
                              {openMenuId === row.id && (
                                <div className="action-popover">
                                  <button
                                    type="button"
                                    className="action-popover-item"
                                    onClick={() => {
                                      const exp = row.expenseRef!;
                                      setOpenMenuId(null);
                                      setEditingExpId(exp.id);
                                      setNewExp({
                                        date: exp.date,
                                        type: exp.type || 'expense',
                                        category: exp.category,
                                        description: exp.description,
                                        amount: exp.amount,
                                        receiptImage: exp.receiptImage || '',
                                      });
                                      setExpModalOpen(true);
                                    }}
                                  >
                                    <Pencil size={14} /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="action-popover-item danger"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      if (
                                        window.confirm(
                                          `Hapus transaksi "${row.description}"?`
                                        )
                                      ) {
                                        onDeleteExpense(row.sourceId);
                                      }
                                    }}
                                  >
                                    <Trash2 size={14} /> Hapus
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                              Auto
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Unified Accounting Cards */}
              <div className="mobile-exp-list">
                {filteredLedger.map((row) => (
                  <div
                    key={row.id}
                    className="alert-item"
                    style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {row.date}
                        </span>
                        <span
                          className={`badge ${
                            row.type === 'income' ? 'badge-ok' : 'badge-danger'
                          }`}
                        >
                          {row.type === 'income' ? 'Masuk' : 'Keluar'}
                        </span>
                        <span className="badge badge-neutral">{row.category}</span>
                      </div>
                      {row.expenseRef && (
                        <div className="action-menu-wrap">
                          <button
                            type="button"
                            className={`action-trigger ${
                              openMenuId === row.id ? 'open' : ''
                            }`}
                            style={{ width: 30, height: 30 }}
                            onClick={() =>
                              setOpenMenuId(openMenuId === row.id ? null : row.id)
                            }
                            aria-label="Menu aksi transaksi"
                          >
                            <MoreVertical size={15} />
                          </button>
                          {openMenuId === row.id && (
                            <div className="action-popover">
                              <button
                                type="button"
                                className="action-popover-item"
                                onClick={() => {
                                  const exp = row.expenseRef!;
                                  setOpenMenuId(null);
                                  setEditingExpId(exp.id);
                                  setNewExp({
                                    date: exp.date,
                                    type: exp.type || 'expense',
                                    category: exp.category,
                                    description: exp.description,
                                    amount: exp.amount,
                                    receiptImage: exp.receiptImage || '',
                                  });
                                  setExpModalOpen(true);
                                }}
                              >
                                <Pencil size={14} /> Edit
                              </button>
                              <button
                                type="button"
                                className="action-popover-item danger"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  if (
                                    window.confirm(
                                      `Hapus transaksi "${row.description}"?`
                                    )
                                  ) {
                                    onDeleteExpense(row.sourceId);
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
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 10,
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.84rem',
                          color: 'var(--text-primary)',
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        {row.description}
                      </span>
                      <strong
                        style={{
                          fontSize: '0.86rem',
                          whiteSpace: 'nowrap',
                          color:
                            row.type === 'income'
                              ? 'var(--status-ok)'
                              : 'var(--status-danger)',
                        }}
                      >
                        {row.type === 'income' ? '+ ' : '− '}
                        {formatIDR(row.amount)}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        {/* =====================================================
            TAB: CMS (Content Management)
           ===================================================== */}
        {activeTab === 'cms' && (
          <CmsEditor
            content={siteContent}
            onSave={onSaveSiteContent}
            onReset={onResetSiteContent}
          />
        )}

        {/* =====================================================
            TAB: PROFILE
           ===================================================== */}
        {activeTab === 'profile' && (
          <div className="form-grid" style={{ alignItems: 'start', gap: 20 }}>
            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">{labels.profile.panelTitle}</h2>
              </div>
              <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: '50%',
                      background: 'var(--accent-gold-light)',
                      color: 'var(--accent-gold-dark)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <User size={22} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                      {userEmail || 'Admin Terautentikasi'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Akun Google yang sedang masuk (bukan email kontak perusahaan)
                    </div>
                  </div>
                </div>

                <div className="detail-grid" style={{ marginBottom: 4 }}>
                  <div className="detail-box">
                    <div className="detail-box-label">{labels.profile.card1Label}</div>
                    <div className="detail-box-value" style={{ color: 'var(--status-ok)' }}>
                      Aktif (Google Auth)
                    </div>
                  </div>
                  <div className="detail-box">
                    <div className="detail-box-label">{labels.profile.card2Label}</div>
                    <div className="detail-box-value">Firestore Cloud</div>
                  </div>
                </div>

                {syncStatus && (
                  <div
                    style={{
                      fontSize: '0.82rem',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: syncStatus.startsWith('✓')
                        ? 'var(--status-ok-bg)'
                        : syncStatus.startsWith('Gagal')
                        ? 'var(--status-danger-bg)'
                        : 'var(--accent-gold-light)',
                      color: syncStatus.startsWith('✓')
                        ? 'var(--status-ok)'
                        : syncStatus.startsWith('Gagal')
                        ? 'var(--status-danger)'
                        : 'var(--accent-gold-dark)',
                    }}
                  >
                    {syncStatus}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button
                    type="button"
                    className="btn-gold"
                    style={{ width: '100%' }}
                    onClick={onSyncToCloud}
                  >
                    Sinkronkan Semua Data ke Cloud
                  </button>
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ width: '100%' }}
                    onClick={onBackToSite}
                  >
                    <ArrowLeft size={15} /> Lihat Website Publik
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: '100%', background: 'var(--status-danger)' }}
                    onClick={onLogout}
                  >
                    <LogOut size={15} /> Keluar (Logout)
                  </button>
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">{labels.profile.card3Label}</h2>
              </div>
              <div className="panel-body">
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 14 }}>
                  Data ini tampil di Website Publik, Invoice (PDF/Cetak), dan Pricelist.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSaveSiteContent({
                      ...siteContent,
                      brandName: companyDraft.brandName.trim() || siteContent.brandName,
                      footerEmail: companyDraft.footerEmail.trim(),
                      footerPhone: companyDraft.footerPhone.trim(),
                      footerInstagram: companyDraft.footerInstagram.trim(),
                      footerAddress: companyDraft.footerAddress.trim(),
                      footerHours: companyDraft.footerHours.trim(),
                    });
                    setCompanySavedMsg('✓ Kontak perusahaan berhasil disimpan & disinkronkan.');
                    setTimeout(() => setCompanySavedMsg(null), 4000);
                  }}
                >
                  <div className="form-group">
                    <label className="form-label">Nama Studio / Brand</label>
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
                    <label className="form-label">Email Perusahaan</label>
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
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">No. HP / WhatsApp</label>
                      <input
                        className="form-input"
                        placeholder="mis. 0812-3456-7890"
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
                    <label className="form-label">Alamat Studio</label>
                    <input
                      className="form-input"
                      value={companyDraft.footerAddress}
                      onChange={(e) =>
                        setCompanyDraft({ ...companyDraft, footerAddress: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Jam Operasional</label>
                    <input
                      className="form-input"
                      value={companyDraft.footerHours}
                      onChange={(e) =>
                        setCompanyDraft({ ...companyDraft, footerHours: e.target.value })
                      }
                    />
                  </div>
                  {companySavedMsg && (
                    <div
                      style={{
                        fontSize: '0.8rem',
                        padding: '9px 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--status-ok-bg)',
                        color: 'var(--status-ok)',
                        marginBottom: 12,
                      }}
                    >
                      {companySavedMsg}
                    </div>
                  )}
                  <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                    Simpan Kontak Perusahaan
                  </button>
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
                    {detailItem.stock} / {detailItem.minStock} {detailItem.unit}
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

      {/* Modal: Entri Jurnal (Add / Edit) */}
      {expModalOpen && (
        <div className="modal-backdrop" onClick={() => setExpModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingExpId ? 'Edit Entri Jurnal' : 'Entri Jurnal Keuangan'}
              </h3>
              <button type="button" onClick={() => setExpModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (editingExpId) {
                    onUpdateExpense(editingExpId, newExp);
                    setEditingExpId(null);
                  } else if (newExp.type === 'income' && syncToBooking && syncBookingId) {
                    const target = bookings.find((b) => b.id === syncBookingId);
                    if (target) {
                      const nextDp = target.dpPaid + newExp.amount;
                      const nextStatus: BookingItem['status'] =
                        nextDp >= target.totalPrice ? 'Lunas' : 'DP Diterima';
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
                      amount: newExp.amount,
                      receiptImage: newExp.receiptImage || undefined,
                      bookingId: syncBookingId,
                    });
                  } else if (
                    newExp.type === 'expense' &&
                    syncToInventory &&
                    (newExp.category === 'Restock Kosmetik' ||
                      newExp.category === 'Studio & Peralatan')
                  ) {
                    const qty = Math.max(1, syncInvQty);
                    if (syncInvId === '__NEW__' || !syncInvId) {
                      const brandVal = newJournalInv.brand.trim() || 'Umum';
                      const nameVal =
                        newJournalInv.name.trim() ||
                        newExp.description.trim() ||
                        'Produk Baru';
                      const unitVal = newJournalInv.unit.trim() || 'pcs';
                      const unitPrice = Math.round(newExp.amount / qty);
                      onAddInventory(
                        {
                          name: nameVal,
                          brand: brandVal,
                          category: 'Mid Range',
                          brandCountry: 'Indonesia',
                          productType:
                            newExp.category === 'Studio & Peralatan'
                              ? 'Brushes & Tools'
                              : 'Lainnya',
                          shade: '',
                          stock: qty,
                          minStock: 1,
                          unit: unitVal,
                          unitPrice,
                          supplier: 'Pembelian via Jurnal',
                          lastRestocked: newExp.date,
                          expiryDate: '',
                          restockHistory: [
                            {
                              date: newExp.date,
                              qty,
                              unitPrice,
                              supplier: 'Pembelian via Jurnal',
                              note: newExp.description || 'Entri Jurnal Keuangan',
                            },
                          ],
                        },
                        {
                          category: newExp.category,
                          description:
                            newExp.description ||
                            `Pembelian ${brandVal} ${nameVal} (${qty} ${unitVal})`,
                          receiptImage: newExp.receiptImage || undefined,
                        }
                      );
                    } else {
                      const target = inventory.find((i) => i.id === syncInvId);
                      const unitPrice = target
                        ? Math.round((newExp.amount || target.unitPrice * qty) / qty)
                        : Math.round(newExp.amount / qty);
                      onRecordRestock(syncInvId, {
                        date: newExp.date,
                        qty,
                        unitPrice,
                        supplier: target?.supplier || 'Pembelian via Jurnal',
                        note: newExp.description || 'Entri Jurnal Keuangan',
                      });
                    }
                  } else {
                    onAddExpense({
                      date: newExp.date,
                      type: newExp.type,
                      category:
                        newExp.type === 'income'
                          ? 'Pemasukan Lainnya'
                          : newExp.category,
                      description: newExp.description,
                      amount: newExp.amount,
                      receiptImage: newExp.receiptImage || undefined,
                    });
                  }
                  setExpModalOpen(false);
                }}
              >
                {!editingExpId && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 8,
                      marginBottom: 16,
                    }}
                  >
                    <button
                      type="button"
                      className={`filter-btn ${newExp.type === 'expense' ? 'active' : ''}`}
                      onClick={() =>
                        setNewExp({
                          ...newExp,
                          type: 'expense',
                          category: 'Restock Kosmetik',
                        })
                      }
                    >
                      − Pengeluaran
                    </button>
                    <button
                      type="button"
                      className={`filter-btn ${newExp.type === 'income' ? 'active' : ''}`}
                      onClick={() =>
                        setNewExp({
                          ...newExp,
                          type: 'income',
                          category: 'Pemasukan Lainnya',
                        })
                      }
                    >
                      + Pemasukan
                    </button>
                  </div>
                )}

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Tanggal</label>
                    <input
                      type="date"
                      className="form-input"
                      required
                      value={newExp.date}
                      onChange={(e) => setNewExp({ ...newExp, date: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Kategori Akun</label>
                    <select
                      className="form-select"
                      value={newExp.category}
                      onChange={(e) =>
                        setNewExp({
                          ...newExp,
                          category: e.target.value as ExpenseItem['category'],
                        })
                      }
                    >
                      {newExp.type === 'income' ? (
                        <>
                          <option value="Pemasukan Lainnya">Transfer Klien / Pemasukan</option>
                          <option value="Lainnya">Lainnya</option>
                        </>
                      ) : (
                        <>
                          <option value="Restock Kosmetik">Restock Kosmetik</option>
                          <option value="Studio & Peralatan">Studio & Peralatan</option>
                          <option value="Transport & Akomodasi">Transport & Akomodasi</option>
                          <option value="Marketing">Marketing</option>
                          <option value="Lainnya">Lainnya</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                {!editingExpId && newExp.type === 'income' && bookings.length > 0 && (
                  <div
                    style={{
                      background: 'var(--bg-ivory)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      padding: 12,
                      marginBottom: 16,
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
                                amount: sisa > 0 ? sisa : found.totalPrice,
                              }));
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

                {!editingExpId &&
                  newExp.type === 'expense' &&
                  (newExp.category === 'Restock Kosmetik' ||
                    newExp.category === 'Studio & Peralatan') && (
                    <div
                      style={{
                        background: 'var(--bg-ivory)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        padding: 12,
                        marginBottom: 16,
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
                                        amount: found.unitPrice * syncInvQty,
                                      }));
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
                                    setNewExp((prev) => ({
                                      ...prev,
                                      amount: found.unitPrice * q,
                                    }));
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
                  <label className="form-label">Deskripsi / Keterangan Jurnal</label>
                  <input
                    className="form-input"
                    required
                    placeholder="mis. Restock CT Setting Spray 2 botol"
                    value={newExp.description}
                    onChange={(e) => setNewExp({ ...newExp, description: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Nominal Total (IDR)</label>
                  <input
                    type="number"
                    className="form-input"
                    required
                    min={1000}
                    value={newExp.amount}
                    onChange={(e) => setNewExp({ ...newExp, amount: Number(e.target.value) })}
                  />
                </div>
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
                        const reader = new FileReader();
                        reader.onload = () => {
                          const img = new Image();
                          img.onload = () => {
                            const scale = Math.min(1, 1000 / img.width);
                            const canvas = document.createElement('canvas');
                            canvas.width = Math.round(img.width * scale);
                            canvas.height = Math.round(img.height * scale);
                            const ctx = canvas.getContext('2d');
                            if (ctx) {
                              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                              setNewExp((prev) => ({
                                ...prev,
                                receiptImage: canvas.toDataURL('image/jpeg', 0.72),
                              }));
                            }
                          };
                          img.src = reader.result as string;
                        };
                        reader.readAsDataURL(file);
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
                <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                  {editingExpId ? 'Simpan Perubahan Jurnal' : 'Simpan Entri Jurnal'}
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
      {bkModalOpen && (
        <div className="modal-backdrop" onClick={() => setBkModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingBkId ? 'Edit Jadwal Booking' : 'Tambah Booking Manual'}
              </h3>
              <button type="button" onClick={() => setBkModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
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
                <div className="form-group">
                  <label className="form-label">Email Klien (untuk kirim otomatis PDF Invoice)</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="klien@email.com (opsional)"
                    value={newBk.clientEmail}
                    onChange={(e) => setNewBk({ ...newBk, clientEmail: e.target.value })}
                  />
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
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    DP 50%: <strong>{formatIDR(Math.round((newBk.totalPrice || 0) * 0.5))}</strong>
                    {' · '}Harga diambil dari menu <strong>Edit → Paket &amp; Harga</strong>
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
                <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                  {editingBkId ? 'Simpan Perubahan Booking' : 'Simpan Jadwal Booking'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Per-Booking Payment (DP 50% & Pelunasan 50%) */}
      {paymentItem && (() => {
        const dpAmount = Math.round(paymentItem.totalPrice * 0.5);
        const settlementAmount = paymentItem.totalPrice - dpAmount;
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
                      DP 50%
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
                      Pelunasan 50%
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
    </div>
  );
};
