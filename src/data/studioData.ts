export interface PortfolioLook {
  id: string;
  title: string;
  category: 'Bridal' | 'Editorial' | 'Graduation' | 'Evening';
  image: string;
  note: string;
  productsUsed: string;
}

export interface ServicePackage {
  id: string;
  name: string;
  tag: string;
  price: number;
  duration: string;
  featured?: boolean;
  sampleImage?: string;
  features: string[];
}

export interface BookingItem {
  id: string;
  clientName: string;
  phone: string;
  clientEmail?: string;
  bookingDate?: string;
  createdAt?: number;
  bookingSeq?: number;
  eventDate: string;
  eventTime: string;
  service: string;
  location: string;
  totalPrice: number;
  dpPercent?: number;
  dpPaid: number;
  dpPaidDate?: string;
  dpPaidTime?: string;
  settlementPaidDate?: string;
  status: 'On Process' | 'Selesai' | 'DP Diterima' | 'Menunggu DP' | 'Lunas';
  dpLunas?: boolean;
  settlementLunas?: boolean;
  dpPosted?: boolean;
  settlementPosted?: boolean;
  lookNotes: string;
  reminderSent: boolean;
}

export const DP_PERCENT_OPTIONS = [15, 30, 50] as const;

export function getBookingPaymentBreakdown(b: {
  totalPrice: number;
  dpPercent?: number;
}): {
  dpPercent: number;
  settlementPercent: number;
  dpAmount: number;
  settlementAmount: number;
} {
  const rawPct = Number(b.dpPercent);
  const dpPercent =
    Number.isFinite(rawPct) && rawPct > 0 && rawPct < 100 ? Math.round(rawPct) : 50;
  const settlementPercent = 100 - dpPercent;
  const total = Math.max(0, Number(b.totalPrice) || 0);
  const dpAmount = Math.round((total * dpPercent) / 100);
  const settlementAmount = Math.max(0, total - dpAmount);
  return { dpPercent, settlementPercent, dpAmount, settlementAmount };
}

export const BRAND_TIERS = [
  'Luxury',
  'High End',
  'Premium',
  'Mid Range',
  'Drugstore',
  'Budget / Mass Market',
] as const;

export const PRODUCT_TYPES = [
  'Primer',
  'Foundation',
  'Skin Tint / BB / CC',
  'Concealer',
  'Color Corrector',
  'Setting Powder',
  'Pressed Powder',
  'Blush (Cream / Liquid)',
  'Blush (Powder)',
  'Bronzer',
  'Contour',
  'Highlighter',
  'Setting Spray',
  'Eyeshadow Palette',
  'Single Eyeshadow / Glitter',
  'Eyeliner',
  'Mascara',
  'Brow Pencil / Pomade',
  'Brow Gel',
  'False Eyelashes',
  'Lash Glue',
  'Lipstick',
  'Lip Gloss',
  'Lip Liner',
  'Lip Oil / Tint',
  'Lip Balm',
  'Skin Prep / Moisturizer',
  'Serum / Face Mist',
  'Makeup Remover',
  'Brushes & Tools',
  'Beauty Sponge / Puff',
  'Hygiene / Brush Cleaner',
  'Lainnya',
] as const;

export const WORLD_COUNTRIES = [
  'Indonesia',
  'Prancis (France)',
  'Italia (Italy)',
  'Amerika Serikat (USA)',
  'Inggris (UK)',
  'Jepang (Japan)',
  'Korea Selatan (South Korea)',
  'Jerman (Germany)',
  'Australia',
  'Kanada (Canada)',
  'Spanyol (Spain)',
  'Swiss (Switzerland)',
  'Belanda (Netherlands)',
  'Swedia (Sweden)',
  'Polandia (Poland)',
  'China',
  'Taiwan',
  'Thailand',
  'Malaysia',
  'Singapura',
  'Filipina',
  'Vietnam',
  'India',
  'Brasil',
  'Meksiko',
  'Turki',
  'Uni Emirat Arab',
  'Afrika Selatan',
  'Selandia Baru',
  'Lainnya',
] as const;

export interface RestockEntry {
  date: string;
  qty: number;
  unitPrice: number;
  supplier: string;
  note?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  brand: string;
  category: string; // Tier: Luxury, High End, Premium, Mid Range, Drugstore, Budget / Mass Market
  brandCountry: string;
  productType: string;
  shade?: string;
  stock: number;
  minStock: number;
  unit: string;
  unitPrice: number;
  supplier: string;
  lastRestocked: string;
  expiryDate: string;
  restockHistory: RestockEntry[];
}

export interface StoredJournalLine {
  accountCode: string;
  debit: number;
  credit: number;
}

export interface ExpenseItem {
  id: string;
  date: string;
  type?: 'expense' | 'income';
  category:
    | 'Restock Kosmetik'
    | 'Transport & Akomodasi'
    | 'Studio & Peralatan'
    | 'Marketing'
    | 'Pemasukan Lainnya'
    | 'Lainnya';
  description: string;
  amount: number;
  receiptImage?: string;
  bookingId?: string;
  debitAccountCode?: string;
  creditAccountCode?: string;
  journalLines?: StoredJournalLine[];
  taxInvoiceNumber?: string;
  taxCounterparty?: string;
}

export const formatIDR = (value: number): string =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);

export const PORTFOLIO_LOOKS: PortfolioLook[] = [
  {
    id: 'look-1',
    title: 'Timeless Ivory Bride',
    category: 'Bridal',
    image: '/images/look-kebaya.jpg',
    note: 'Luminous glass skin dengan sentuhan rose-champagne lembut untuk akad & kebaya.',
    productsUsed: 'Armani Luminous Silk · Charlotte Tilbury Pillow Talk',
  },
  {
    id: 'look-2',
    title: 'Sculpted Bronze Glam',
    category: 'Editorial',
    image: '/images/look-soft-glam.jpg',
    note: 'Contour hangat ala red carpet dengan lip glaze nude-beige dan feathered brows.',
    productsUsed: 'Makeup by Mario Master Mattes · Hourglass Ambient',
  },
  {
    id: 'look-3',
    title: 'Fresh Dewy Graduation',
    category: 'Graduation',
    image: '/images/look-graduation.jpg',
    note: 'Tampilan segar, ringan, dan tahan lama seharian untuk wisuda & engagement.',
    productsUsed: 'Dior Backstage Face & Body · Rare Beauty Soft Pinch',
  },
  {
    id: 'look-4',
    title: 'Satin Terracotta Classic',
    category: 'Evening',
    image: '/images/look-evening.jpg',
    note: 'Elegansi klasik dengan bibir merah terracotta lembut dan complexion porcelain.',
    productsUsed: 'Lisa Eldridge Velvet Ribbon · Pat McGrath Mothership',
  },
];

export const SERVICE_PACKAGES: ServicePackage[] = [
  {
    id: 'pkg-bridal',
    name: 'Signature Bridal',
    tag: '',
    price: 7500000,
    duration: '3.5 – 4 Jam · Akad & Resepsi',
    featured: true,
    sampleImage: '/images/look-kebaya.jpg',
    features: [
      'Skin prep luxury (hydrating mask & lymphatic massage)',
      'Full complexion waterproof tahan hingga 14 jam',
      'Retouch 1x saat pergantian busana / resepsi',
      'Bulu mata premium custom & hairdo / hijab styling',
      'Konsultasi moodboard & shade matching H-14',
    ],
  },
  {
    id: 'pkg-editorial',
    name: 'Engagement & Editorial',
    tag: 'Soft Glam',
    price: 2500000,
    duration: '2 – 2.5 Jam',
    sampleImage: '/images/look-soft-glam.jpg',
    features: [
      'Skin prep menyesuaikan jenis kulit & pencahayaan kamera',
      'Pilihan look: Korean Dewy, Soft Glam, atau Classic Bold',
      'Bulu mata natural-fluffy & hairdo / hijabdo modern',
      'Produk high-end (Armani, Dior, Charlotte Tilbury)',
      'Mini touch-up kit untuk klien',
    ],
  },
  {
    id: 'pkg-graduation',
    name: 'Graduation & Party',
    tag: 'Fresh & Tahan Lama',
    price: 1200000,
    duration: '1.5 Jam',
    sampleImage: '/images/look-graduation.jpg',
    features: [
      'Complexion ringan & foto-friendly (zero flashback)',
      'Bentuk alis presisi natural & blush merona sehat',
      'Lip combo tahan makan & minum',
      'Include simple hair styling / hijab rapi',
      'Tersedia layanan home service area kota',
    ],
  },
];

export interface TestimonialItem {
  id: string;
  quote: string;
  author: string;
  event: string;
  avatar?: string;
}

export interface AdminSectionLabel {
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

export interface AdminLabels {
  overview: AdminSectionLabel;
  bookings: AdminSectionLabel;
  inventory: AdminSectionLabel;
  finance: AdminSectionLabel;
  tasks: AdminSectionLabel;
  cms: AdminSectionLabel;
  profile: AdminSectionLabel;
}

export const DEFAULT_ADMIN_LABELS: AdminLabels = {
  overview: {
    navLabel: 'Ringkasan',
    mobileLabel: 'Ringkasan',
    pageTitle: 'Ringkasan Studio',
    pageSubtitle: 'Pantau performa bisnis, jadwal H-1, dan status restock kit luxury Anda.',
    card1Label: 'Nilai Booking',
    card2Label: 'Nilai Kas Diterima',
    card3Label: 'Nilai Inventory',
  },
  bookings: {
    navLabel: 'Jadwal & Klien',
    mobileLabel: 'Booking',
    pageTitle: 'Jadwal Booking & Klien',
    pageSubtitle: 'Kelola reservasi, status DP/pelunasan, pengingat H-1, dan catatan makeup klien.',
    panelTitle: 'Daftar Booking',
  },
  inventory: {
    navLabel: 'Inventory & Kit',
    mobileLabel: 'Inventory',
    pageTitle: 'Inventory Alat & Produk',
    pageSubtitle: 'Kontrol stok produk pro-kit, harga satuan, nilai aset, dan pengingat restock otomatis.',
    panelTitle: 'Daftar Produk & Alat',
    card1Label: 'Total Nilai Pro-Kit',
    card2Label: 'Item Menipis / Restock',
    card3Label: 'Estimasi Budget Restock',
  },
  finance: {
    navLabel: 'Keuangan',
    mobileLabel: 'Keuangan',
    pageTitle: 'Laporan Keuangan',
    pageSubtitle: 'Rekap pemasukan booking, pengeluaran restock, dan laba bersih bulanan.',
    panelTitle: 'Piutang Klien',
    card1Label: 'Pemasukan (Jurnal)',
    card2Label: 'Pengeluaran (Jurnal)',
    card3Label: 'Laba Bersih (Kas)',
    card4Label: 'Piutang Klien',
  },
  tasks: {
    navLabel: 'Tugas & Pekerjaan',
    mobileLabel: 'Tugas',
    pageTitle: 'Tugas & Pekerjaan',
    pageSubtitle:
      'Kelola jadwal tugas & pekerjaan mingguan, arsip Google Drive (konten, foto, video, laporan, class make up), dan posting Instagram.',
  },
  cms: {
    navLabel: 'Edit',
    mobileLabel: 'Edit',
    pageTitle: 'Edit Website',
    pageSubtitle: 'Ubah foto, header, hero, narasi, paket harga, dan footer website secara langsung.',
  },
  profile: {
    navLabel: 'Profile',
    mobileLabel: 'Profile',
    pageTitle: 'Profile Akun',
    pageSubtitle: 'Informasi akun admin yang sedang masuk dan pengaturan sesi.',
    panelTitle: 'Akun Login (Google)',
    card1Label: 'Status Sesi',
    card2Label: 'Database',
    card3Label: 'Kontak & Identitas Perusahaan',
  },
};

export interface InvoicePrintSettings {
  docTitle: string;
  studioTagline: string;
  billedToLabel: string;
  scheduleLabel: string;
  serviceColLabel: string;
  amountColLabel: string;
  paymentMethodTitle: string;
  paymentMethodText: string;
  termsTitle: string;
  termsLines: string[];
  footerNote: string;
  paidLabel: string;
  unpaidLabel: string;
  waGreetingDp?: string;
  waGreetingSettlement?: string;
}

export interface FinanceReportPrintSettings {
  reportTitlePrefix: string;
  showChart: boolean;
  showCategoryBreakdown: boolean;
  showReceivables: boolean;
  showSignature: boolean;
  signatureTitle: string;
  signatureName: string;
  footerNote: string;
}

export interface PrintSettings {
  invoice: InvoicePrintSettings;
  finance: FinanceReportPrintSettings;
}

export const DEFAULT_INVOICE_WA_GREETING_DP = [
  'Hello {clientName},',
  '',
  'Thank you for your 50% Down Payment (DP) for {service} (Booking ID: {bookingId}).',
  'Invoice No: {invoiceNo}',
  'Amount: {amount}',
  'Status: {status}',
  'Payment Date: {paymentDate}',
  '',
  'Please find your invoice PDF attached.',
  'Thank you for trusting {brandName}!',
].join('\n');

export const DEFAULT_INVOICE_WA_GREETING_SETTLEMENT = [
  'Hello {clientName},',
  '',
  'Thank you for your 50% Final Settlement for {service} (Booking ID: {bookingId}).',
  'Invoice No: {invoiceNo}',
  'Amount: {amount}',
  'Status: {status}',
  'Payment Date: {paymentDate}',
  '',
  'Please find your invoice PDF attached.',
  'Thank you for trusting {brandName}!',
].join('\n');

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  invoice: {
    docTitle: 'INVOICE',
    studioTagline: 'Professional - Certificated',
    billedToLabel: 'Billed To',
    scheduleLabel: 'Booking ID & Schedule',
    serviceColLabel: 'Service Description',
    amountColLabel: 'Amount',
    paymentMethodTitle: 'Payment Method (Bank Transfer)',
    paymentMethodText:
      'Bank Mandiri · a.n. I Gusti Agung Ayu Iswara · Account No: 1450015803519',
    termsTitle: 'Terms & Conditions',
    termsLines: [
      'Slot is secured upon receipt of a 50% down payment (DP).',
      'Cancellations result in forfeiture of the down payment (non-refundable).',
      'Final payment is due no later than H-1 at 17:00 WIB.',
    ],
    footerNote:
      'Thank you for trusting Makeupartist.byagnayu with your special moment.',
    paidLabel: 'PAID',
    unpaidLabel: 'UNPAID',
    waGreetingDp: DEFAULT_INVOICE_WA_GREETING_DP,
    waGreetingSettlement: DEFAULT_INVOICE_WA_GREETING_SETTLEMENT,
  },
  finance: {
    reportTitlePrefix: 'LAPORAN KEUANGAN',
    showChart: true,
    showCategoryBreakdown: true,
    showReceivables: true,
    showSignature: true,
    signatureTitle: 'Mengetahui,',
    signatureName: '',
    footerNote: '',
  },
};

export interface ArtistCertificate {
  id: string;
  title: string;
  issuer: string;
  image?: string;
}

export interface ArtistProfile {
  eyebrow: string;
  name: string;
  role: string;
  bio1: string;
  bio2: string;
  image?: string;
  credentials: string[];
  certificates?: ArtistCertificate[];
}

export const DEFAULT_ARTIST_PROFILE: ArtistProfile = {
  eyebrow: 'Profile Artist',
  name: 'I Gusti Agung Ayu Iswara',
  role: 'Professional · Certified Makeup Artist',
  bio1:
    'Berpengalaman dalam tata rias pengantin, editorial, dan acara istimewa dengan fokus pada tampilan kulit yang sehat, bercahaya, dan menyatu alami di setiap pencahayaan.',
  bio2:
    'Mengutamakan ketelitian skin-prep, kurasi produk high-end & luxury berstandar higienis, serta pendekatan personal agar setiap klien tampil percaya diri sepanjang acara.',
  image: '',
  credentials: [
    'Certified Professional MUA',
    'Bridal & Editorial Specialist',
    'Luxury & Hygienic Pro-Kit',
  ],
  certificates: [],
};

export type MusicPresetId =
  | 'piano-serenade'
  | 'bridal-harp'
  | 'paris-lounge'
  | 'zen-spa'
  | 'custom-audio';

export interface WebsiteMusicConfig {
  enabled: boolean;
  autoplay: boolean;
  preset: MusicPresetId;
  customAudioUrl?: string;
  customTrackName?: string;
  volume: number;
}

export const DEFAULT_MUSIC_CONFIG: WebsiteMusicConfig = {
  enabled: true,
  autoplay: true,
  preset: 'piano-serenade',
  customAudioUrl: '',
  customTrackName: '',
  volume: 0.7,
};

export interface WebsiteLangOverrides {
  navPortfolio?: string;
  navProKit?: string;
  navServices?: string;
  navReviews?: string;
  navProfile?: string;
  heroCta?: string;
  heroEyebrow?: string;
  heroTitleStart?: string;
  heroTitleAccent?: string;
  heroTitleEnd?: string;
  heroDesc?: string;
  kitEyebrow?: string;
  kitTitle?: string;
  kitDesc1?: string;
  kitDesc2?: string;
  portfolioEyebrow?: string;
  portfolioTitle?: string;
  servicesEyebrow?: string;
  servicesTitle?: string;
  servicesSubtitle?: string;
  bookPackageCta?: string;
  testimonialsEyebrow?: string;
  testimonialsTitle?: string;
  profileSectionEyebrow?: string;
  profileTitle?: string;
  profileVerifiedBadge?: string;
  certificatesHeading?: string;
  artistRole?: string;
  artistBio1?: string;
  artistBio2?: string;
  footerDesc?: string;
}

export interface WebsiteI18nConfig {
  defaultLang: 'id' | 'en';
  showSwitcher: boolean;
  id?: WebsiteLangOverrides;
  en?: WebsiteLangOverrides;
}

export const DEFAULT_I18N_CONFIG: WebsiteI18nConfig = {
  defaultLang: 'id',
  showSwitcher: true,
  id: {},
  en: {},
};

export interface SiteContent {
  brandName: string;
  brandSub: string;
  heroEyebrow: string;
  heroTitleStart: string;
  heroTitleAccent: string;
  heroTitleEnd: string;
  heroDesc: string;
  heroImage: string;
  heroStat1Value: string;
  heroStat1Label: string;
  heroStat2Value: string;
  heroStat2Label: string;
  heroStat3Value: string;
  heroStat3Label: string;
  kitEyebrow: string;
  kitTitle: string;
  kitDesc1: string;
  kitDesc2: string;
  kitImage: string;
  kitBrands: string[];
  footerDesc: string;
  footerAddress: string;
  footerHours: string;
  footerInstagram: string;
  footerThreads?: string;
  footerPhone?: string;
  footerEmail: string;
  footerCopyright: string;
  portfolio: PortfolioLook[];
  packages: ServicePackage[];
  testimonials: TestimonialItem[];
  adminLabels?: AdminLabels;
  artistProfile?: ArtistProfile;
  musicConfig?: WebsiteMusicConfig;
  i18nConfig?: WebsiteI18nConfig;
}

export type StudioTaskCategory =
  | 'Konten Muse'
  | 'Foto Produk'
  | 'Reels / Video'
  | 'Class Make Up'
  | 'Persiapan Klien'
  | 'Admin & Lainnya';

export interface StudioTaskItem {
  id: string;
  title: string;
  category: StudioTaskCategory;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  repeatWeekly?: boolean;
  status: 'Belum' | 'Proses' | 'Selesai';
  notes?: string;
  createdAt?: number;
}

export interface SocialContentPost {
  id: string;
  title: string;
  mediaType: 'IMAGE' | 'REELS';
  mediaUrl: string; // data URL or public HTTPS URL
  caption: string;
  scheduledDate?: string;
  linkedTaskId?: string;
  igStatus: 'draft' | 'published' | 'failed';
  igMediaId?: string;
  igPermalink?: string;
  igError?: string;
  createdAt: number;
}

export const TESTIMONIALS: TestimonialItem[] = [
  {
    id: 't1',
    quote:
      'Hasil makeup-nya benar-benar menyatu dengan kulit, tetap glowing dari akad pagi sampai resepsi malam tanpa crack sedikit pun.',
    author: 'Nadia Putri Maharani',
    event: 'Bridal Client · Jakarta Selatan',
  },
  {
    id: 't2',
    quote:
      'Tenang, detail, dan sangat higienis. Semua kuas dan produknya kelas dunia, rasanya seperti di-makeup untuk majalah Vogue.',
    author: 'Clarissa Tan',
    event: 'Editorial & Prewedding · Bali',
  },
  {
    id: 't3',
    quote:
      'Dari konsultasi look sampai hari-H semuanya terorganisir rapi. Pengingat H-1 dan panduan skin prep-nya sangat membantu.',
    author: 'Salsabila Rahman',
    event: 'Engagement Client · Menteng',
  },
];

export const DEFAULT_SITE_CONTENT: SiteContent = {
  brandName: 'Make Up Artist Byagnayu',
  brandSub: 'Professional - Certificated',
  heroEyebrow: 'Jakarta · Bali · Destination',
  heroTitleStart: 'Keindahan abadi, ',
  heroTitleAccent: 'disempurnakan',
  heroTitleEnd: ' untuk hari teristimewa Anda.',
  heroDesc:
    'Sentuhan editorial yang menonjolkan karakter asli kulit Anda—luminous, tahan lama, dan dirancang dengan kurasi produk luxury kelas dunia.',
  heroImage: '/images/hero-bridal.jpg',
  heroStat1Value: '320+',
  heroStat1Label: 'Bridal & Editorial',
  heroStat2Value: '14 Jam',
  heroStat2Label: 'Ketahanan Formula',
  heroStat3Value: '100%',
  heroStat3Label: 'High-End Pro Kit',
  kitEyebrow: 'Standar Kelas Dunia',
  kitTitle: 'Kulit yang tampak sehat, bukan riasan yang menutupi.',
  kitDesc1:
    'Mengadaptasi teknik skin-prep dari MUA editorial dunia seperti Lisa Eldridge dan Makeup by Mario, setiap sesi dimulai dari hidrasi presisi, sanitasi ketat, dan layering tipis agar hasil terlihat sempurna di mata maupun lensa kamera.',
  kitDesc2:
    'Seluruh stok produk, shade, dan kuas dipantau melalui sistem inventori studio kami untuk memastikan kesegaran dan higienitas maksimal.',
  kitImage: '/images/luxury-kit.jpg',
  kitBrands: [
    'Giorgio Armani Beauty',
    'Dior Backstage',
    'Charlotte Tilbury',
    'Makeup by Mario',
    'Hourglass',
    'Rare Beauty',
    'Hakuhodo Japan',
    'Embryolisse',
  ],
  footerDesc:
    'Studio tata rias pengantin & editorial dengan pendekatan personal, higienis, dan berstandar luxury internasional.',
  footerAddress: 'Jl. Kemang Raya No. 28, Jakarta Selatan',
  footerHours: 'By Appointment Only · 05.00 – 21.00 WIB',
  footerInstagram: '@makeupartist.byagnayu',
  footerThreads: '@makeupartist.byagnayu',
  footerPhone: '',
  footerEmail: 'makeupartistbyagungayu@gmail.com',
  footerCopyright: '© 2026 Makeupartist.byagnayu. Seluruh hak cipta dilindungi.',
  portfolio: PORTFOLIO_LOOKS,
  packages: SERVICE_PACKAGES,
  testimonials: TESTIMONIALS,
};

export const INITIAL_BOOKINGS: BookingItem[] = [
  {
    id: 'BK-2026-014',
    clientName: 'Aurelia Wijaya',
    phone: '0812-9087-1122',
    eventDate: '2026-12-26',
    eventTime: '05:30',
    service: 'Signature Bridal',
    location: 'The Dharmawangsa, Jakarta',
    totalPrice: 7500000,
    dpPaid: 3750000,
    status: 'DP Diterima',
    lookNotes: 'Akad ivory kebaya: soft rose champagne, bibir Satin Nude. Resepsi: bold bronzed glow.',
    reminderSent: true,
  },
  {
    id: 'BK-2026-015',
    clientName: 'Keisha Larasati',
    phone: '0811-2233-4455',
    eventDate: '2026-12-28',
    eventTime: '09:00',
    service: 'Engagement & Editorial',
    location: 'Studio Atelier Kemang',
    totalPrice: 2500000,
    dpPaid: 2500000,
    status: 'Lunas',
    lookNotes: 'Look: Fresh glass skin, feathery brows, peach blush.',
    reminderSent: false,
  },
  {
    id: 'BK-2026-016',
    clientName: 'Michelle Gunawan',
    phone: '0818-7766-5544',
    eventDate: '2027-01-03',
    eventTime: '07:00',
    service: 'Graduation & Party',
    location: 'Home Service · Pondok Indah',
    totalPrice: 1200000,
    dpPaid: 0,
    status: 'Menunggu DP',
    lookNotes: 'Natural glam, tahan keringat outdoor, hijab ivory.',
    reminderSent: false,
  },
  {
    id: 'BK-2026-017',
    clientName: 'Rania Kusuma',
    phone: '0813-5566-7788',
    eventDate: '2027-01-09',
    eventTime: '06:00',
    service: 'Signature Bridal',
    location: 'Four Seasons Jakarta',
    totalPrice: 7500000,
    dpPaid: 3750000,
    status: 'DP Diterima',
    lookNotes: 'Classic bridal timeless, kulit kering (ekstra hydrating prep).',
    reminderSent: false,
  },
  {
    id: 'BK-2026-012',
    clientName: 'Davina Santoso',
    phone: '0812-3344-9988',
    eventDate: '2026-12-18',
    eventTime: '08:00',
    service: 'Engagement & Editorial',
    location: 'Senopati Penthouse',
    totalPrice: 2500000,
    dpPaid: 2500000,
    status: 'Selesai',
    lookNotes: 'Warm terracotta editorial glam.',
    reminderSent: true,
  },
];

export const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'INV-001',
    name: 'Luminous Silk Foundation',
    brand: 'Giorgio Armani',
    category: 'Luxury',
    brandCountry: 'Italia (Italy)',
    productType: 'Foundation',
    shade: 'Shade 4 & 5.5',
    stock: 2,
    minStock: 1,
    unit: 'botol',
    unitPrice: 1180000,
    supplier: 'Sephora Pro / Duty Free',
    lastRestocked: '2026-11-12',
    expiryDate: '2028-06-30',
    restockHistory: [
      { date: '2026-11-12', qty: 1, unitPrice: 1180000, supplier: 'Sephora Pro / Duty Free', note: 'Restock shade 5.5' },
      { date: '2026-07-18', qty: 2, unitPrice: 1150000, supplier: 'Duty Free Changi', note: 'Pembelian awal pro-kit' },
    ],
  },
  {
    id: 'INV-002',
    name: 'Backstage Face & Body Foundation',
    brand: 'Dior',
    category: 'Luxury',
    brandCountry: 'Prancis (France)',
    productType: 'Foundation',
    shade: '1W / 2W / 3N',
    stock: 3,
    minStock: 1,
    unit: 'botol',
    unitPrice: 820000,
    supplier: 'Dior Beauty Boutique',
    lastRestocked: '2026-11-28',
    expiryDate: '2028-08-15',
    restockHistory: [
      { date: '2026-11-28', qty: 2, unitPrice: 820000, supplier: 'Dior Beauty Boutique', note: 'Shade 1W & 2W' },
    ],
  },
  {
    id: 'INV-003',
    name: 'Airbrush Flawless Setting Spray',
    brand: 'Charlotte Tilbury',
    category: 'High End',
    brandCountry: 'Inggris (UK)',
    productType: 'Setting Spray',
    shade: '100ml',
    stock: 1,
    minStock: 1,
    unit: 'botol',
    unitPrice: 680000,
    supplier: 'CT Authorized Import',
    lastRestocked: '2026-10-19',
    expiryDate: '2027-04-20',
    restockHistory: [
      { date: '2026-10-19', qty: 2, unitPrice: 680000, supplier: 'CT Authorized Import', note: 'Untuk musim wedding Des' },
    ],
  },
  {
    id: 'INV-004',
    name: 'Master Mattes Eyeshadow Palette',
    brand: 'Makeup by Mario',
    category: 'High End',
    brandCountry: 'Amerika Serikat (USA)',
    productType: 'Eyeshadow Palette',
    shade: 'Original Neutrals',
    stock: 2,
    minStock: 1,
    unit: 'palet',
    unitPrice: 950000,
    supplier: 'US Personal Shopper',
    lastRestocked: '2026-09-30',
    expiryDate: '2028-12-01',
    restockHistory: [
      { date: '2026-09-30', qty: 1, unitPrice: 950000, supplier: 'US Personal Shopper', note: 'Backup palette bridal' },
    ],
  },
  {
    id: 'INV-005',
    name: 'Matte Revolution Lipstick',
    brand: 'Charlotte Tilbury',
    category: 'High End',
    brandCountry: 'Inggris (UK)',
    productType: 'Lipstick',
    shade: 'Pillow Talk Original',
    stock: 1,
    minStock: 1,
    unit: 'pcs',
    unitPrice: 620000,
    supplier: 'CT Authorized Import',
    lastRestocked: '2026-10-05',
    expiryDate: '2027-09-10',
    restockHistory: [
      { date: '2026-10-05', qty: 2, unitPrice: 620000, supplier: 'CT Authorized Import', note: 'Shade favorit bride' },
    ],
  },
  {
    id: 'INV-006',
    name: 'Soft Pinch Liquid Blush',
    brand: 'Rare Beauty',
    category: 'Premium',
    brandCountry: 'Amerika Serikat (USA)',
    productType: 'Blush (Cream / Liquid)',
    shade: 'Hope / Bliss',
    stock: 4,
    minStock: 1,
    unit: 'pcs',
    unitPrice: 465000,
    supplier: 'Sephora Indonesia',
    lastRestocked: '2026-12-01',
    expiryDate: '2028-02-28',
    restockHistory: [
      { date: '2026-12-01', qty: 2, unitPrice: 465000, supplier: 'Sephora Indonesia', note: 'Restock warna Hope' },
    ],
  },
  {
    id: 'INV-007',
    name: 'Lait-Crème Concentré',
    brand: 'Embryolisse',
    category: 'Mid Range',
    brandCountry: 'Prancis (France)',
    productType: 'Skin Prep / Moisturizer',
    shade: '75ml',
    stock: 1,
    minStock: 1,
    unit: 'tube',
    unitPrice: 385000,
    supplier: 'Official Flagship',
    lastRestocked: '2026-11-02',
    expiryDate: '2027-03-15',
    restockHistory: [
      { date: '2026-11-02', qty: 2, unitPrice: 385000, supplier: 'Official Flagship', note: 'Skin prep wajib' },
    ],
  },
  {
    id: 'INV-008',
    name: 'Artis Oval & Sable Brush Set',
    brand: 'Hakuhodo / Sonia G',
    category: 'Luxury',
    brandCountry: 'Jepang (Japan)',
    productType: 'Brushes & Tools',
    shade: 'Pro Kit (12 pcs)',
    stock: 2,
    minStock: 1,
    unit: 'set',
    unitPrice: 4200000,
    supplier: 'Japan Direct',
    lastRestocked: '2026-08-14',
    expiryDate: '2035-01-01',
    restockHistory: [
      { date: '2026-08-14', qty: 1, unitPrice: 4200000, supplier: 'Japan Direct', note: 'Set utama studio' },
    ],
  },
  {
    id: 'INV-009',
    name: 'Disposable Mascara Wand & Lip Applicator',
    brand: 'Pro Hygiene',
    category: 'Budget / Mass Market',
    brandCountry: 'Indonesia',
    productType: 'Hygiene / Brush Cleaner',
    shade: 'Pack of 100',
    stock: 0,
    minStock: 1,
    unit: 'pack',
    unitPrice: 85000,
    supplier: 'Beauty Supply JKT',
    lastRestocked: '2026-11-15',
    expiryDate: '2029-01-01',
    restockHistory: [
      { date: '2026-11-15', qty: 3, unitPrice: 85000, supplier: 'Beauty Supply JKT', note: 'Kebutuhan sanitasi' },
    ],
  },
  {
    id: 'INV-010',
    name: 'Isopropyl Brush Cleaner 70%',
    brand: 'Cinema Secrets',
    category: 'Mid Range',
    brandCountry: 'Amerika Serikat (USA)',
    productType: 'Hygiene / Brush Cleaner',
    shade: '500ml',
    stock: 2,
    minStock: 1,
    unit: 'botol',
    unitPrice: 540000,
    supplier: 'Pro MUA Store',
    lastRestocked: '2026-11-20',
    expiryDate: '2028-05-01',
    restockHistory: [
      { date: '2026-11-20', qty: 1, unitPrice: 540000, supplier: 'Pro MUA Store', note: 'Quick-dry cleaner' },
    ],
  },
];

export const INITIAL_EXPENSES: ExpenseItem[] = [
  {
    id: 'EXP-01',
    date: '2026-12-01',
    category: 'Restock Kosmetik',
    description: 'Restock Rare Beauty Blush & Dior Backstage',
    amount: 2570000,
  },
  {
    id: 'EXP-02',
    date: '2026-12-08',
    category: 'Transport & Akomodasi',
    description: 'Home service & parkir hotel bridal Kemang',
    amount: 420000,
  },
  {
    id: 'EXP-03',
    date: '2026-12-14',
    category: 'Studio & Peralatan',
    description: 'Laundry handuk silk & lampu vanity',
    amount: 650000,
  },
  {
    id: 'EXP-04',
    date: '2026-12-19',
    category: 'Marketing',
    description: 'Editorial photoshoot konten Instagram',
    amount: 1500000,
  },
];

export const MONTHLY_STATS = [
  { month: 'Jul', income: 14500000, expense: 4100000 },
  { month: 'Agu', income: 18200000, expense: 5300000 },
  { month: 'Sep', income: 16800000, expense: 4800000 },
  { month: 'Okt', income: 22400000, expense: 6200000 },
  { month: 'Nov', income: 19600000, expense: 4950000 },
  { month: 'Des', income: 24800000, expense: 5140000 },
];
