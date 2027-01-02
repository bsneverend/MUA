import {
  DEFAULT_PRINT_SETTINGS,
  DEFAULT_SITE_CONTENT,
  type AdminLabels,
  type BookingItem,
  type ExpenseItem,
  type InventoryItem,
  type PrintSettings,
  type SiteContent,
} from '../data/studioData';

const VALID_BOOKING_STATUSES = new Set<BookingItem['status']>([
  'On Process',
  'Selesai',
  'DP Diterima',
  'Menunggu DP',
  'Lunas',
]);

const ADMIN_LABEL_TABS: ReadonlyArray<keyof AdminLabels> = [
  'overview',
  'bookings',
  'inventory',
  'finance',
  'tasks',
  'cms',
  'profile',
];

function clampStr(val: unknown, maxLen: number): string {
  if (val == null) return '';
  return String(val).slice(0, maxLen);
}

function clampOptStr(val: unknown, maxLen: number): string | undefined {
  if (val === undefined || val === null) return undefined;
  return String(val).slice(0, maxLen);
}

function safeNonNegNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Iteratively downscales and re-encodes an inline data:image/* URL so it stays
 * safely below the target character budget (for Firestore document & rules caps).
 */
export async function compressDataUrlToBudget(
  dataUrl: string,
  maxChars = 260_000,
  initialMaxDim = 1000
): Promise<string> {
  if (
    !dataUrl ||
    !dataUrl.startsWith('data:image/') ||
    dataUrl.length <= maxChars ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined'
  ) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const steps: Array<[number, number]> = [
        [initialMaxDim, 0.72],
        [Math.min(initialMaxDim, 820), 0.65],
        [Math.min(initialMaxDim, 640), 0.58],
        [Math.min(initialMaxDim, 480), 0.5],
        [360, 0.45],
        [280, 0.4],
      ];

      let best = dataUrl;
      for (const [maxDim, quality] of steps) {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) break;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const candidate = canvas.toDataURL('image/jpeg', quality);
        if (candidate.length < best.length) {
          best = candidate;
        }
        if (candidate.length <= maxChars) {
          resolve(candidate);
          return;
        }
      }
      resolve(best);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function compressFileToDataUrl(
  file: File,
  maxChars = 260_000,
  maxDim = 1000
): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
  return compressDataUrlToBudget(raw, maxChars, maxDim);
}

export async function sanitizeSiteContentForCloud(
  content: SiteContent
): Promise<Record<string, unknown>> {
  const merged: SiteContent = { ...DEFAULT_SITE_CONTENT, ...(content || {}) };

  let heroImage = await compressDataUrlToBudget(
    clampStr(merged.heroImage, 2_000_000),
    260_000,
    1000
  );
  let kitImage = await compressDataUrlToBudget(
    clampStr(merged.kitImage, 2_000_000),
    260_000,
    1000
  );

  // If heroImage/kitImage still somehow exceeds the 500k rules cap, fall back safely
  if (heroImage.length > 480_000) heroImage = DEFAULT_SITE_CONTENT.heroImage;
  if (kitImage.length > 480_000) kitImage = DEFAULT_SITE_CONTENT.kitImage;

  const rawPortfolio = Array.isArray(merged.portfolio)
    ? merged.portfolio.slice(0, 100)
    : DEFAULT_SITE_CONTENT.portfolio;
  let portfolio = await Promise.all(
    rawPortfolio.map(async (item) => ({
      id: clampStr(item?.id || `look-${Date.now()}`, 100),
      title: clampStr(item?.title, 150),
      category: item?.category || 'Bridal',
      image: await compressDataUrlToBudget(clampStr(item?.image, 2_000_000), 90_000, 720),
      note: clampStr(item?.note, 500),
      productsUsed: clampStr(item?.productsUsed, 300),
    }))
  );

  const rawPackages = Array.isArray(merged.packages)
    ? merged.packages.slice(0, 50)
    : DEFAULT_SITE_CONTENT.packages;
  let packages = await Promise.all(
    rawPackages.map(async (pkg) => ({
      id: clampStr(pkg?.id || `pkg-${Date.now()}`, 100),
      name: clampStr(pkg?.name, 150),
      tag: clampStr(pkg?.tag, 100),
      price: safeNonNegNum(pkg?.price, 0),
      duration: clampStr(pkg?.duration, 100),
      ...(pkg?.featured !== undefined ? { featured: Boolean(pkg.featured) } : {}),
      ...(pkg?.sampleImage
        ? {
            sampleImage: await compressDataUrlToBudget(
              clampStr(pkg.sampleImage, 2_000_000),
              90_000,
              720
            ),
          }
        : {}),
      features: Array.isArray(pkg?.features)
        ? pkg.features.slice(0, 30).map((f) => clampStr(f, 300))
        : [],
    }))
  );

  let testimonials = Array.isArray(merged.testimonials)
    ? await Promise.all(
        merged.testimonials.slice(0, 100).map(async (t) => ({
          id: clampStr(t?.id || `t-${Date.now()}`, 100),
          quote: clampStr(t?.quote, 1000),
          author: clampStr(t?.author, 150),
          event: clampStr(t?.event, 150),
          ...(t?.avatar
            ? {
                avatar: await compressDataUrlToBudget(
                  clampStr(t.avatar, 2_000_000),
                  55_000,
                  360
                ),
              }
            : {}),
        }))
      )
    : DEFAULT_SITE_CONTENT.testimonials;

  const kitBrands = Array.isArray(merged.kitBrands)
    ? merged.kitBrands.slice(0, 50).map((b) => clampStr(b, 120))
    : DEFAULT_SITE_CONTENT.kitBrands;

  let cleanAdminLabels: Record<string, Record<string, string>> | undefined;
  if (merged.adminLabels && typeof merged.adminLabels === 'object') {
    cleanAdminLabels = {};
    for (const tab of ADMIN_LABEL_TABS) {
      const src = merged.adminLabels[tab];
      if (src && typeof src === 'object') {
        cleanAdminLabels[tab] = stripUndefinedDeep({
          navLabel: clampStr(src.navLabel, 80),
          mobileLabel: clampStr(src.mobileLabel, 80),
          pageTitle: clampStr(src.pageTitle, 120),
          pageSubtitle: clampStr(src.pageSubtitle, 300),
          ...(src.panelTitle !== undefined ? { panelTitle: clampStr(src.panelTitle, 120) } : {}),
          ...(src.card1Label !== undefined ? { card1Label: clampStr(src.card1Label, 120) } : {}),
          ...(src.card2Label !== undefined ? { card2Label: clampStr(src.card2Label, 120) } : {}),
          ...(src.card3Label !== undefined ? { card3Label: clampStr(src.card3Label, 120) } : {}),
          ...(src.card4Label !== undefined ? { card4Label: clampStr(src.card4Label, 120) } : {}),
        });
      }
    }
  }

  let artistProfileImage = merged.artistProfile?.image
    ? await compressDataUrlToBudget(
        clampStr(merged.artistProfile.image, 2_000_000),
        160_000,
        840
      )
    : '';
  if (artistProfileImage.length > 260_000) artistProfileImage = '';

  let artistCertificates = Array.isArray(merged.artistProfile?.certificates)
    ? await Promise.all(
        merged.artistProfile.certificates.slice(0, 6).map(async (cert, idx) => {
          const compressedImg = cert?.image
            ? await compressDataUrlToBudget(
                clampStr(cert.image, 2_000_000),
                75_000,
                720
              )
            : '';
          return {
            id: clampStr(cert?.id || `cert-${idx + 1}`, 100),
            title: clampStr(cert?.title, 150),
            issuer: clampStr(cert?.issuer, 150),
            ...(compressedImg && compressedImg.length <= 160_000
              ? { image: compressedImg }
              : {}),
          };
        })
      )
    : [];

  const buildArtistProfile = () =>
    merged.artistProfile && typeof merged.artistProfile === 'object'
      ? stripUndefinedDeep({
          eyebrow: clampStr(merged.artistProfile.eyebrow, 120),
          name: clampStr(merged.artistProfile.name, 150),
          role: clampStr(merged.artistProfile.role, 200),
          bio1: clampStr(merged.artistProfile.bio1, 1500),
          bio2: clampStr(merged.artistProfile.bio2, 1500),
          ...(artistProfileImage ? { image: artistProfileImage } : {}),
          credentials: Array.isArray(merged.artistProfile.credentials)
            ? merged.artistProfile.credentials.slice(0, 15).map((c) => clampStr(c, 120))
            : [],
          certificates: artistCertificates,
        })
      : undefined;

  const validPresets = new Set([
    'piano-serenade',
    'bridal-harp',
    'paris-lounge',
    'zen-spa',
    'custom-audio',
  ]);
  const buildMusicConfig = () => {
    const mc = merged.musicConfig;
    if (!mc || typeof mc !== 'object') return undefined;
    const rawAudioUrl = clampStr(mc.customAudioUrl, 450_000);
    return stripUndefinedDeep({
      enabled: Boolean(mc.enabled),
      autoplay: Boolean(mc.autoplay),
      preset: validPresets.has(mc.preset) ? mc.preset : 'piano-serenade',
      customAudioUrl: rawAudioUrl,
      customTrackName: clampStr(mc.customTrackName, 120),
      volume: Math.min(1, Math.max(0.05, safeNonNegNum(mc.volume, 0.7))),
    });
  };

  const sanitizeLangMap = (obj: unknown): Record<string, string> => {
    if (!obj || typeof obj !== 'object') return {};
    const allowedKeys = [
      'navPortfolio',
      'navProKit',
      'navServices',
      'navReviews',
      'navProfile',
      'heroCta',
      'heroEyebrow',
      'heroTitleStart',
      'heroTitleAccent',
      'heroTitleEnd',
      'heroDesc',
      'kitEyebrow',
      'kitTitle',
      'kitDesc1',
      'kitDesc2',
      'portfolioEyebrow',
      'portfolioTitle',
      'servicesEyebrow',
      'servicesTitle',
      'servicesSubtitle',
      'bookPackageCta',
      'testimonialsEyebrow',
      'testimonialsTitle',
      'profileSectionEyebrow',
      'profileTitle',
      'profileVerifiedBadge',
      'certificatesHeading',
      'artistRole',
      'artistBio1',
      'artistBio2',
      'footerDesc',
    ];
    const src = obj as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const k of allowedKeys) {
      if (typeof src[k] === 'string' && src[k].trim()) {
        out[k] = clampStr(src[k], 1500);
      }
    }
    return out;
  };

  const buildI18nConfig = () => {
    const ic = merged.i18nConfig;
    if (!ic || typeof ic !== 'object') return undefined;
    return stripUndefinedDeep({
      defaultLang: ic.defaultLang === 'en' ? 'en' : 'id',
      showSwitcher: ic.showSwitcher !== false,
      id: sanitizeLangMap(ic.id),
      en: sanitizeLangMap(ic.en),
    });
  };

  const buildPayload = () =>
    stripUndefinedDeep({
      brandName: clampStr(merged.brandName, 150),
      brandSub: clampStr(merged.brandSub, 150),
      heroEyebrow: clampStr(merged.heroEyebrow, 200),
      heroTitleStart: clampStr(merged.heroTitleStart, 200),
      heroTitleAccent: clampStr(merged.heroTitleAccent, 200),
      heroTitleEnd: clampStr(merged.heroTitleEnd, 200),
      heroDesc: clampStr(merged.heroDesc, 2000),
      heroImage,
      heroStat1Value: clampStr(merged.heroStat1Value, 60),
      heroStat1Label: clampStr(merged.heroStat1Label, 100),
      heroStat2Value: clampStr(merged.heroStat2Value, 60),
      heroStat2Label: clampStr(merged.heroStat2Label, 100),
      heroStat3Value: clampStr(merged.heroStat3Value, 60),
      heroStat3Label: clampStr(merged.heroStat3Label, 100),
      kitEyebrow: clampStr(merged.kitEyebrow, 200),
      kitTitle: clampStr(merged.kitTitle, 300),
      kitDesc1: clampStr(merged.kitDesc1, 2000),
      kitDesc2: clampStr(merged.kitDesc2, 2000),
      kitImage,
      kitBrands,
      footerDesc: clampStr(merged.footerDesc, 1000),
      footerAddress: clampStr(merged.footerAddress, 300),
      footerHours: clampStr(merged.footerHours, 200),
      footerInstagram: clampStr(merged.footerInstagram, 200),
      footerThreads: clampStr(merged.footerThreads ?? '', 200),
      footerPhone: clampStr(merged.footerPhone ?? '', 60),
      footerEmail: clampStr(merged.footerEmail, 200),
      footerCopyright: clampStr(merged.footerCopyright, 200),
      portfolio,
      packages,
      testimonials,
      ...(cleanAdminLabels ? { adminLabels: cleanAdminLabels } : {}),
      ...(buildArtistProfile() ? { artistProfile: buildArtistProfile() } : {}),
      ...(buildMusicConfig() ? { musicConfig: buildMusicConfig() } : {}),
      ...(buildI18nConfig() ? { i18nConfig: buildI18nConfig() } : {}),
    });

  let payload = buildPayload();

  // Keep total document size comfortably below Firestore's 1 MiB hard limit
  if (JSON.stringify(payload).length > 820_000) {
    heroImage = await compressDataUrlToBudget(heroImage, 120_000, 720);
    kitImage = await compressDataUrlToBudget(kitImage, 120_000, 720);
    if (artistProfileImage) {
      artistProfileImage = await compressDataUrlToBudget(artistProfileImage, 70_000, 560);
    }
    if (artistCertificates.length > 0) {
      artistCertificates = await Promise.all(
        artistCertificates.map(async (c) => ({
          ...c,
          ...(c.image
            ? { image: await compressDataUrlToBudget(c.image, 35_000, 480) }
            : {}),
        }))
      );
    }
    portfolio = await Promise.all(
      portfolio.map(async (item) => ({
        ...item,
        image: await compressDataUrlToBudget(item.image, 45_000, 520),
      }))
    );
    packages = await Promise.all(
      packages.map(async (pkg) => ({
        ...pkg,
        ...(pkg.sampleImage
          ? { sampleImage: await compressDataUrlToBudget(pkg.sampleImage, 45_000, 520) }
          : {}),
      }))
    );
    testimonials = await Promise.all(
      testimonials.map(async (t) => ({
        ...t,
        ...(t.avatar
          ? { avatar: await compressDataUrlToBudget(t.avatar, 28_000, 260) }
          : {}),
      }))
    );
    payload = buildPayload();
  }

  return payload;
}

export function sanitizePrintSettingsForCloud(ps: PrintSettings): PrintSettings {
  const inv = { ...DEFAULT_PRINT_SETTINGS.invoice, ...(ps?.invoice || {}) };
  const fin = { ...DEFAULT_PRINT_SETTINGS.finance, ...(ps?.finance || {}) };
  return {
    invoice: {
      docTitle: clampStr(inv.docTitle, 100),
      studioTagline: clampStr(inv.studioTagline, 200),
      billedToLabel: clampStr(inv.billedToLabel, 100),
      scheduleLabel: clampStr(inv.scheduleLabel, 100),
      serviceColLabel: clampStr(inv.serviceColLabel, 100),
      amountColLabel: clampStr(inv.amountColLabel, 100),
      paymentMethodTitle: clampStr(inv.paymentMethodTitle, 150),
      paymentMethodText: clampStr(inv.paymentMethodText, 500),
      termsTitle: clampStr(inv.termsTitle, 150),
      termsLines: Array.isArray(inv.termsLines)
        ? inv.termsLines.slice(0, 30).map((line) => clampStr(line, 300))
        : [],
      footerNote: clampStr(inv.footerNote, 500),
      paidLabel: clampStr(inv.paidLabel, 40),
      unpaidLabel: clampStr(inv.unpaidLabel, 40),
      waGreetingDp: clampStr(inv.waGreetingDp, 2000),
      waGreetingSettlement: clampStr(inv.waGreetingSettlement, 2000),
    },
    finance: {
      reportTitlePrefix: clampStr(fin.reportTitlePrefix, 120),
      showChart: Boolean(fin.showChart),
      showCategoryBreakdown: Boolean(fin.showCategoryBreakdown),
      showReceivables: Boolean(fin.showReceivables),
      showSignature: Boolean(fin.showSignature),
      signatureTitle: clampStr(fin.signatureTitle, 100),
      signatureName: clampStr(fin.signatureName, 150),
      footerNote: clampStr(fin.footerNote, 500),
    },
  };
}

export function sanitizeBookingForCloud(b: BookingItem): Record<string, unknown> {
  const id = clampStr(b.id, 100).trim() || `BK-${Date.now().toString().slice(-6)}`;
  const clientName = clampStr(b.clientName, 200).trim() || 'Klien';
  const status: BookingItem['status'] = VALID_BOOKING_STATUSES.has(b.status)
    ? b.status
    : 'On Process';

  return stripUndefinedDeep({
    id,
    clientName,
    phone: clampStr(b.phone, 60),
    clientEmail: clampOptStr(b.clientEmail, 200),
    bookingDate: clampOptStr(b.bookingDate, 40),
    createdAt: b.createdAt !== undefined ? safeNonNegNum(b.createdAt, 0) : undefined,
    bookingSeq: b.bookingSeq !== undefined ? safeNonNegNum(b.bookingSeq, 0) : undefined,
    eventDate: clampStr(b.eventDate, 40),
    eventTime: clampStr(b.eventTime, 40),
    service: clampStr(b.service, 200),
    location: clampStr(b.location, 300),
    totalPrice: safeNonNegNum(b.totalPrice, 0),
    dpPercent:
      b.dpPercent !== undefined
        ? Math.min(99, Math.max(1, Math.round(safeNonNegNum(b.dpPercent, 50))))
        : undefined,
    dpPaid: safeNonNegNum(b.dpPaid, 0),
    dpPaidDate: clampOptStr(b.dpPaidDate, 40),
    dpPaidTime: clampOptStr(b.dpPaidTime, 40),
    settlementPaidDate: clampOptStr(b.settlementPaidDate, 40),
    status,
    dpLunas: b.dpLunas !== undefined ? Boolean(b.dpLunas) : undefined,
    settlementLunas: b.settlementLunas !== undefined ? Boolean(b.settlementLunas) : undefined,
    dpPosted: b.dpPosted !== undefined ? Boolean(b.dpPosted) : undefined,
    settlementPosted: b.settlementPosted !== undefined ? Boolean(b.settlementPosted) : undefined,
    lookNotes: clampStr(b.lookNotes, 2000),
    reminderSent: Boolean(b.reminderSent),
  });
}

export function sanitizeInventoryForCloud(item: InventoryItem): Record<string, unknown> {
  const id = clampStr(item.id, 100).trim() || `INV-${Date.now().toString().slice(-6)}`;
  const name = clampStr(item.name, 200).trim() || 'Produk';
  const restockHistory = Array.isArray(item.restockHistory)
    ? item.restockHistory.slice(0, 500).map((entry) =>
        stripUndefinedDeep({
          date: clampStr(entry?.date, 40),
          qty: safeNonNegNum(entry?.qty, 0),
          unitPrice: safeNonNegNum(entry?.unitPrice, 0),
          supplier: clampStr(entry?.supplier, 200),
          note: clampOptStr(entry?.note, 300),
        })
      )
    : [];

  return stripUndefinedDeep({
    id,
    name,
    brand: clampStr(item.brand, 150),
    category: clampStr(item.category, 100),
    brandCountry: clampStr(item.brandCountry, 100),
    productType: clampStr(item.productType, 100),
    shade: clampOptStr(item.shade, 150),
    stock: safeNonNegNum(item.stock, 0),
    minStock: safeNonNegNum(item.minStock, 0),
    unit: clampStr(item.unit, 60),
    unitPrice: safeNonNegNum(item.unitPrice, 0),
    supplier: clampStr(item.supplier, 200),
    lastRestocked: clampStr(item.lastRestocked, 40),
    expiryDate: clampStr(item.expiryDate, 40),
    restockHistory,
  });
}

export async function sanitizeExpenseForCloud(
  exp: ExpenseItem
): Promise<Record<string, unknown>> {
  const id = clampStr(exp.id, 100).trim() || `EXP-${Date.now().toString().slice(-6)}`;
  const type = exp.type === 'income' || exp.type === 'expense' ? exp.type : undefined;

  let receiptImage: string | undefined;
  if (exp.receiptImage && typeof exp.receiptImage === 'string') {
    const compressed = await compressDataUrlToBudget(exp.receiptImage, 260_000, 960);
    if (compressed.length <= 480_000) {
      receiptImage = compressed;
    }
  }

  const journalLines = Array.isArray(exp.journalLines)
    ? exp.journalLines.slice(0, 30).map((line) => ({
        accountCode: clampStr(line?.accountCode, 20),
        debit: safeNonNegNum(line?.debit, 0),
        credit: safeNonNegNum(line?.credit, 0),
      }))
    : undefined;

  return stripUndefinedDeep({
    id,
    date: clampStr(exp.date, 40),
    type,
    category: clampStr(exp.category, 100),
    description: clampStr(exp.description, 1000),
    amount: safeNonNegNum(exp.amount, 0),
    receiptImage,
    bookingId: clampOptStr(exp.bookingId, 100),
    debitAccountCode: clampOptStr(exp.debitAccountCode, 20),
    creditAccountCode: clampOptStr(exp.creditAccountCode, 20),
    journalLines,
    taxInvoiceNumber: clampOptStr(exp.taxInvoiceNumber, 60),
    taxCounterparty: clampOptStr(exp.taxCounterparty, 150),
  });
}
