import React, { useState } from 'react';
import {
  ArrowRight,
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
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingSubmitted, setBookingSubmitted] = useState(false);

  const defaultPkg = content.packages[0]?.name || 'Signature Bridal';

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
            <button
              type="button"
              id="btn-nav-reserve"
              className="btn-primary btn-sm"
              onClick={() => openBookingWithPackage(defaultPkg)}
            >
              Reservasi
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
      <section id="layanan" className="section section-cream">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">Investasi Kecantikan</span>
              <h2 className="section-title">Layanan & Paket</h2>
            </div>
            <p className="section-subtitle">
              Setiap paket dapat disesuaikan dengan kebutuhan acara, lokasi home service,
              serta jumlah pendamping keluarga.
            </p>
          </div>

          <div className="ratecard-list">
            {content.packages.map((pkg, idx) => {
              const num = String(idx + 1).padStart(2, '0');
              const isRev = idx % 2 === 1;
              return (
                <article
                  key={pkg.id}
                  className={`ratecard-row ${isRev ? 'is-rev' : ''} ${pkg.featured ? 'is-featured' : ''}`}
                >
                  <div className="ratecard-media">
                    {pkg.sampleImage ? (
                      <img src={pkg.sampleImage} alt={pkg.name} />
                    ) : (
                      <div className="ratecard-media-empty">{num}</div>
                    )}
                    {pkg.featured && (
                      <span className="ratecard-flag">Signature Selection</span>
                    )}
                  </div>

                  <div className="ratecard-copy">
                    <div className="ratecard-kicker">
                      <span className="ratecard-num">{num}</span>
                      <span className="ratecard-tag">{pkg.tag}</span>
                    </div>

                    <div className="ratecard-head">
                      <div>
                        <h3 className="ratecard-name">{pkg.name}</h3>
                        <div className="ratecard-duration">{pkg.duration}</div>
                      </div>
                      <div className="ratecard-price-block">
                        <span className="ratecard-price-label">Investment</span>
                        <div className="ratecard-price">{formatIDR(pkg.price)}</div>
                      </div>
                    </div>

                    <div className="ratecard-rule" />

                    <ul className="ratecard-features">
                      {pkg.features.filter(Boolean).map((feat) => (
                        <li key={feat}>
                          <span className="ratecard-dash">&mdash;</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="ratecard-cta">
                      <button
                        type="button"
                        className={pkg.featured ? 'btn-primary' : 'btn-outline'}
                        style={{ borderRadius: 0, letterSpacing: '0.14em', textTransform: 'uppercase', fontSize: '0.74rem', padding: '12px 26px' }}
                        onClick={() => openBookingWithPackage(pkg.name)}
                      >
                        Reservasi Paket Ini <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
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
            {content.testimonials.map((item) => (
              <div key={item.id} className="testimonial-card">
                <p className="testimonial-quote">“{item.quote}”</p>
                <div className="testimonial-author">{item.author}</div>
                <div className="testimonial-event">{item.event}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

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
                  color: 'var(--accent-gold)',
                  marginBottom: 14,
                }}
              >
                Studio
              </div>
              <p style={{ fontSize: '0.85rem', color: 'rgba(245,245,245,0.75)', display: 'flex', gap: 8, marginBottom: 8 }}>
                <MapPin size={15} /> {content.footerAddress}
              </p>
              <p style={{ fontSize: '0.85rem', color: 'rgba(245,245,245,0.75)', display: 'flex', gap: 8 }}>
                <Calendar size={15} /> {content.footerHours}
              </p>
            </div>
            <div>
              <div
                style={{
                  fontSize: '0.72rem',
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: 'var(--accent-gold)',
                  marginBottom: 14,
                }}
              >
                Kontak
              </div>
              {content.footerPhone && (
                <p style={{ fontSize: '0.85rem', color: 'rgba(245,245,245,0.75)', display: 'flex', gap: 8, marginBottom: 8 }}>
                  <Phone size={15} /> {content.footerPhone}
                </p>
              )}
              <p style={{ fontSize: '0.85rem', color: 'rgba(245,245,245,0.75)', display: 'flex', gap: 8, marginBottom: 8 }}>
                <Camera size={15} /> {content.footerInstagram}
              </p>
              <p style={{ fontSize: '0.85rem', color: 'rgba(245,245,245,0.75)', display: 'flex', gap: 8 }}>
                <Mail size={15} /> {content.footerEmail}
              </p>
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
