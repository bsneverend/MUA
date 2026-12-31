import {
  DEFAULT_ARTIST_PROFILE,
  DEFAULT_SITE_CONTENT,
  PORTFOLIO_LOOKS,
  SERVICE_PACKAGES,
  TESTIMONIALS,
} from '../data/studioData';

export type WebsiteLang = 'id' | 'en';

export const WEBSITE_LANG_STORAGE_KEY = 'byagnayu_site_lang';

export const getInitialWebsiteLang = (): WebsiteLang => {
  if (typeof window === 'undefined') return 'id';
  try {
    const saved = window.localStorage.getItem(WEBSITE_LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'id';
};

export const saveWebsiteLang = (lang: WebsiteLang): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEBSITE_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
};

export interface WebsiteCopy {
  navAriaLabel: string;
  navPortfolio: string;
  navProKit: string;
  navServices: string;
  navReviews: string;
  navProfile: string;
  langSwitchAria: string;
  heroCta: string;
  portfolioEyebrow: string;
  portfolioTitle: string;
  categoryAll: string;
  servicesEyebrow: string;
  servicesTitle: string;
  servicesSubtitle: string;
  servicesListAria: string;
  packageBadgePrefix: string;
  investmentLabel: string;
  inclusionsLabel: string;
  packageFooterNote: string;
  bookPackageCta: string;
  testimonialsEyebrow: string;
  testimonialsTitle: string;
  profileSectionEyebrow: string;
  studioColTitle: string;
  contactColTitle: string;
  credentialsLabel: string;
  tileLocationLabel: string;
  tileHoursLabel: string;
  tileWaLabel: string;
  tileIgLabel: string;
  tileEmailLabel: string;
  profileVerifiedBadge: string;
  certificatesHeading: string;
  certificatesEmptyTitle: string;
  certificatesEmptySub: string;
  certificatePreviewLabel: string;
  soundOnAria: string;
  soundOffAria: string;
  soundTapToPlay: string;
  mapTooltip: string;
  hoursTooltip: string;
  waTooltip: string;
  igTooltip: string;
  emailTooltip: string;
  waGreeting: (brandName: string) => string;
  modalTitle: string;
  modalCloseAria: string;
  modalSuccessTitle: string;
  modalSuccessPrefix: string;
  modalSuccessSuffix: string;
  modalCloseBtn: string;
  modalSendWaBtn: string;
  fieldFullName: string;
  fieldFullNamePlaceholder: string;
  fieldWhatsapp: string;
  fieldPackage: string;
  fieldEventDate: string;
  fieldStartTime: string;
  fieldLocation: string;
  fieldLocationPlaceholder: string;
  fieldNotes: string;
  fieldNotesPlaceholder: string;
  modalSubmitBtn: string;
  bookingWaMessage: (params: {
    brandName: string;
    clientName: string;
    phone: string;
    serviceLabel: string;
    eventDate: string;
    eventTime: string;
    location: string;
    lookNotes: string;
  }) => string;
}

export const WEBSITE_COPY: Record<WebsiteLang, WebsiteCopy> = {
  id: {
    navAriaLabel: 'Navigasi utama',
    navPortfolio: 'Portofolio',
    navProKit: 'Pro Kit',
    navServices: 'Layanan',
    navReviews: 'Testimoni',
    navProfile: 'Profile',
    langSwitchAria: 'Pilih bahasa website',
    heroCta: 'Cek Jadwal & Reservasi',
    portfolioEyebrow: 'The Lookbook',
    portfolioTitle: 'Portofolio Pilihan',
    categoryAll: 'Semua',
    servicesEyebrow: 'Services & Rate Card',
    servicesTitle: 'Layanan & Paket',
    servicesSubtitle:
      'Pilih paket untuk melihat rincian layanan. Setiap sesi dapat disesuaikan dengan lokasi home service dan pendamping keluarga.',
    servicesListAria: 'Daftar Paket Layanan',
    packageBadgePrefix: 'Paket',
    investmentLabel: 'Investasi',
    inclusionsLabel: 'Yang Termasuk Dalam Paket',
    packageFooterNote:
      'DP 50% untuk mengunci slot jadwal · Tersedia layanan home service & tambahan makeup keluarga.',
    bookPackageCta: 'Reservasi Paket Ini',
    testimonialsEyebrow: 'Kata Mereka',
    testimonialsTitle: 'Kepercayaan Klien Kami',
    profileSectionEyebrow: 'Profile & Kontak',
    studioColTitle: 'Studio & Alamat',
    contactColTitle: 'Hubungi Langsung',
    credentialsLabel: 'Sertifikasi & Keahlian',
    tileLocationLabel: 'Lokasi Studio',
    tileHoursLabel: 'Jadwal & Reservasi',
    tileWaLabel: 'WhatsApp',
    tileIgLabel: 'Instagram',
    tileEmailLabel: 'Email',
    profileVerifiedBadge: 'Certified Artist',
    certificatesHeading: 'Sertifikat',
    certificatesEmptyTitle: 'Sertifikasi Profesional MUA',
    certificatesEmptySub: 'Dokumen sertifikat resmi tersedia di studio',
    certificatePreviewLabel: 'Lihat sertifikat',
    soundOnAria: 'Matikan instrumen musik latar',
    soundOffAria: 'Nyalakan instrumen musik latar',
    soundTapToPlay: 'Aktifkan Musik',
    mapTooltip: 'Buka lokasi studio di Google Maps',
    hoursTooltip: 'Klik untuk reservasi jadwal',
    waTooltip: 'Chat langsung via WhatsApp',
    igTooltip: 'Buka profil Instagram',
    emailTooltip: 'Kirim email',
    waGreeting: (brandName) =>
      `Halo ${brandName}, saya ingin bertanya mengenai layanan & jadwal makeup.`,
    modalTitle: 'Reservasi Jadwal',
    modalCloseAria: 'Tutup',
    modalSuccessTitle: 'Permintaan Reservasi Siap Dikirim',
    modalSuccessPrefix: 'Terima kasih, ',
    modalSuccessSuffix:
      '. Silakan lanjutkan konfirmasi jadwal dan ketersediaan slot melalui WhatsApp studio kami.',
    modalCloseBtn: 'Tutup',
    modalSendWaBtn: 'Kirim via WhatsApp',
    fieldFullName: 'Nama Lengkap',
    fieldFullNamePlaceholder: 'mis. Amanda Wijaya',
    fieldWhatsapp: 'No. WhatsApp',
    fieldPackage: 'Pilih Paket Layanan',
    fieldEventDate: 'Tanggal Acara',
    fieldStartTime: 'Jam Mulai',
    fieldLocation: 'Lokasi / Venue',
    fieldLocationPlaceholder: 'Hotel / Rumah / Studio',
    fieldNotes: 'Catatan Makeup / Referensi Look',
    fieldNotesPlaceholder:
      'Warna busana, jenis kulit, atau referensi look yang diinginkan...',
    modalSubmitBtn: 'Kirim Permintaan Reservasi',
    bookingWaMessage: (p) =>
      [
        `Halo ${p.brandName}, saya ingin reservasi jadwal makeup:`,
        '',
        `Nama: ${p.clientName}`,
        `No. WhatsApp: ${p.phone}`,
        `Paket: ${p.serviceLabel}`,
        `Tanggal Acara: ${p.eventDate}`,
        `Jam Mulai: ${p.eventTime} WIB`,
        `Lokasi / Venue: ${p.location}`,
        `Catatan Look: ${p.lookNotes || '-'}`,
      ].join('\n'),
  },
  en: {
    navAriaLabel: 'Main navigation',
    navPortfolio: 'Portfolio',
    navProKit: 'Pro Kit',
    navServices: 'Services',
    navReviews: 'Testimonials',
    navProfile: 'Profile',
    langSwitchAria: 'Select website language',
    heroCta: 'Check Schedule & Reserve',
    portfolioEyebrow: 'The Lookbook',
    portfolioTitle: 'Selected Portfolio',
    categoryAll: 'All',
    servicesEyebrow: 'Services & Rate Card',
    servicesTitle: 'Services & Packages',
    servicesSubtitle:
      'Select a package to explore full inclusions. Every session can be tailored for home service locations and family touch-ups.',
    servicesListAria: 'Service Packages List',
    packageBadgePrefix: 'Package',
    investmentLabel: 'Investment',
    inclusionsLabel: "What's Included",
    packageFooterNote:
      '50% down payment to lock your slot · Home service & additional family makeup available.',
    bookPackageCta: 'Reserve This Package',
    testimonialsEyebrow: 'Testimonials',
    testimonialsTitle: 'Trusted by Our Clients',
    profileSectionEyebrow: 'Profile & Contact',
    studioColTitle: 'Studio & Address',
    contactColTitle: 'Direct Contact',
    credentialsLabel: 'Certifications & Specialties',
    tileLocationLabel: 'Studio Location',
    tileHoursLabel: 'Schedule & Reservation',
    tileWaLabel: 'WhatsApp',
    tileIgLabel: 'Instagram',
    tileEmailLabel: 'Email',
    profileVerifiedBadge: 'Certified Artist',
    certificatesHeading: 'Certificates',
    certificatesEmptyTitle: 'Certified Professional MUA',
    certificatesEmptySub: 'Official certification credentials available at studio',
    certificatePreviewLabel: 'View certificate',
    soundOnAria: 'Mute background instrumental music',
    soundOffAria: 'Play background instrumental music',
    soundTapToPlay: 'Enable Music',
    mapTooltip: 'Open studio location in Google Maps',
    hoursTooltip: 'Click to reserve a schedule',
    waTooltip: 'Chat directly via WhatsApp',
    igTooltip: 'Open Instagram profile',
    emailTooltip: 'Send an email',
    waGreeting: (brandName) =>
      `Hello ${brandName}, I would like to inquire about your makeup services & availability.`,
    modalTitle: 'Schedule Reservation',
    modalCloseAria: 'Close',
    modalSuccessTitle: 'Reservation Request Ready',
    modalSuccessPrefix: 'Thank you, ',
    modalSuccessSuffix:
      '. Please continue via our studio WhatsApp to confirm your schedule and slot availability.',
    modalCloseBtn: 'Close',
    modalSendWaBtn: 'Send via WhatsApp',
    fieldFullName: 'Full Name',
    fieldFullNamePlaceholder: 'e.g. Amanda Wijaya',
    fieldWhatsapp: 'WhatsApp Number',
    fieldPackage: 'Select Service Package',
    fieldEventDate: 'Event Date',
    fieldStartTime: 'Start Time',
    fieldLocation: 'Location / Venue',
    fieldLocationPlaceholder: 'Hotel / Home / Studio',
    fieldNotes: 'Makeup Notes / Look Reference',
    fieldNotesPlaceholder:
      'Outfit color, skin type, or desired look references...',
    modalSubmitBtn: 'Send Reservation Request',
    bookingWaMessage: (p) =>
      [
        `Hello ${p.brandName}, I would like to book a makeup appointment:`,
        '',
        `Name: ${p.clientName}`,
        `WhatsApp: ${p.phone}`,
        `Package: ${p.serviceLabel}`,
        `Event Date: ${p.eventDate}`,
        `Start Time: ${p.eventTime} WIB`,
        `Location / Venue: ${p.location}`,
        `Look Notes: ${p.lookNotes || '-'}`,
      ].join('\n'),
  },
};

// Map default Indonesian CMS strings to polished English equivalents when user views in EN.
// Custom edits made by the studio owner in CMS pass through untouched.
const DEFAULT_EN_MAP: Record<string, string> = {
  [DEFAULT_SITE_CONTENT.heroTitleStart]: 'Timeless beauty, ',
  [DEFAULT_SITE_CONTENT.heroTitleAccent]: 'perfected',
  [DEFAULT_SITE_CONTENT.heroTitleEnd]: ' for your most memorable day.',
  [DEFAULT_SITE_CONTENT.heroDesc]:
    'An editorial touch that elevates your natural radiance—luminous, long-wearing, and crafted with a curated luxury pro-kit.',
  [DEFAULT_SITE_CONTENT.heroStat2Value]: '14 Hrs',
  [DEFAULT_SITE_CONTENT.heroStat2Label]: 'Formula Longevity',
  [DEFAULT_SITE_CONTENT.kitEyebrow]: 'World-Class Standard',
  [DEFAULT_SITE_CONTENT.kitTitle]: 'Healthy, radiant skin—never heavy makeup.',
  [DEFAULT_SITE_CONTENT.kitDesc1]:
    'Adapting skin-prep techniques from global editorial artists such as Lisa Eldridge and Makeup by Mario, every session begins with precision hydration, strict hygiene, and micro-layering for a seamless finish both in person and on camera.',
  [DEFAULT_SITE_CONTENT.kitDesc2]:
    'Every product, shade, and brush in our kit is tracked through our studio inventory system to guarantee maximum freshness and hygiene.',
  [DEFAULT_SITE_CONTENT.footerDesc]:
    'Bridal & editorial makeup artistry with a personal, hygienic approach and international luxury standards.',
  [DEFAULT_SITE_CONTENT.footerCopyright]:
    '© 2026 Makeupartist.byagnayu. All rights reserved.',
  [DEFAULT_ARTIST_PROFILE.eyebrow]: 'Artist Profile',
  [DEFAULT_ARTIST_PROFILE.bio1]:
    'Experienced in bridal, editorial, and special-occasion artistry with a signature focus on healthy, luminous skin that blends naturally under every lighting condition.',
  [DEFAULT_ARTIST_PROFILE.bio2]:
    'Dedicated to meticulous skin preparation, hygienically curated high-end & luxury products, and a tailored personal experience so every client feels effortlessly confident all day.',
  [PORTFOLIO_LOOKS[0].note]:
    'Luminous glass skin paired with soft rose-champagne tones for bridal ceremonies & kebaya.',
  [PORTFOLIO_LOOKS[1].note]:
    'Warm red-carpet sculpted contour with nude-beige lip glaze and feathered brows.',
  [PORTFOLIO_LOOKS[2].note]:
    'Fresh, lightweight, all-day radiant finish designed for graduations & engagements.',
  [PORTFOLIO_LOOKS[3].note]:
    'Classic timeless elegance with soft terracotta-red lips and a porcelain complexion.',
  [SERVICE_PACKAGES[0].duration]: '3.5 – 4 Hours · Ceremony & Reception',
  [SERVICE_PACKAGES[0].features[0]]:
    'Luxury skin prep (hydrating mask & lymphatic massage)',
  [SERVICE_PACKAGES[0].features[1]]:
    'Full waterproof complexion lasting up to 14 hours',
  [SERVICE_PACKAGES[0].features[2]]:
    '1x touch-up during outfit change / reception',
  [SERVICE_PACKAGES[0].features[3]]:
    'Custom premium lashes & hairdo / hijab styling',
  [SERVICE_PACKAGES[0].features[4]]:
    'Moodboard consultation & shade matching (D-14)',
  [SERVICE_PACKAGES[1].duration]: '2 – 2.5 Hours',
  [SERVICE_PACKAGES[1].features[0]]:
    'Tailored skin prep matched to skin type & camera lighting',
  [SERVICE_PACKAGES[1].features[1]]:
    'Look options: Korean Dewy, Soft Glam, or Classic Bold',
  [SERVICE_PACKAGES[1].features[2]]:
    'Natural-fluffy lashes & modern hairdo / hijab styling',
  [SERVICE_PACKAGES[1].features[3]]:
    'High-end luxury products (Armani, Dior, Charlotte Tilbury)',
  [SERVICE_PACKAGES[1].features[4]]: 'Complimentary mini touch-up kit for client',
  [SERVICE_PACKAGES[2].duration]: '1.5 Hours',
  [SERVICE_PACKAGES[2].features[0]]:
    'Lightweight, photo-friendly complexion (zero flashback)',
  [SERVICE_PACKAGES[2].features[1]]:
    'Natural precision brows & healthy radiant blush',
  [SERVICE_PACKAGES[2].features[2]]: 'Transfer-resistant lip combo',
  [SERVICE_PACKAGES[2].features[3]]:
    'Includes simple hair styling / neat hijab styling',
  [SERVICE_PACKAGES[2].features[4]]: 'In-city home service available',
  [TESTIMONIALS[0].quote]:
    'The makeup melted seamlessly into my skin and stayed glowing from the morning ceremony until the evening reception without a single crease.',
  [TESTIMONIALS[1].quote]:
    'Calm, detail-oriented, and impeccably hygienic. Every brush and product felt world-class—like getting ready for a Vogue editorial.',
  [TESTIMONIALS[2].quote]:
    'From look consultation to the big day everything was seamlessly organized. The D-1 reminder and skin-prep guide were so helpful.',
};

export const localizeCmsText = (text: string | undefined, lang: WebsiteLang): string => {
  if (!text) return '';
  if (lang === 'id') return text;
  const exact = DEFAULT_EN_MAP[text] ?? DEFAULT_EN_MAP[text.trim()];
  if (exact) return exact;
  // Lightly translate common Indonesian time units in durations when switching to EN
  if (/\bJam\b/.test(text)) {
    return text.replace(/\bJam\b/g, 'Hours');
  }
  return text;
};
