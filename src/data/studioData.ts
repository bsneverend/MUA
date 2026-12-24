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
  features: string[];
}

export interface BookingItem {
  id: string;
  clientName: string;
  phone: string;
  eventDate: string;
  eventTime: string;
  service: string;
  location: string;
  totalPrice: number;
  dpPaid: number;
  status: 'DP Diterima' | 'Menunggu DP' | 'Lunas' | 'Selesai';
  lookNotes: string;
  reminderSent: boolean;
}

export const DEFAULT_INVENTORY_CATEGORIES = [
  'Complexion',
  'Eyes',
  'Lips',
  'Skin Prep',
  'Brushes & Tools',
  'Hygiene',
];

export interface InventoryItem {
  id: string;
  name: string;
  brand: string;
  category: string;
  shade?: string;
  stock: number;
  minStock: number;
  unit: string;
  unitPrice: number;
  supplier: string;
  lastRestocked: string;
}

export interface ExpenseItem {
  id: string;
  date: string;
  category: 'Restock Kosmetik' | 'Transport & Akomodasi' | 'Studio & Peralatan' | 'Marketing' | 'Lainnya';
  description: string;
  amount: number;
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
    tag: 'Paling Diminati',
    price: 7500000,
    duration: '3.5 – 4 Jam · Akad & Resepsi',
    featured: true,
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
}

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
  footerEmail: string;
  footerCopyright: string;
  portfolio: PortfolioLook[];
  packages: ServicePackage[];
  testimonials: TestimonialItem[];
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
  brandName: 'Makeupartist.byagnayu',
  brandSub: 'Luxury Makeup Artistry',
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
  footerEmail: 'hello@makeupartistbyagnayu.id',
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
    category: 'Complexion',
    shade: 'Shade 4 & 5.5',
    stock: 2,
    minStock: 2,
    unit: 'botol',
    unitPrice: 1180000,
    supplier: 'Sephora Pro / Duty Free',
    lastRestocked: '2026-11-12',
  },
  {
    id: 'INV-002',
    name: 'Backstage Face & Body Foundation',
    brand: 'Dior',
    category: 'Complexion',
    shade: '1W / 2W / 3N',
    stock: 3,
    minStock: 2,
    unit: 'botol',
    unitPrice: 820000,
    supplier: 'Dior Beauty Boutique',
    lastRestocked: '2026-11-28',
  },
  {
    id: 'INV-003',
    name: 'Airbrush Flawless Setting Spray',
    brand: 'Charlotte Tilbury',
    category: 'Skin Prep',
    shade: '100ml',
    stock: 1,
    minStock: 3,
    unit: 'botol',
    unitPrice: 680000,
    supplier: 'CT Authorized Import',
    lastRestocked: '2026-10-19',
  },
  {
    id: 'INV-004',
    name: 'Master Mattes Eyeshadow Palette',
    brand: 'Makeup by Mario',
    category: 'Eyes',
    shade: 'Original Neutrals',
    stock: 2,
    minStock: 1,
    unit: 'palet',
    unitPrice: 950000,
    supplier: 'US Personal Shopper',
    lastRestocked: '2026-09-30',
  },
  {
    id: 'INV-005',
    name: 'Matte Revolution Lipstick',
    brand: 'Charlotte Tilbury',
    category: 'Lips',
    shade: 'Pillow Talk Original',
    stock: 1,
    minStock: 2,
    unit: 'pcs',
    unitPrice: 620000,
    supplier: 'CT Authorized Import',
    lastRestocked: '2026-10-05',
  },
  {
    id: 'INV-006',
    name: 'Soft Pinch Liquid Blush',
    brand: 'Rare Beauty',
    category: 'Complexion',
    shade: 'Hope / Bliss',
    stock: 4,
    minStock: 2,
    unit: 'pcs',
    unitPrice: 465000,
    supplier: 'Sephora Indonesia',
    lastRestocked: '2026-12-01',
  },
  {
    id: 'INV-007',
    name: 'Lait-Crème Concentré',
    brand: 'Embryolisse',
    category: 'Skin Prep',
    shade: '75ml',
    stock: 1,
    minStock: 3,
    unit: 'tube',
    unitPrice: 385000,
    supplier: 'Official Flagship',
    lastRestocked: '2026-11-02',
  },
  {
    id: 'INV-008',
    name: 'Artis Oval & Sable Brush Set',
    brand: 'Hakuhodo / Sonia G',
    category: 'Brushes & Tools',
    shade: 'Pro Kit (12 pcs)',
    stock: 2,
    minStock: 1,
    unit: 'set',
    unitPrice: 4200000,
    supplier: 'Japan Direct',
    lastRestocked: '2026-08-14',
  },
  {
    id: 'INV-009',
    name: 'Disposable Mascara Wand & Lip Applicator',
    brand: 'Pro Hygiene',
    category: 'Hygiene',
    shade: 'Pack of 100',
    stock: 1,
    minStock: 4,
    unit: 'pack',
    unitPrice: 85000,
    supplier: 'Beauty Supply JKT',
    lastRestocked: '2026-11-15',
  },
  {
    id: 'INV-010',
    name: 'Isopropyl Brush Cleaner 70%',
    brand: 'Cinema Secrets',
    category: 'Hygiene',
    shade: '500ml',
    stock: 2,
    minStock: 2,
    unit: 'botol',
    unitPrice: 540000,
    supplier: 'Pro MUA Store',
    lastRestocked: '2026-11-20',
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
