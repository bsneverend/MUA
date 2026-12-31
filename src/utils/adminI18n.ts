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
    pageSubtitle: 'Monitor makeup artist business performance.',
    card1Label: 'Booking Value',
    card2Label: 'Cash Received Value',
    card3Label: 'Inventory Value',
  },
  bookings: {
    navLabel: 'Clients',
    mobileLabel: 'Clients',
    pageTitle: 'Clients & Bookings',
    pageSubtitle: 'Manage reservations, DP/settlement status, D-1 reminders, and client makeup notes.',
    panelTitle: 'Booking List',
  },
  inventory: {
    navLabel: 'Inventory',
    mobileLabel: 'Inventory',
    pageTitle: 'Tools & Product Inventory',
    pageSubtitle: 'Track pro-kit product stock, unit prices, asset value, and automatic restock alerts.',
    panelTitle: 'Products & Tools List',
    card1Label: 'Total Pro-Kit Value',
    card2Label: 'Low Stock Items / Restock',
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
  tasks: {
    navLabel: 'Tasks & Work',
    mobileLabel: 'Tasks',
    pageTitle: 'Tasks & Work',
    pageSubtitle:
      'Weekly studio work schedule, Instagram publishing, and Google Drive archive for content, reports & makeup classes.',
  },
  cms: {
    navLabel: 'Public Website',
    mobileLabel: 'Website',
    pageTitle: 'Public Website',
    pageSubtitle: 'Edit photos, header, hero, story, pricing packages, profile, languages, and music live.',
  },
  profile: {
    navLabel: 'Profile',
    mobileLabel: 'Profile',
    pageTitle: 'Account Profile',
    pageSubtitle: 'Signed-in studio admin account, cloud sync, database backup, and company identity.',
    panelTitle: 'Google Login Account',
    card1Label: 'Session Status',
    card2Label: 'Database',
    card3Label: 'Company Contact & Identity',
  },
};

const EXACT_ADMIN_ID_TO_EN: Record<string, string> = {
  ringkasan: 'Overview',
  'ringkasan studio': 'Studio Overview',
  klien: 'Clients',
  'daftar klien': 'Client List',
  'jadwal & klien': 'Schedule & Clients',
  'jadwal booking & klien': 'Booking Schedule & Clients',
  booking: 'Booking',
  'daftar booking': 'Booking List',
  inventory: 'Inventory',
  inventori: 'Inventory',
  'inventory & kit': 'Inventory & Kit',
  'inventory alat & produk': 'Tools & Product Inventory',
  'daftar produk & alat': 'Products & Tools List',
  keuangan: 'Finance',
  'laporan keuangan': 'Financial Reports',
  'piutang klien': 'Client Receivables',
  tugas: 'Tasks',
  'tugas & pekerjaan': 'Tasks & Work',
  'website publik': 'Public Website',
  'web publik': 'Public Website',
  website: 'Website',
  edit: 'Edit',
  'edit website': 'Edit Website',
  'edit tampilan': 'Edit Display',
  'content management': 'Content Management',
  'manajemen konten': 'Content Management',
  profile: 'Profile',
  profil: 'Profile',
  'profile akun': 'Account Profile',
  'profil akun': 'Account Profile',
  'akun login (google)': 'Google Login Account',
  'status sesi': 'Session Status',
  database: 'Database',
  'kontak & identitas perusahaan': 'Company Contact & Identity',
  'nilai booking': 'Booking Value',
  'nilai kas diterima': 'Cash Received Value',
  'nilai inventory': 'Inventory Value',
  'total nilai pro-kit': 'Total Pro-Kit Value',
  'item menipis / restock': 'Low Stock Items / Restock',
  'estimasi budget restock': 'Est. Restock Budget',
  'pemasukan (jurnal)': 'Income (Journal)',
  'pengeluaran (jurnal)': 'Expenses (Journal)',
  'laba bersih (kas)': 'Net Profit (Cash)',
  'pantau performa bisnis make up artist': 'Monitor makeup artist business performance',
  'pantau performa bisnis makeup artist': 'Monitor makeup artist business performance',
  'pantau performa bisnis': 'Monitor business performance',
};

function translateCustomAdminTextToEn(
  customVal: string | undefined,
  defaultIdVal: string | undefined,
  defaultEnVal: string | undefined
): string {
  const trimmed = (customVal || '').trim();
  if (!trimmed) return defaultEnVal || '';
  if (defaultIdVal && trimmed.toLowerCase() === defaultIdVal.trim().toLowerCase()) {
    return defaultEnVal || trimmed;
  }
  const exact = EXACT_ADMIN_ID_TO_EN[trimmed.toLowerCase()];
  if (exact) return exact;
  return trimmed;
}

function translateTabLabelsToEn<
  T extends {
    navLabel: string;
    mobileLabel: string;
    pageTitle: string;
    pageSubtitle: string;
    panelTitle?: string;
    card1Label?: string;
    card2Label?: string;
    card3Label?: string;
    card4Label?: string;
  }
>(customTab: Partial<T> | undefined, defaultIdTab: T, defaultEnTab: T): T {
  const merged = { ...defaultEnTab };
  merged.navLabel = translateCustomAdminTextToEn(
    customTab?.navLabel,
    defaultIdTab.navLabel,
    defaultEnTab.navLabel
  );
  merged.mobileLabel = translateCustomAdminTextToEn(
    customTab?.mobileLabel,
    defaultIdTab.mobileLabel,
    defaultEnTab.mobileLabel
  );
  merged.pageTitle = translateCustomAdminTextToEn(
    customTab?.pageTitle,
    defaultIdTab.pageTitle,
    defaultEnTab.pageTitle
  );
  merged.pageSubtitle = translateCustomAdminTextToEn(
    customTab?.pageSubtitle,
    defaultIdTab.pageSubtitle,
    defaultEnTab.pageSubtitle
  );
  if (defaultEnTab.panelTitle !== undefined || customTab?.panelTitle) {
    merged.panelTitle = translateCustomAdminTextToEn(
      customTab?.panelTitle,
      defaultIdTab.panelTitle,
      defaultEnTab.panelTitle
    );
  }
  if (defaultEnTab.card1Label !== undefined || customTab?.card1Label) {
    merged.card1Label = translateCustomAdminTextToEn(
      customTab?.card1Label,
      defaultIdTab.card1Label,
      defaultEnTab.card1Label
    );
  }
  if (defaultEnTab.card2Label !== undefined || customTab?.card2Label) {
    merged.card2Label = translateCustomAdminTextToEn(
      customTab?.card2Label,
      defaultIdTab.card2Label,
      defaultEnTab.card2Label
    );
  }
  if (defaultEnTab.card3Label !== undefined || customTab?.card3Label) {
    merged.card3Label = translateCustomAdminTextToEn(
      customTab?.card3Label,
      defaultIdTab.card3Label,
      defaultEnTab.card3Label
    );
  }
  if (defaultEnTab.card4Label !== undefined || customTab?.card4Label) {
    merged.card4Label = translateCustomAdminTextToEn(
      customTab?.card4Label,
      defaultIdTab.card4Label,
      defaultEnTab.card4Label
    );
  }
  return merged;
}

export function resolveAdminLabels(
  custom: AdminLabels | undefined,
  lang: AdminLang
): AdminLabels {
  if (lang === 'en') {
    return {
      overview: translateTabLabelsToEn(
        custom?.overview,
        DEFAULT_ADMIN_LABELS.overview,
        DEFAULT_ADMIN_LABELS_EN.overview
      ),
      bookings: translateTabLabelsToEn(
        custom?.bookings,
        DEFAULT_ADMIN_LABELS.bookings,
        DEFAULT_ADMIN_LABELS_EN.bookings
      ),
      inventory: translateTabLabelsToEn(
        custom?.inventory,
        DEFAULT_ADMIN_LABELS.inventory,
        DEFAULT_ADMIN_LABELS_EN.inventory
      ),
      finance: translateTabLabelsToEn(
        custom?.finance,
        DEFAULT_ADMIN_LABELS.finance,
        DEFAULT_ADMIN_LABELS_EN.finance
      ),
      tasks: translateTabLabelsToEn(
        custom?.tasks,
        DEFAULT_ADMIN_LABELS.tasks,
        DEFAULT_ADMIN_LABELS_EN.tasks
      ),
      cms: translateTabLabelsToEn(
        custom?.cms,
        DEFAULT_ADMIN_LABELS.cms,
        DEFAULT_ADMIN_LABELS_EN.cms
      ),
      profile: translateTabLabelsToEn(
        custom?.profile,
        DEFAULT_ADMIN_LABELS.profile,
        DEFAULT_ADMIN_LABELS_EN.profile
      ),
    };
  }
  return {
    overview: { ...DEFAULT_ADMIN_LABELS.overview, ...(custom?.overview || {}) },
    bookings: { ...DEFAULT_ADMIN_LABELS.bookings, ...(custom?.bookings || {}) },
    inventory: { ...DEFAULT_ADMIN_LABELS.inventory, ...(custom?.inventory || {}) },
    finance: { ...DEFAULT_ADMIN_LABELS.finance, ...(custom?.finance || {}) },
    tasks: { ...DEFAULT_ADMIN_LABELS.tasks, ...(custom?.tasks || {}) },
    cms: { ...DEFAULT_ADMIN_LABELS.cms, ...(custom?.cms || {}) },
    profile: { ...DEFAULT_ADMIN_LABELS.profile, ...(custom?.profile || {}) },
  };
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
    studioMgmtSub: 'Manajemen Studio',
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
    cmsTabProfile: 'Profil & Kontak',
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
    editDisplay: 'Edit Display',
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
    sortDateAsc: 'Event Date (Nearest)',
    sortDateDesc: 'Event Date (Furthest)',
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
    editLabelsTitle: 'Edit Menu Display',
    editLabelsSave: 'Save Display',
    editLabelsReset: 'Reset Default',
    editLabelsCancel: 'Cancel',
  },
};
