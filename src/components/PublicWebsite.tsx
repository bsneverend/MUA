import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Check,
  Calendar,
  MapPin,
  Camera,
  Mail,
  Phone,
  VolumeX,
  X,
  LayoutDashboard,
} from 'lucide-react';
import {
  DEFAULT_ARTIST_PROFILE,
  DEFAULT_I18N_CONFIG,
  DEFAULT_MUSIC_CONFIG,
  formatIDR,
  type ArtistCertificate,
  type SiteContent,
  type WebsiteLangOverrides,
} from '../data/studioData';
import {
  WEBSITE_COPY,
  WEBSITE_LANG_STORAGE_KEY,
  getInitialWebsiteLang,
  localizeCmsText,
  saveWebsiteLang,
  type WebsiteLang,
} from '../utils/websiteI18n';
import { ambientAudio, type AmbientAudioState } from '../utils/ambientAudio';
import { AiAssistantWidget } from './AiAssistantWidget';
import {
  findSlotConflict,
  formatSlotRange,
  getBookedSlotsForDate,
  parsePackageDurationMins,
  type PublicBookedSlot,
} from '../utils/scheduleConflict';

interface PublicWebsiteProps {
  content: SiteContent;
  bookedSlots?: PublicBookedSlot[];
  onOpenAdmin: () => void;
}

const CATEGORIES = ['Semua', 'Bridal', 'Editorial', 'Graduation', 'Evening'] as const;

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  content,
  bookedSlots = [],
  onOpenAdmin,
}) => {
  const i18nConfig = {
    ...DEFAULT_I18N_CONFIG,
    ...(content.i18nConfig || {}),
  };
  const musicConfig = {
    ...DEFAULT_MUSIC_CONFIG,
    ...(content.musicConfig || {}),
  };

  const [lang, setLang] = useState<WebsiteLang>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(WEBSITE_LANG_STORAGE_KEY);
        if (saved === 'id' || saved === 'en') return saved;
      } catch {
        // ignore
      }
    }
    return i18nConfig.defaultLang === 'en' ? 'en' : getInitialWebsiteLang();
  });
  const [audioState, setAudioState] = useState<AmbientAudioState>(() =>
    ambientAudio.getState()
  );
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>('Semua');
  const [selectedPkgId, setSelectedPkgId] = useState<string>(
    () => content.packages.find((p) => p.featured)?.id || content.packages[0]?.id || ''
  );
  const [bookingModalOpen, setBookingModalOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('reserve') === '1' || window.location.hash === '#reserve';
  });
  const [bookingSubmitted, setBookingSubmitted] = useState(false);
  const [previewCert, setPreviewCert] = useState<ArtistCertificate | null>(null);

  const langOverrides: WebsiteLangOverrides =
    (lang === 'en' ? i18nConfig.en : i18nConfig.id) || {};
  const baseCopy = WEBSITE_COPY[lang];
  const t = {
    ...baseCopy,
    navPortfolio: langOverrides.navPortfolio || baseCopy.navPortfolio,
    navProKit: langOverrides.navProKit || baseCopy.navProKit,
    navServices: langOverrides.navServices || baseCopy.navServices,
    navReviews: langOverrides.navReviews || baseCopy.navReviews,
    navProfile: langOverrides.navProfile || baseCopy.navProfile,
    heroCta: langOverrides.heroCta || baseCopy.heroCta,
    portfolioEyebrow: langOverrides.portfolioEyebrow || baseCopy.portfolioEyebrow,
    portfolioTitle: langOverrides.portfolioTitle || baseCopy.portfolioTitle,
    servicesEyebrow: langOverrides.servicesEyebrow || baseCopy.servicesEyebrow,
    servicesTitle: langOverrides.servicesTitle || baseCopy.servicesTitle,
    servicesSubtitle: langOverrides.servicesSubtitle || baseCopy.servicesSubtitle,
    bookPackageCta: langOverrides.bookPackageCta || baseCopy.bookPackageCta,
    testimonialsEyebrow: langOverrides.testimonialsEyebrow || baseCopy.testimonialsEyebrow,
    testimonialsTitle: langOverrides.testimonialsTitle || baseCopy.testimonialsTitle,
    profileSectionEyebrow:
      langOverrides.profileSectionEyebrow || baseCopy.profileSectionEyebrow,
    profileTitle: langOverrides.profileTitle || langOverrides.navProfile || baseCopy.navProfile,
    profileVerifiedBadge:
      langOverrides.profileVerifiedBadge || baseCopy.profileVerifiedBadge,
    certificatesHeading:
      langOverrides.certificatesHeading || baseCopy.certificatesHeading,
  };
  const loc = (text: string | undefined, overrideKey?: keyof WebsiteLangOverrides) => {
    if (overrideKey && langOverrides[overrideKey]?.trim()) {
      return langOverrides[overrideKey]!;
    }
    return localizeCmsText(text, lang);
  };

  useEffect(() => {
    ambientAudio.configure(musicConfig);
    const unsubscribe = ambientAudio.subscribe(setAudioState);
    let unlocked = false;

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

    const removeUnlockListeners = () => {
      window.removeEventListener('pointerdown', unlockOnInteraction);
      window.removeEventListener('click', unlockOnInteraction);
      window.removeEventListener('touchstart', unlockOnInteraction);
      window.removeEventListener('keydown', unlockOnInteraction);
    };

    if (musicConfig.enabled && musicConfig.autoplay) {
      void ambientAudio.tryStart(false);
      // Always listen for first user interaction to ensure unmuted playback if browser initially muted/blocked it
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
      ambientAudio.stopAndRelease();
    };
  }, [
    musicConfig.enabled,
    musicConfig.autoplay,
    musicConfig.preset,
    musicConfig.customAudioUrl,
    musicConfig.volume,
  ]);

  const handleSelectLang = (next: WebsiteLang) => {
    setLang(next);
    saveWebsiteLang(next);
  };

  const defaultPkg = content.packages[0]?.name || 'Signature Bridal';
  const activePkg =
    content.packages.find((p) => p.id === selectedPkgId) || content.packages[0];
  const activePkgIndex = Math.max(
    0,
    content.packages.findIndex((p) => p.id === activePkg?.id)
  );
  const artistProfile = {
    ...DEFAULT_ARTIST_PROFILE,
    ...(content.artistProfile || {}),
  };

  const [formData, setFormData] = useState({
    clientName: '',
    phone: '',
    eventDate: '2027-01-16',
    eventTime: '06:00',
    service: defaultPkg,
    location: '',
    lookNotes: '',
  });

  const filteredLooks =
    activeCategory === 'Semua'
      ? content.portfolio
      : content.portfolio.filter((item) => item.category === activeCategory);

  const openBookingWithPackage = (pkgName: string) => {
    setFormData((prev) => ({ ...prev, service: pkgName }));
    setBookingSubmitted(false);
    setBookingModalOpen(true);
  };

  const getStudioWhatsAppUrl = () => {
    const rawPhone = (content.footerPhone || '').replace(/\D/g, '');
    if (!rawPhone) return '';
    const waNumber = rawPhone.startsWith('0') ? `62${rawPhone.slice(1)}` : rawPhone;
    const pkg =
      content.packages.find((p) => p.name === formData.service) || content.packages[0];
    const serviceLabel = `${pkg?.name || formData.service}${
      pkg?.price ? ` (${formatIDR(pkg.price)})` : ''
    }`;
    const message = t.bookingWaMessage({
      brandName: content.brandName,
      clientName: formData.clientName,
      phone: formData.phone,
      serviceLabel,
      eventDate: formData.eventDate,
      eventTime: formData.eventTime,
      location: formData.location || content.footerAddress,
      lookNotes: formData.lookNotes,
    });
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
  };

  const selectedBookingPkg =
    content.packages.find((p) => p.name === formData.service) || content.packages[0];
  const selectedPkgDuration = parsePackageDurationMins(
    selectedBookingPkg?.duration,
    formData.service
  );
  const slotConflict = findSlotConflict(
    formData.eventDate,
    formData.eventTime,
    selectedPkgDuration,
    bookedSlots
  );
  const sameDayBookedSlots = getBookedSlotsForDate(formData.eventDate, bookedSlots);

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (slotConflict) {
      return;
    }
    const waUrl = getStudioWhatsAppUrl();
    if (waUrl) {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }
    setBookingSubmitted(true);
  };

  const artistCredentials = Array.isArray(artistProfile.credentials)
    ? artistProfile.credentials.filter(Boolean)
    : [];

  const artistCertificates = Array.isArray(artistProfile.certificates)
    ? artistProfile.certificates.filter((c) => c && (c.title || c.image))
    : [];

  const artistInitials = (artistProfile.name || content.brandName || 'BA')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="public-site">
      {/* Navigation */}
      <header className="site-nav">
        <div className="container site-nav-inner">
          <a href="#top" className="brand-mark">
            <span className="brand-name">{content.brandName}</span>
            <span className="brand-sub">{content.brandSub}</span>
          </a>

          <div className="site-nav-right">
            <nav className="nav-links" aria-label={t.navAriaLabel}>
              <a href="#portofolio">{t.navPortfolio}</a>
              <a href="#filosofi">{t.navProKit}</a>
              <a href="#layanan">{t.navServices}</a>
              <a href="#testimoni">{t.navReviews}</a>
              <a href="#profile">{t.navProfile}</a>
            </nav>

            {(musicConfig.enabled || i18nConfig.showSwitcher !== false) && (
              <div className="nav-utility-controls">
                {musicConfig.enabled && (
                  <button
                    type="button"
                    className={`sound-toggle-btn ${
                      audioState === 'playing' ? 'is-playing' : ''
                    }`}
                    onClick={() => void ambientAudio.toggle()}
                    aria-label={
                      audioState === 'playing' ? t.soundOnAria : t.soundOffAria
                    }
                    title={audioState === 'playing' ? t.soundOnAria : t.soundOffAria}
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

                {i18nConfig.showSwitcher !== false && (
                  <div className="lang-switch" role="group" aria-label={t.langSwitchAria}>
                    <button
                      type="button"
                      className={`lang-switch-btn ${lang === 'id' ? 'is-active' : ''}`}
                      aria-pressed={lang === 'id'}
                      onClick={() => handleSelectLang('id')}
                    >
                      ID
                    </button>
                    <button
                      type="button"
                      className={`lang-switch-btn ${lang === 'en' ? 'is-active' : ''}`}
                      aria-pressed={lang === 'en'}
                      onClick={() => handleSelectLang('en')}
                    >
                      EN
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="hero">
        <img
          src={content.heroImage}
          alt={`Bridal makeup editorial ${content.brandName}`}
          className="hero-bg"
        />
        <div className="hero-overlay" />
        <div className="container">
          <div className="hero-content">
            <span className="eyebrow">{loc(content.heroEyebrow, 'heroEyebrow')}</span>
            <h1 className="hero-title">
              {loc(content.heroTitleStart, 'heroTitleStart')}
              <em>{loc(content.heroTitleAccent, 'heroTitleAccent')}</em>
              {loc(content.heroTitleEnd, 'heroTitleEnd')}
            </h1>
            <p className="hero-desc">{loc(content.heroDesc, 'heroDesc')}</p>
            <div className="hero-cta-row">
              <button
                type="button"
                id="btn-hero-book"
                className="btn-primary"
                onClick={() => openBookingWithPackage(defaultPkg)}
              >
                {t.heroCta}
                <ArrowRight size={15} />
              </button>
            </div>

            <div className="hero-meta">
              <div>
                <div className="hero-meta-value">{loc(content.heroStat1Value)}</div>
                <div className="hero-meta-label">{loc(content.heroStat1Label)}</div>
              </div>
              <div>
                <div className="hero-meta-value">{loc(content.heroStat2Value)}</div>
                <div className="hero-meta-label">{loc(content.heroStat2Label)}</div>
              </div>
              <div>
                <div className="hero-meta-value">{loc(content.heroStat3Value)}</div>
                <div className="hero-meta-label">{loc(content.heroStat3Label)}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1. Portfolio */}
      <section id="portofolio" className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">{t.portfolioEyebrow}</span>
              <h2 className="section-title">{t.portfolioTitle}</h2>
            </div>
            <div className="portfolio-filters">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`filter-btn ${activeCategory === cat ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat === 'Semua' ? t.categoryAll : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="portfolio-grid">
            {filteredLooks.map((look) => (
              <article key={look.id} className="look-card">
                <div className="look-image-wrap">
                  <img src={look.image} alt={look.title} />
                </div>
                <div className="look-body">
                  <div className="look-cat">{look.category}</div>
                  <h3 className="look-title">{look.title}</h3>
                  <p className="look-note">{loc(look.note)}</p>
                  <p
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--text-muted)',
                      marginTop: 10,
                      borderTop: '1px solid var(--border-subtle)',
                      paddingTop: 10,
                    }}
                  >
                    {look.productsUsed}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Pro Kit & Philosophy */}
      <section id="filosofi" className="section section-cream">
        <div className="container split-grid">
          <div className="split-image-wrap">
            <img
              src={content.kitImage}
              alt={`Luxury makeup pro-kit ${content.brandName}`}
            />
          </div>
          <div>
            <span className="eyebrow">{loc(content.kitEyebrow, 'kitEyebrow')}</span>
            <h2 className="section-title" style={{ marginBottom: 18 }}>
              {loc(content.kitTitle, 'kitTitle')}
            </h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
              {loc(content.kitDesc1, 'kitDesc1')}
            </p>
            <p style={{ color: 'var(--text-secondary)' }}>
              {loc(content.kitDesc2, 'kitDesc2')}
            </p>
            <div className="brand-pills">
              {content.kitBrands.map((brand) => (
                <span key={brand} className="brand-pill">
                  {brand}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Services & Packages */}
      <section id="layanan" className="section atelier-pkg-section">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">{t.servicesEyebrow}</span>
              <h2 className="section-title">{t.servicesTitle}</h2>
            </div>
            <p className="section-subtitle">{t.servicesSubtitle}</p>
          </div>

          {activePkg && (
            <div className="atelier-pkg-shell">
              {/* Left Service Index (Desktop) / Horizontal Pill Switcher (Mobile) */}
              <div
                className="atelier-pkg-index"
                role="tablist"
                aria-label={t.servicesListAria}
              >
                {content.packages.map((pkg, idx) => {
                  const num = String(idx + 1).padStart(2, '0');
                  const isActive = pkg.id === activePkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`atelier-pkg-tab ${isActive ? 'is-active' : ''}`}
                      onClick={() => setSelectedPkgId(pkg.id)}
                    >
                      <div className="atelier-pkg-tab-left">
                        <span className="atelier-pkg-tab-num">{num}</span>
                        <div className="atelier-pkg-tab-text">
                          <div className="atelier-pkg-tab-name">{pkg.name}</div>
                          <div className="atelier-pkg-tab-sub">
                            <span className="atelier-pkg-tab-sub-price">
                              {formatIDR(pkg.price)}
                            </span>
                            {pkg.duration && (
                              <span className="atelier-pkg-tab-sub-desk">
                                {loc(pkg.duration)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="atelier-pkg-tab-right">
                        <span className="atelier-pkg-tab-price">
                          {formatIDR(pkg.price)}
                        </span>
                        <span className="atelier-pkg-tab-arrow" aria-hidden="true">
                          <ArrowRight size={13} />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Floating Architectural Detail Stage */}
              <article
                key={activePkg.id}
                className="atelier-pkg-stage"
                role="tabpanel"
              >
                {Boolean(activePkg.sampleImage && activePkg.sampleImage.trim()) && (
                  <div className="atelier-pkg-media">
                    <img
                      src={activePkg.sampleImage}
                      alt={activePkg.name}
                      loading="lazy"
                    />
                  </div>
                )}

                <div className="atelier-pkg-stage-body">
                  <div className="atelier-pkg-pills">
                    <span className="atelier-pill">
                      {t.packageBadgePrefix} {String(activePkgIndex + 1).padStart(2, '0')}
                    </span>
                    {activePkg.duration && (
                      <span className="atelier-pill is-outline">
                        {loc(activePkg.duration)}
                      </span>
                    )}
                  </div>

                  <div className="atelier-pkg-stage-head">
                    <h3 className="atelier-pkg-stage-title">{activePkg.name}</h3>
                    <div className="atelier-pkg-stage-price-wrap">
                      <span className="atelier-pkg-stage-price-label">
                        {t.investmentLabel}
                      </span>
                      <div className="atelier-pkg-stage-price">
                        {formatIDR(activePkg.price)}
                      </div>
                    </div>
                  </div>

                  <div className="atelier-pkg-inc-label">{t.inclusionsLabel}</div>

                  <ul className="atelier-pkg-features">
                    {activePkg.features.filter(Boolean).map((feat, fIdx) => (
                      <li key={feat}>
                        <span className="atelier-pkg-feat-idx">
                          {String(fIdx + 1).padStart(2, '0')}
                        </span>
                        <span>{loc(feat)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="atelier-pkg-stage-bar">
                  <p className="atelier-pkg-note">{t.packageFooterNote}</p>
                  <button
                    type="button"
                    className="atelier-pkg-cta"
                    onClick={() => openBookingWithPackage(activePkg.name)}
                  >
                    <span>{t.bookPackageCta}</span>
                    <span className="atelier-pkg-cta-circle" aria-hidden="true">
                      <ArrowRight size={14} />
                    </span>
                  </button>
                </div>
              </article>
            </div>
          )}
        </div>
      </section>

      {/* 4. Testimonials */}
      <section id="testimoni" className="section section-cream">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">{t.testimonialsEyebrow}</span>
              <h2 className="section-title">{t.testimonialsTitle}</h2>
            </div>
          </div>

          <div className="testimonial-grid">
            {content.testimonials.map((item) => {
              const initials = (item.author || 'K')
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('');
              return (
                <article key={item.id} className="testimonial-card">
                  <p className="testimonial-quote">“{loc(item.quote)}”</p>
                  <div className="testimonial-person">
                    {item.avatar ? (
                      <img
                        src={item.avatar}
                        alt={item.author}
                        className="testimonial-avatar"
                        loading="lazy"
                      />
                    ) : (
                      <span className="testimonial-avatar-fallback" aria-hidden="true">
                        {initials || 'K'}
                      </span>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className="testimonial-author">{item.author}</div>
                      <div className="testimonial-event">{item.event}</div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Unified Modern Editorial Profile, Certificates & Contact */}
      <footer id="profile" className="site-footer profile-footer">
        <div className="container">
          <div className="section-header profile-section-header">
            <div>
              <span className="eyebrow is-inverse">{t.profileSectionEyebrow}</span>
              <h2 className="section-title is-inverse">{t.profileTitle}</h2>
            </div>
            <div className="profile-footer-tagline">{content.brandSub}</div>
          </div>

          <div className="profile-showcase">
            {/* Left: Editorial Artist Identity Card + Compact Certificate Showcase */}
            <div className="profile-identity-card">
              <div className="profile-identity-head">
                {artistProfile.image && artistProfile.image.trim() ? (
                  <div className="profile-portrait-frame">
                    <img
                      src={artistProfile.image}
                      alt={artistProfile.name}
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <div className="profile-monogram-seal" aria-hidden="true">
                    {artistInitials || 'BA'}
                  </div>
                )}

                <div style={{ minWidth: 0 }}>
                  <div className="profile-verified-pill">
                    <Award size={12} />
                    <span>{t.profileVerifiedBadge}</span>
                  </div>
                  <h3 className="footer-profile-name">{artistProfile.name}</h3>
                  {artistProfile.role && (
                    <div className="footer-profile-role">
                      {loc(artistProfile.role, 'artistRole')}
                    </div>
                  )}
                </div>
              </div>

              {(artistProfile.bio1 || artistProfile.bio2) && (
                <>
                  <div className="profile-identity-divider" />
                  <div>
                    {artistProfile.bio1 && (
                      <p className="footer-profile-bio">
                        {loc(artistProfile.bio1, 'artistBio1')}
                      </p>
                    )}
                    {artistProfile.bio2 && (
                      <p className="footer-profile-bio">
                        {loc(artistProfile.bio2, 'artistBio2')}
                      </p>
                    )}
                  </div>
                </>
              )}

              {artistCredentials.length > 0 && (
                <div
                  className="footer-profile-creds"
                  aria-label={t.credentialsLabel}
                >
                  {artistCredentials.map((cred) => (
                    <span key={cred} className="footer-profile-cred">
                      <Check size={11} />
                      <span>{cred}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Compact Certificates Area */}
              <div className="profile-cert-area">
                <div className="profile-cert-heading">
                  <Award size={13} />
                  <span>{t.certificatesHeading}</span>
                </div>

                {artistCertificates.length > 0 ? (
                  <div className="profile-cert-grid">
                    {artistCertificates.map((cert) => (
                      <button
                        key={cert.id}
                        type="button"
                        className="profile-cert-card"
                        onClick={() => setPreviewCert(cert)}
                        title={t.certificatePreviewLabel}
                      >
                        <div className="profile-cert-thumb">
                          {cert.image ? (
                            <img
                              src={cert.image}
                              alt={cert.title || t.certificatesHeading}
                              loading="lazy"
                            />
                          ) : (
                            <Award size={20} />
                          )}
                        </div>
                        <div className="profile-cert-title">
                          {cert.title || t.certificatesEmptyTitle}
                        </div>
                        {cert.issuer && (
                          <div className="profile-cert-issuer">{cert.issuer}</div>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="profile-cert-placeholder">
                    <span className="profile-cert-placeholder-icon" aria-hidden="true">
                      <Award size={17} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div className="profile-cert-placeholder-title">
                        {t.certificatesEmptyTitle}
                      </div>
                      <div className="profile-cert-placeholder-sub">
                        {t.certificatesEmptySub}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Studio Statement & Full-Width Interactive Contact Tiles */}
            <div className="profile-connect-col">
              <div className="profile-studio-intro">
                <div className="profile-studio-brand">{content.brandName}</div>
                <p className="profile-studio-desc">
                  {loc(content.footerDesc, 'footerDesc')}
                </p>
              </div>

              <div className="profile-contact-tiles">
                {content.footerAddress && (
                  <a
                    href={
                      /^https?:\/\//i.test(content.footerAddress.trim())
                        ? content.footerAddress.trim()
                        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            content.footerAddress.trim()
                          )}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="profile-contact-tile"
                    title={t.mapTooltip}
                  >
                    <div className="profile-tile-left">
                      <span className="profile-tile-icon" aria-hidden="true">
                        <MapPin size={15} />
                      </span>
                      <div className="profile-tile-copy">
                        <div className="profile-tile-label">{t.tileLocationLabel}</div>
                        <div className="profile-tile-value">{content.footerAddress}</div>
                      </div>
                    </div>
                    <ArrowUpRight size={15} className="profile-tile-arrow" />
                  </a>
                )}

                {content.footerHours && (
                  <button
                    type="button"
                    className="profile-contact-tile"
                    onClick={() => openBookingWithPackage(defaultPkg)}
                    title={t.hoursTooltip}
                  >
                    <div className="profile-tile-left">
                      <span className="profile-tile-icon" aria-hidden="true">
                        <Calendar size={15} />
                      </span>
                      <div className="profile-tile-copy">
                        <div className="profile-tile-label">{t.tileHoursLabel}</div>
                        <div className="profile-tile-value">{content.footerHours}</div>
                      </div>
                    </div>
                    <ArrowUpRight size={15} className="profile-tile-arrow" />
                  </button>
                )}

                {content.footerPhone && (
                  <a
                    href={(() => {
                      const raw = content.footerPhone.replace(/\D/g, '');
                      const waNum = raw.startsWith('0') ? `62${raw.slice(1)}` : raw;
                      const greeting = t.waGreeting(content.brandName);
                      return `https://wa.me/${waNum}?text=${encodeURIComponent(greeting)}`;
                    })()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="profile-contact-tile"
                    title={t.waTooltip}
                  >
                    <div className="profile-tile-left">
                      <span className="profile-tile-icon" aria-hidden="true">
                        <Phone size={15} />
                      </span>
                      <div className="profile-tile-copy">
                        <div className="profile-tile-label">{t.tileWaLabel}</div>
                        <div className="profile-tile-value is-singleline">
                          {content.footerPhone}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight size={15} className="profile-tile-arrow" />
                  </a>
                )}

                {content.footerInstagram && (
                  <a
                    href={
                      /^https?:\/\//i.test(content.footerInstagram.trim())
                        ? content.footerInstagram.trim()
                        : `https://www.instagram.com/${content.footerInstagram
                            .trim()
                            .replace(/^@+/, '')}/`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="profile-contact-tile"
                    title={t.igTooltip}
                  >
                    <div className="profile-tile-left">
                      <span className="profile-tile-icon" aria-hidden="true">
                        <Camera size={15} />
                      </span>
                      <div className="profile-tile-copy">
                        <div className="profile-tile-label">{t.tileIgLabel}</div>
                        <div className="profile-tile-value is-singleline">
                          {content.footerInstagram}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight size={15} className="profile-tile-arrow" />
                  </a>
                )}

                {content.footerThreads && (
                  <a
                    href={
                      /^https?:\/\//i.test(content.footerThreads.trim())
                        ? content.footerThreads.trim()
                        : `https://www.threads.net/@${content.footerThreads
                            .trim()
                            .replace(/^@+/, '')}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="profile-contact-tile"
                    title={lang === 'en' ? 'Open Threads profile' : 'Buka akun Threads'}
                  >
                    <div className="profile-tile-left">
                      <span
                        className="profile-tile-icon"
                        aria-hidden="true"
                        style={{ fontWeight: 700, fontSize: '0.88rem' }}
                      >
                        @
                      </span>
                      <div className="profile-tile-copy">
                        <div className="profile-tile-label">Threads</div>
                        <div className="profile-tile-value is-singleline">
                          {content.footerThreads}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight size={15} className="profile-tile-arrow" />
                  </a>
                )}

                {content.footerEmail && (
                  <a
                    href={`mailto:${content.footerEmail.trim()}`}
                    className="profile-contact-tile"
                    title={t.emailTooltip}
                  >
                    <div className="profile-tile-left">
                      <span className="profile-tile-icon" aria-hidden="true">
                        <Mail size={15} />
                      </span>
                      <div className="profile-tile-copy">
                        <div className="profile-tile-label">{t.tileEmailLabel}</div>
                        <div className="profile-tile-value is-singleline">
                          {content.footerEmail}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight size={15} className="profile-tile-arrow" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <span>{loc(content.footerCopyright)}</span>
            <button
              type="button"
              id="btn-switch-admin"
              className="footer-admin-pill"
              onClick={onOpenAdmin}
            >
              <LayoutDashboard size={13} />
              <span>Studio Admin →</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Certificate Preview Lightbox */}
      {previewCert && (
        <div className="modal-backdrop" onClick={() => setPreviewCert(null)}>
          <div
            className="modal-card cert-lightbox-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 className="modal-title" style={{ fontSize: '1.35rem' }}>
                  {previewCert.title || t.certificatesHeading}
                </h3>
                {previewCert.issuer && (
                  <div
                    style={{
                      fontSize: '0.76rem',
                      color: 'var(--text-muted)',
                      marginTop: 2,
                    }}
                  >
                    {previewCert.issuer}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewCert(null)}
                aria-label={t.modalCloseAria}
              >
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              {previewCert.image ? (
                <img
                  src={previewCert.image}
                  alt={previewCert.title || t.certificatesHeading}
                  className="cert-lightbox-image"
                />
              ) : (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '32px 16px',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Award size={32} style={{ marginBottom: 10 }} />
                  <div>{previewCert.title || t.certificatesEmptyTitle}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      {bookingModalOpen && (
        <div className="modal-backdrop" onClick={() => setBookingModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{t.modalTitle}</h3>
              <button
                type="button"
                onClick={() => setBookingModalOpen(false)}
                aria-label={t.modalCloseAria}
              >
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              {bookingSubmitted ? (
                <div style={{ textAlign: 'center', padding: '18px 8px' }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: '50%',
                      background: 'var(--status-ok-bg)',
                      color: 'var(--status-ok)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 16,
                    }}
                  >
                    <Check size={24} />
                  </div>
                  <h4 style={{ fontSize: '1.6rem', marginBottom: 8 }}>
                    {t.modalSuccessTitle}
                  </h4>
                  <p
                    style={{
                      fontSize: '0.9rem',
                      color: 'var(--text-secondary)',
                      marginBottom: 22,
                    }}
                  >
                    {t.modalSuccessPrefix}
                    <strong>{formData.clientName}</strong>
                    {t.modalSuccessSuffix}
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      gap: 10,
                      justifyContent: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => setBookingModalOpen(false)}
                    >
                      {t.modalCloseBtn}
                    </button>
                    {getStudioWhatsAppUrl() && (
                      <a
                        href={getStudioWhatsAppUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary btn-sm"
                      >
                        {t.modalSendWaBtn}
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitBooking}>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">{t.fieldFullName}</label>
                      <input
                        className="form-input"
                        required
                        placeholder={t.fieldFullNamePlaceholder}
                        value={formData.clientName}
                        onChange={(e) =>
                          setFormData({ ...formData, clientName: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">{t.fieldWhatsapp}</label>
                      <input
                        className="form-input"
                        required
                        placeholder="0812-xxxx-xxxx"
                        value={formData.phone}
                        onChange={(e) =>
                          setFormData({ ...formData, phone: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t.fieldPackage}</label>
                    <select
                      className="form-select"
                      value={formData.service}
                      onChange={(e) =>
                        setFormData({ ...formData, service: e.target.value })
                      }
                    >
                      {content.packages.map((pkg) => (
                        <option key={pkg.id} value={pkg.name}>
                          {pkg.name} — {formatIDR(pkg.price)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">{t.fieldEventDate}</label>
                      <input
                        type="date"
                        className="form-input"
                        required
                        value={formData.eventDate}
                        onChange={(e) =>
                          setFormData({ ...formData, eventDate: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">{t.fieldStartTime}</label>
                      <input
                        type="time"
                        className="form-input"
                        required
                        value={formData.eventTime}
                        onChange={(e) =>
                          setFormData({ ...formData, eventTime: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  {slotConflict ? (
                    <div
                      role="alert"
                      style={{
                        background: '#faf2f2',
                        border: '1px solid #e0b8b8',
                        color: '#8c2f2f',
                        borderRadius: 'var(--radius-sm)',
                        padding: '12px 14px',
                        marginBottom: 16,
                        fontSize: '0.82rem',
                        lineHeight: 1.55,
                      }}
                    >
                      <strong style={{ display: 'block', marginBottom: 4 }}>
                        {lang === 'en'
                          ? 'Schedule Conflict — Slot Unavailable'
                          : 'Jadwal Bentrok — Slot Tidak Tersedia'}
                      </strong>
                      {lang === 'en' ? (
                        <>
                          Sorry, the selected schedule on{' '}
                          <strong>{formData.eventDate}</strong> at{' '}
                          <strong>{formData.eventTime} WIB</strong> is already booked
                          (overlaps with <strong>{formatSlotRange(slotConflict)}</strong>).
                          Please choose another date or start time.
                        </>
                      ) : (
                        <>
                          Mohon maaf, jadwal pada tanggal{' '}
                          <strong>{formData.eventDate}</strong> pukul{' '}
                          <strong>{formData.eventTime} WIB</strong> sudah terisi atau
                          bentrok dengan sesi lain (
                          <strong>{formatSlotRange(slotConflict)}</strong>). Silakan
                          pilih tanggal atau jam mulai lain yang masih tersedia.
                        </>
                      )}
                    </div>
                  ) : sameDayBookedSlots.length > 0 ? (
                    <div
                      style={{
                        background: '#f5f5f5',
                        border: '1px solid #dcdcdc',
                        color: '#333333',
                        borderRadius: 'var(--radius-sm)',
                        padding: '10px 13px',
                        marginBottom: 16,
                        fontSize: '0.77rem',
                        lineHeight: 1.5,
                      }}
                    >
                      <strong style={{ display: 'block', marginBottom: 2 }}>
                        {lang === 'en'
                          ? 'Booked slots on this date:'
                          : 'Jadwal sudah terisi di tanggal ini:'}
                      </strong>
                      <span>
                        {sameDayBookedSlots.map((s) => formatSlotRange(s)).join(' · ')}
                      </span>
                      <div style={{ color: '#2f6b47', fontWeight: 600, marginTop: 3 }}>
                        {lang === 'en'
                          ? `✓ Your selected time (${formData.eventTime} WIB) is available.`
                          : `✓ Jam yang Anda pilih (${formData.eventTime} WIB) masih tersedia.`}
                      </div>
                    </div>
                  ) : null}

                  <div className="form-group">
                    <label className="form-label">{t.fieldLocation}</label>
                    <input
                      className="form-input"
                      placeholder={t.fieldLocationPlaceholder}
                      value={formData.location}
                      onChange={(e) =>
                        setFormData({ ...formData, location: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t.fieldNotes}</label>
                    <textarea
                      className="form-textarea"
                      rows={3}
                      placeholder={t.fieldNotesPlaceholder}
                      value={formData.lookNotes}
                      onChange={(e) =>
                        setFormData({ ...formData, lookNotes: e.target.value })
                      }
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={Boolean(slotConflict)}
                    style={{
                      width: '100%',
                      opacity: slotConflict ? 0.45 : 1,
                      cursor: slotConflict ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {slotConflict
                      ? lang === 'en'
                        ? 'Slot Unavailable — Pick Another Time'
                        : 'Jadwal Bentrok — Pilih Waktu Lain'
                      : t.modalSubmitBtn}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      <AiAssistantWidget
        mode="public"
        lang={lang}
        brandName={content.brandName}
        phone={content.footerPhone}
        instagram={content.footerInstagram}
        address={content.footerAddress}
        hours={content.footerHours}
        packages={content.packages}
      />
    </div>
  );
};
