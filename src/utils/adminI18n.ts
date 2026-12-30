import { DEFAULT_ADMIN_LABELS, type AdminLabels } from '../data/studioData';

export type AdminLang = 'id' | 'en';

export const ADMIN_LANG_STORAGE_KEY = 'byagnayu_admin_lang';

export const getInitialAdminLang = (): AdminLang => {
  if (typeof window === 'undefined') return 'id';
  try {
    const saved = window.localStorage.getItem(ADMIN_LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // ignore storage errors
  }
  return 'id';
};

export const saveAdminLang = (lang: AdminLang): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADMIN_LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
};

export const DEFAULT_ADMIN_LABELS_EN: AdminLabels = {
  overview: {
    navLabel: 'Overview',
    mobileLabel: 'Overview',
    pageTitle: 'Studio Overview',
    pageSubtitle: 'Monitor business performance, D-1 schedules, and luxury pro-kit restock status.',
    card1Label: 'Booking Value',
    card2Label: 'Cash Received',
    card3Label: 'Inventory Value',
  },
  bookings: {
    navLabel: 'Schedule & Clients',
    mobileLabel: 'Bookings',
    pageTitle: 'Bookings & Clients',
    pageSubtitle: 'Manage reservations, DP/settlement status, D-1 reminders, and client look notes.',
    panelTitle: 'Booking List',
  },
  inventory: {
    navLabel: 'Inventory & Kit',
    mobileLabel: 'Inventory',
    pageTitle: 'Kit & Product Inventory',
    pageSubtitle: 'Track pro-kit product stock, unit prices, asset value, and automatic restock alerts.',
    panelTitle: 'Products & Tools List',
    card1Label: 'Total Pro-Kit Value',
    card2Label: 'Low Stock / Restock',
    card3Label: 'Est. Restock Budget',
  },
  finance: {
    navLabel: 'Finance',
    mobileLabel: 'Finance',
    pageTitle: 'Financial Reports',
    pageSubtitle: 'Track booking revenue, restock expenses, journal entries, and monthly net profit.',
    panelTitle: 'Client Receivables',
    card1Label: 'Income (Journal)',
    card2Label: 'Expenses (Journal)',
    card3Label: 'Net Profit (Cash)',
    card4Label: 'Client Receivables',
  },
  cms: {
    navLabel: 'Edit',
    mobileLabel: 'Edit',
    pageTitle: 'Content Management',
    pageSubtitle: 'Edit photos, header, hero, story, pricing packages, profile, languages, and music live.',
  },
  profile: {
    navLabel: 'Profile',
    mobileLabel: 'Profile',
    pageTitle: 'Account Profile',
    pageSubtitle: 'Signed-in studio admin account, cloud sync, database backup, and company identity.',
    panelTitle: 'Google Sign-In Account',
    card1Label: 'Session Status',
    card2Label: 'Database',
    card3Label: 'Company Contact & Identity',
  },
};

export function resolveAdminLabels(
  custom: AdminLabels | undefined,
  lang: AdminLang
): AdminLabels {
  const defaults = lang === 'en' ? DEFAULT_ADMIN_LABELS_EN : DEFAULT_ADMIN_LABELS;
  const tabs: (keyof AdminLabels)[] = [
    'overview',
    'bookings',
    'inventory',
    'finance',
    'cms',
    'profile',
  ];
  const out = {} as AdminLabels;
  for (const tab of tabs) {
    const defTab = defaults[tab];
    const idDefTab = DEFAULT_ADMIN_LABELS[tab];
    const customTab = custom?.[tab];
    if (!customTab) {
      out[tab] = { ...defTab };
      continue;
    }
    const merged = { ...defTab } as Record<string, string | undefined>;
    for (const [k, v] of Object.entries(customTab)) {
      if (typeof v !== 'string' || !v.trim()) continue;
      // In EN mode, if stored label equals the Indonesian default, show the EN default instead
      const idDefaultVal = (idDefTab as unknown as Record<string, string | undefined>)[k];
      if (lang === 'en' && v === idDefaultVal && merged[k]) {
        continue;
      }
      merged[k] = v;
    }
    out[tab] = merged as unknown as AdminLabels[typeof tab];
  }
  return out;
}

export interface AdminUiCopy {
  studioMgmtSub: string;
  publicWebsite: string;
  publicWebShort: string;
  signOut: string;
  editDisplay: string;
  newBooking: string;
  printBtn: string;
  creatingPdf: string;
  addKitItem: string;
  langSwitchAria: string;
  // Overview
  upcomingBookings: string;
  lowStockTitle: string;
  financeDigestTitle: string;
  viewAll: string;
  // Bookings
  searchBookingPlaceholder: string;
  sortDateAsc: string;
  sortDateDesc: string;
  sortBookAsc: string;
  sortBookDesc: string;
  sortName: string;
  sortPriceDesc: string;
  sortStatus: string;
  // Inventory
  searchInventoryPlaceholder: string;
  filterAllItems: string;
  filterRestockOnly: string;
  // CmsEditor
  cmsSavedLive: string;
  cmsSaveChanges: string;
  cmsReset: string;
  cmsTabHero: string;
  cmsTabPortfolio: string;
  cmsTabKit: string;
  cmsTabPackages: string;
  cmsTabTestimonials: string;
  cmsTabProfile: string;
  cmsTabLanguage: string;
  cmsTabMusic: string;
  cmsTabPrint: string;
  // Edit Labels Modal
  editLabelsTitle: string;
  editLabelsSave: string;
  editLabelsReset: string;
  editLabelsCancel: string;
}

export const ADMIN_UI_COPY: Record<AdminLang, AdminUiCopy> = {
  id: {
    studioMgmtSub: 'Studio Management',
    publicWebsite: 'Website Publik',
    publicWebShort: 'Web',
    signOut: 'Keluar',
    editDisplay: 'Edit Tampilan',
    newBooking: 'Booking Baru',
    printBtn: 'Cetak',
    creatingPdf: 'Membuat PDF...',
    addKitItem: 'Tambah Item Kit',
    langSwitchAria: 'Pilih bahasa Studio Admin',
    upcomingBookings: 'Booking Terdekat',
    lowStockTitle: 'Stok Menipis / Habis',
    financeDigestTitle: 'Ringkasan Keuangan',
    viewAll: 'Lihat Semua',
    searchBookingPlaceholder: 'Cari klien, kode book, paket, lokasi...',
    sortDateAsc: 'Tgl Acara (Terdekat)',
    sortDateDesc: 'Tgl Acara (Terjauh)',
    sortBookAsc: 'No. Booking (Kecil → Besar)',
    sortBookDesc: 'No. Booking (Besar → Kecil)',
    sortName: 'Nama Klien (A-Z)',
    sortPriceDesc: 'Nominal (Tertinggi)',
    sortStatus: 'Status Booking',
    searchInventoryPlaceholder: 'Cari produk, brand, shade...',
    filterAllItems: 'Semua Item',
    filterRestockOnly: 'Perlu Restock',
    cmsSavedLive: 'Tersimpan & Live',
    cmsSaveChanges: 'Simpan Perubahan',
    cmsReset: 'Reset',
    cmsTabHero: 'Header & Hero',
    cmsTabPortfolio: 'Foto Portofolio',
    cmsTabKit: 'Pro-Kit & Narasi',
    cmsTabPackages: 'Paket & Harga',
    cmsTabTestimonials: 'Ulasan & Testimoni',
    cmsTabProfile: 'Profile & Kontak',
    cmsTabLanguage: 'Bahasa (ID / EN)',
    cmsTabMusic: 'Musik & Lagu',
    cmsTabPrint: 'Format Cetak',
    editLabelsTitle: 'Edit Tampilan Menu',
    editLabelsSave: 'Simpan Tampilan',
    editLabelsReset: 'Reset Default',
    editLabelsCancel: 'Batal',
  },
  en: {
    studioMgmtSub: 'Studio Management',
    publicWebsite: 'Public Website',
    publicWebShort: 'Web',
    signOut: 'Sign Out',
    editDisplay: 'Edit Labels',
    newBooking: 'New Booking',
    printBtn: 'Print',
    creatingPdf: 'Creating PDF...',
    addKitItem: 'Add Kit Item',
    langSwitchAria: 'Select Studio Admin language',
    upcomingBookings: 'Upcoming Bookings',
    lowStockTitle: 'Low / Out of Stock',
    financeDigestTitle: 'Finance Summary',
    viewAll: 'View All',
    searchBookingPlaceholder: 'Search client, booking ID, package, venue...',
    sortDateAsc: 'Event Date (Soonest)',
    sortDateDesc: 'Event Date (Latest)',
    sortBookAsc: 'Booking No. (Low → High)',
    sortBookDesc: 'Booking No. (High → Low)',
    sortName: 'Client Name (A-Z)',
    sortPriceDesc: 'Amount (Highest)',
    sortStatus: 'Booking Status',
    searchInventoryPlaceholder: 'Search product, brand, shade...',
    filterAllItems: 'All Items',
    filterRestockOnly: 'Needs Restock',
    cmsSavedLive: 'Saved & Live',
    cmsSaveChanges: 'Save Changes',
    cmsReset: 'Reset',
    cmsTabHero: 'Header & Hero',
    cmsTabPortfolio: 'Portfolio Photos',
    cmsTabKit: 'Pro-Kit & Story',
    cmsTabPackages: 'Packages & Pricing',
    cmsTabTestimonials: 'Reviews & Testimonials',
    cmsTabProfile: 'Profile & Contact',
    cmsTabLanguage: 'Language (ID / EN)',
    cmsTabMusic: 'Music & Song',
    cmsTabPrint: 'Print Format',
    editLabelsTitle: 'Edit Menu Labels',
    editLabelsSave: 'Save Labels',
    editLabelsReset: 'Reset Default',
    editLabelsCancel: 'Cancel',
  },
};
