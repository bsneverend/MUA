import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Calendar,
  MapPin,
  Camera,
  Mail,
  Phone,
  X,
  LayoutDashboard,
} from 'lucide-react';
import {
  formatIDR,
  type SiteContent,
} from '../data/studioData';

interface PublicWebsiteProps {
  content: SiteContent;
  onOpenAdmin: () => void;
}

const CATEGORIES = ['Semua', 'Bridal', 'Editorial', 'Graduation', 'Evening'] as const;

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  content,
  onOpenAdmin,
}) => {
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>('Semua');
  const [selectedPkgId, setSelectedPkgId] = useState<string>(
    () => content.packages.find((p) => p.featured)?.id || content.packages[0]?.id || ''
  );
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingSubmitted, setBookingSubmitted] = useState(false);

  const defaultPkg = content.packages[0]?.name || 'Signature Bridal';
  const activePkg =
    content.packages.find((p) => p.id === selectedPkgId) || content.packages[0];
  const activePkgIndex = Math.max(
    0,
    content.packages.findIndex((p) => p.id === activePkg?.id)
  );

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
    const message = [
      `Halo ${content.brandName}, saya ingin reservasi jadwal makeup:`,
      ``,
      `Nama: ${formData.clientName}`,
      `No. WhatsApp: ${formData.phone}`,
      `Paket: ${pkg?.name || formData.service}${pkg?.price ? ` (${formatIDR(pkg.price)})` : ''}`,
      `Tanggal Acara: ${formData.eventDate}`,
      `Jam Mulai: ${formData.eventTime} WIB`,
      `Lokasi / Venue: ${formData.location || content.footerAddress}`,
      `Catatan Look: ${formData.lookNotes || '-'}`,
    ].join('\n');
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const waUrl = getStudioWhatsAppUrl();
    if (waUrl) {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }
    setBookingSubmitted(true);
  };

  return (
    <div className="public-site">
      {/* Navigation */}
      <header className="site-nav">
        <div className="container site-nav-inner">
          <a href="#top" className="brand-mark">
            <span className="brand-name">{content.brandName}</span>
            <span className="brand-sub">{content.brandSub}</span>
          </a>

          <nav className="nav-links" aria-label="Navigasi utama">
            <a href="#portofolio">Portofolio</a>
            <a href="#filosofi">Pro Kit</a>
            <a href="#layanan">Layanan</a>
            <a href="#testimoni">Testimoni</a>
            <a href="#lokasi">Lokasi</a>
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              id="btn-switch-admin"
              className="btn-outline btn-sm"
              onClick={onOpenAdmin}
            >
              <LayoutDashboard size={14} />
              Studio Admin
            </button>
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
            <span className="eyebrow">{content.heroEyebrow}</span>
            <h1 className="hero-title">
              {content.heroTitleStart}
              <em>{content.heroTitleAccent}</em>
              {content.heroTitleEnd}
            </h1>
            <p className="hero-desc">{content.heroDesc}</p>
            <div className="hero-cta-row">
              <button
                type="button"
                id="btn-hero-book"
                className="btn-primary"
                onClick={() => openBookingWithPackage(defaultPkg)}
              >
                Cek Jadwal & Reservasi
                <ArrowRight size={15} />
              </button>
              <a href="#portofolio" className="btn-outline">
                Lihat Portofolio
              </a>
            </div>

            <div className="hero-meta">
              <div>
                <div className="hero-meta-value">{content.heroStat1Value}</div>
                <div className="hero-meta-label">{content.heroStat1Label}</div>
              </div>
              <div>
                <div className="hero-meta-value">{content.heroStat2Value}</div>
                <div className="hero-meta-label">{content.heroStat2Label}</div>
              </div>
              <div>
                <div className="hero-meta-value">{content.heroStat3Value}</div>
                <div className="hero-meta-label">{content.heroStat3Label}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Philosophy & Kit */}
      <section id="filosofi" className="section section-cream">
        <div className="container split-grid">
          <div className="split-image-wrap">
            <img
              src={content.kitImage}
              alt={`Kurasi peralatan dan produk makeup luxury ${content.brandName}`}
            />
          </div>
          <div>
            <span className="eyebrow">{content.kitEyebrow}</span>
            <h2 className="section-title" style={{ marginBottom: 18 }}>
              {content.kitTitle}
            </h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
              {content.kitDesc1}
            </p>
            <p style={{ color: 'var(--text-secondary)' }}>{content.kitDesc2}</p>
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

      {/* Portfolio */}
      <section id="portofolio" className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">The Lookbook</span>
              <h2 className="section-title">Portofolio Pilihan</h2>
            </div>
            <div className="portfolio-filters">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`filter-btn ${activeCategory === cat ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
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
                  <p className="look-note">{look.note}</p>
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

      {/* Packages */}
      <section id="layanan" className="section atelier-pkg-section">
        <div className="container">
          <div className="atelier-pkg-header">
            <div>
              <span className="atelier-pkg-eyebrow">
                <span className="atelier-pkg-dot" />
                Services &amp; Rate Card
              </span>
              <h2 className="section-title">Layanan &amp; Paket</h2>
            </div>
            <p className="section-subtitle">
              Pilih paket untuk melihat rincian layanan. Setiap sesi dapat disesuaikan
              dengan lokasi home service dan pendamping keluarga.
            </p>
          </div>

          {activePkg && (
            <div className="atelier-pkg-shell">
              {/* Left Service Index (Desktop) / Horizontal Pill Switcher (Mobile) */}
              <div
                className="atelier-pkg-index"
                role="tablist"
                aria-label="Daftar Paket Layanan"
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
                            <span className="atelier-pkg-tab-sub-price">{formatIDR(pkg.price)}</span>
                            <span className="atelier-pkg-tab-sub-price">·</span>
                            <span>{pkg.tag}</span>
                            {pkg.duration && (
                              <>
                                <span className="atelier-pkg-tab-sub-desk">·</span>
                                <span className="atelier-pkg-tab-sub-desk">{pkg.duration}</span>
                              </>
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
                    {activePkg.featured && (
                      <span className="atelier-pkg-media-badge">
                        Signature Selection
                      </span>
                    )}
                  </div>
                )}

                <div className="atelier-pkg-stage-body">
                  <div className="atelier-pkg-pills">
                    <span className="atelier-pill">
                      {String(activePkgIndex + 1).padStart(2, '0')} · {activePkg.tag}
                    </span>
                    {activePkg.featured && (
                      <span className="atelier-pill is-dark">Signature</span>
                    )}
                    {activePkg.duration && (
                      <span className="atelier-pill is-outline">
                        {activePkg.duration}
                      </span>
                    )}
                  </div>

                  <div className="atelier-pkg-stage-head">
                    <h3 className="atelier-pkg-stage-title">{activePkg.name}</h3>
                    <div className="atelier-pkg-stage-price-wrap">
                      <span className="atelier-pkg-stage-price-label">Investasi</span>
                      <div className="atelier-pkg-stage-price">
                        {formatIDR(activePkg.price)}
                      </div>
                    </div>
                  </div>

                  <div className="atelier-pkg-inc-label">
                    Yang Termasuk Dalam Paket
                  </div>

                  <ul className="atelier-pkg-features">
                    {activePkg.features.filter(Boolean).map((feat, fIdx) => (
                      <li key={feat}>
                        <span className="atelier-pkg-feat-idx">
                          {String(fIdx + 1).padStart(2, '0')}
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="atelier-pkg-stage-bar">
                  <p className="atelier-pkg-note">
                    DP 50% untuk mengunci slot jadwal · Tersedia layanan home service &amp; tambahan makeup keluarga.
                  </p>
                  <button
                    type="button"
                    className="atelier-pkg-cta"
                    onClick={() => openBookingWithPackage(activePkg.name)}
                  >
                    <span>Reservasi Paket Ini</span>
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

      {/* Testimonials */}
      <section id="testimoni" className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">Kata Mereka</span>
              <h2 className="section-title">Kepercayaan Klien Kami</h2>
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
                  <p className="testimonial-quote">“{item.quote}”</p>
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

      {/* Studio Location & Interactive Google Maps */}
      {(() => {
        const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
        const rawAddress = (content.footerAddress || '').trim();
        const isDirectUrl = /^https?:\/\//i.test(rawAddress);
        const mapsHref = rawAddress
          ? isDirectUrl
            ? rawAddress
            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawAddress)}`
          : '';
        const embedQuery = isDirectUrl ? content.brandName : rawAddress;
        const embedParams =
          mapsApiKey && embedQuery
            ? new URLSearchParams({
                key: mapsApiKey,
                q: embedQuery,
                zoom: '16',
                language: 'id',
                region: 'ID',
                solution_id: 'gmp_git_agentskills_v1',
              })
            : null;
        const embedSrc = embedParams
          ? `https://www.google.com/maps/embed/v1/place?${embedParams.toString()}`
          : '';
        const studioWaHref = (() => {
          const raw = (content.footerPhone || '').replace(/\D/g, '');
          if (!raw) return '';
          const waNum = raw.startsWith('0') ? `62${raw.slice(1)}` : raw;
          const greeting = `Halo ${content.brandName}, saya ingin bertanya mengenai lokasi studio & jadwal makeup.`;
          return `https://wa.me/${waNum}?text=${encodeURIComponent(greeting)}`;
        })();

        return (
          <section id="lokasi" className="section studio-map-section">
            <div className="container">
              <div className="studio-map-shell">
                <div className="studio-map-info">
                  <span className="atelier-pkg-eyebrow">
                    <span className="atelier-pkg-dot" />
                    Lokasi Studio
                  </span>
                  <h2 className="section-title" style={{ marginBottom: 14 }}>
                    Kunjungi Studio Kami
                  </h2>
                  <p className="studio-map-address">
                    <MapPin size={16} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{rawAddress || 'Alamat studio belum diatur.'}</span>
                  </p>
                  {content.footerHours && (
                    <p className="studio-map-hours">
                      <Calendar size={15} style={{ flexShrink: 0, marginTop: 3 }} />
                      <span>{content.footerHours}</span>
                    </p>
                  )}

                  <div className="studio-map-actions">
                    {mapsHref && (
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="atelier-pkg-cta"
                        style={{ textDecoration: 'none' }}
                      >
                        <span>Buka Google Maps</span>
                        <span className="atelier-pkg-cta-circle" aria-hidden="true">
                          <ArrowUpRight size={14} />
                        </span>
                      </a>
                    )}
                    {studioWaHref && (
                      <a
                        href={studioWaHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="studio-map-wa-btn"
                      >
                        <Phone size={14} />
                        <span>Chat WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="studio-map-frame-wrap">
                  {embedSrc ? (
                    <iframe
                      title={`Peta Lokasi ${content.brandName}`}
                      src={embedSrc}
                      className="studio-map-iframe"
                      style={{ border: 0 }}
                      loading="lazy"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  ) : (
                    <div role="alert" className="studio-map-alert">
                      <strong>Tampilan Google Maps belum tersedia.</strong>
                      <span>
                        {!mapsApiKey
                          ? 'Konfigurasi VITE_GOOGLE_MAPS_API_KEY belum terpasang.'
                          : 'Alamat studio belum diisi di menu Profile / Edit.'}
                      </span>
                      {mapsHref && (
                        <a
                          href={mapsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-outline btn-sm"
                          style={{ marginTop: 8 }}
                        >
                          Buka di Google Maps <ArrowUpRight size={13} />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Footer */}
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="brand-name" style={{ color: '#f5f5f5', marginBottom: 8 }}>
                {content.brandName}
              </div>
              <p style={{ fontSize: '0.86rem', color: 'rgba(245,245,245,0.68)', maxWidth: 340 }}>
                {content.footerDesc}
              </p>
            </div>
            <div>
              <div
                style={{
                  fontSize: '0.72rem',
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: 'rgba(245, 245, 245, 0.5)',
                  marginBottom: 14,
                }}
              >
                Studio
              </div>
              {content.footerAddress && (
                <div>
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
                    className="footer-link"
                    title="Buka lokasi studio di Google Maps"
                  >
                    <MapPin size={15} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span className="footer-link-text">{content.footerAddress}</span>
                    <ArrowUpRight size={13} className="footer-link-arrow" />
                  </a>
                </div>
              )}
              {content.footerHours && (
                <div>
                  <button
                    type="button"
                    className="footer-link"
                    onClick={() => openBookingWithPackage(defaultPkg)}
                    title="Klik untuk reservasi jadwal"
                  >
                    <Calendar size={15} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span className="footer-link-text">{content.footerHours}</span>
                    <ArrowUpRight size={13} className="footer-link-arrow" />
                  </button>
                </div>
              )}
            </div>
            <div>
              <div
                style={{
                  fontSize: '0.72rem',
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: 'rgba(245, 245, 245, 0.5)',
                  marginBottom: 14,
                }}
              >
                Kontak
              </div>
              {content.footerPhone && (
                <div>
                  <a
                    href={(() => {
                      const raw = content.footerPhone.replace(/\D/g, '');
                      const waNum = raw.startsWith('0') ? `62${raw.slice(1)}` : raw;
                      const greeting = `Halo ${content.brandName}, saya ingin bertanya mengenai layanan & jadwal makeup.`;
                      return `https://wa.me/${waNum}?text=${encodeURIComponent(greeting)}`;
                    })()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-link"
                    title="Chat langsung via WhatsApp"
                  >
                    <Phone size={15} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span className="footer-link-text">{content.footerPhone}</span>
                    <ArrowUpRight size={13} className="footer-link-arrow" />
                  </a>
                </div>
              )}
              {content.footerInstagram && (
                <div>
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
                    className="footer-link"
                    title="Buka profil Instagram"
                  >
                    <Camera size={15} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span className="footer-link-text">{content.footerInstagram}</span>
                    <ArrowUpRight size={13} className="footer-link-arrow" />
                  </a>
                </div>
              )}
              {content.footerEmail && (
                <div>
                  <a
                    href={`mailto:${content.footerEmail.trim()}`}
                    className="footer-link"
                    title="Kirim email"
                  >
                    <Mail size={15} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span className="footer-link-text">{content.footerEmail}</span>
                    <ArrowUpRight size={13} className="footer-link-arrow" />
                  </a>
                </div>
              )}
            </div>
          </div>
          <div className="footer-bottom">
            <span>{content.footerCopyright}</span>
            <button
              type="button"
              style={{ color: '#e5e5e5', fontSize: '0.78rem' }}
              onClick={onOpenAdmin}
            >
              Masuk ke Dashboard Studio →
            </button>
          </div>
        </div>
      </footer>

      {/* Booking Modal */}
      {bookingModalOpen && (
        <div className="modal-backdrop" onClick={() => setBookingModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Reservasi Jadwal</h3>
              <button type="button" onClick={() => setBookingModalOpen(false)} aria-label="Tutup">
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
                    Permintaan Reservasi Siap Dikirim
                  </h4>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: 22 }}>
                    Terima kasih, <strong>{formData.clientName}</strong>. Silakan lanjutkan
                    konfirmasi jadwal dan ketersediaan slot melalui WhatsApp studio kami.
                  </p>
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => setBookingModalOpen(false)}
                    >
                      Tutup
                    </button>
                    {getStudioWhatsAppUrl() && (
                      <a
                        href={getStudioWhatsAppUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary btn-sm"
                      >
                        Kirim via WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitBooking}>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Nama Lengkap</label>
                      <input
                        className="form-input"
                        required
                        placeholder="mis. Amanda Wijaya"
                        value={formData.clientName}
                        onChange={(e) =>
                          setFormData({ ...formData, clientName: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">No. WhatsApp</label>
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
                    <label className="form-label">Pilih Paket Layanan</label>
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
                      <label className="form-label">Tanggal Acara</label>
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
                      <label className="form-label">Jam Mulai</label>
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

                  <div className="form-group">
                    <label className="form-label">Lokasi / Venue</label>
                    <input
                      className="form-input"
                      placeholder="Hotel / Rumah / Studio"
                      value={formData.location}
                      onChange={(e) =>
                        setFormData({ ...formData, location: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Catatan Makeup / Referensi Look</label>
                    <textarea
                      className="form-textarea"
                      rows={3}
                      placeholder="Warna busana, jenis kulit, atau referensi look yang diinginkan..."
                      value={formData.lookNotes}
                      onChange={(e) =>
                        setFormData({ ...formData, lookNotes: e.target.value })
                      }
                    />
                  </div>

                  <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                    Kirim Permintaan Reservasi
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
