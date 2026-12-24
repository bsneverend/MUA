import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Calendar,
  MapPin,
  Camera,
  Mail,
  X,
  LayoutDashboard,
} from 'lucide-react';
import {
  PORTFOLIO_LOOKS,
  SERVICE_PACKAGES,
  TESTIMONIALS,
  formatIDR,
  type BookingItem,
} from '../data/studioData';

interface PublicWebsiteProps {
  onOpenAdmin: () => void;
  onAddBooking: (booking: Omit<BookingItem, 'id' | 'reminderSent'>) => void;
}

const CATEGORIES = ['Semua', 'Bridal', 'Editorial', 'Graduation', 'Evening'] as const;

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  onOpenAdmin,
  onAddBooking,
}) => {
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>('Semua');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingSubmitted, setBookingSubmitted] = useState(false);

  const [formData, setFormData] = useState({
    clientName: '',
    phone: '',
    eventDate: '2027-01-16',
    eventTime: '06:00',
    service: SERVICE_PACKAGES[0].name,
    location: '',
    lookNotes: '',
  });

  const filteredLooks =
    activeCategory === 'Semua'
      ? PORTFOLIO_LOOKS
      : PORTFOLIO_LOOKS.filter((item) => item.category === activeCategory);

  const openBookingWithPackage = (pkgName: string) => {
    setFormData((prev) => ({ ...prev, service: pkgName }));
    setBookingSubmitted(false);
    setBookingModalOpen(true);
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const pkg = SERVICE_PACKAGES.find((p) => p.name === formData.service) || SERVICE_PACKAGES[0];
    onAddBooking({
      clientName: formData.clientName,
      phone: formData.phone,
      eventDate: formData.eventDate,
      eventTime: formData.eventTime,
      service: pkg.name,
      location: formData.location || 'Studio Atelier Kemang',
      totalPrice: pkg.price,
      dpPaid: 0,
      status: 'Menunggu DP',
      lookNotes: formData.lookNotes || 'Konsultasi moodboard menyusul via WhatsApp.',
    });
    setBookingSubmitted(true);
  };

  return (
    <div className="public-site">
      {/* Navigation */}
      <header className="site-nav">
        <div className="container site-nav-inner">
          <a href="#top" className="brand-mark">
            <span className="brand-name">Makeupartist.byagnayu</span>
            <span className="brand-sub">Luxury Makeup Artistry</span>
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
              onClick={() => openBookingWithPackage(SERVICE_PACKAGES[0].name)}
            >
              Reservasi
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="hero">
        <img
          src="/images/hero-bridal.jpg"
          alt="Bridal makeup editorial Makeupartist.byagnayu"
          className="hero-bg"
        />
        <div className="hero-overlay" />
        <div className="container">
          <div className="hero-content">
            <span className="eyebrow">Jakarta · Bali · Destination</span>
            <h1 className="hero-title">
              Keindahan abadi, <em>disempurnakan</em> untuk hari teristimewa Anda.
            </h1>
            <p className="hero-desc">
              Sentuhan editorial yang menonjolkan karakter asli kulit Anda—luminous,
              tahan lama, dan dirancang dengan kurasi produk luxury kelas dunia.
            </p>
            <div className="hero-cta-row">
              <button
                type="button"
                id="btn-hero-book"
                className="btn-primary"
                onClick={() => openBookingWithPackage(SERVICE_PACKAGES[0].name)}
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
                <div className="hero-meta-value">320+</div>
                <div className="hero-meta-label">Bridal & Editorial</div>
              </div>
              <div>
                <div className="hero-meta-value">14 Jam</div>
                <div className="hero-meta-label">Ketahanan Formula</div>
              </div>
              <div>
                <div className="hero-meta-value">100%</div>
                <div className="hero-meta-label">High-End Pro Kit</div>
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
              src="/images/luxury-kit.jpg"
              alt="Kurasi peralatan dan produk makeup luxury Makeupartist.byagnayu"
            />
          </div>
          <div>
            <span className="eyebrow">Standar Kelas Dunia</span>
            <h2 className="section-title" style={{ marginBottom: 18 }}>
              Kulit yang tampak sehat, bukan riasan yang menutupi.
            </h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
              Mengadaptasi teknik skin-prep dari MUA editorial dunia seperti Lisa Eldridge
              dan Makeup by Mario, setiap sesi dimulai dari hidrasi presisi, sanitasi
              ketat, dan layering tipis agar hasil terlihat sempurna di mata maupun lensa kamera.
            </p>
            <p style={{ color: 'var(--text-secondary)' }}>
              Seluruh stok produk, shade, dan kuas dipantau melalui sistem inventori
              studio kami untuk memastikan kesegaran dan higienitas maksimal.
            </p>
            <div className="brand-pills">
              {[
                'Giorgio Armani Beauty',
                'Dior Backstage',
                'Charlotte Tilbury',
                'Makeup by Mario',
                'Hourglass',
                'Rare Beauty',
                'Hakuhodo Japan',
                'Embryolisse',
              ].map((brand) => (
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

          <div className="packages-grid">
            {SERVICE_PACKAGES.map((pkg) => (
              <div
                key={pkg.id}
                className={`package-card ${pkg.featured ? 'featured' : ''}`}
              >
                <div className="package-tag">{pkg.tag}</div>
                <h3 className="package-name">{pkg.name}</h3>
                <div className="package-price">{formatIDR(pkg.price)}</div>
                <div className="package-duration">{pkg.duration}</div>
                <ul className="package-features">
                  {pkg.features.map((feat) => (
                    <li key={feat}>
                      <Check size={15} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className={pkg.featured ? 'btn-gold' : 'btn-outline'}
                  style={{ width: '100%' }}
                  onClick={() => openBookingWithPackage(pkg.name)}
                >
                  Pilih Paket Ini
                </button>
              </div>
            ))}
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
            {TESTIMONIALS.map((item) => (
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
              <div className="brand-name" style={{ color: '#f7f3ec', marginBottom: 8 }}>
                Makeupartist.byagnayu
              </div>
              <p style={{ fontSize: '0.86rem', color: 'rgba(247,243,236,0.68)', maxWidth: 340 }}>
                Studio tata rias pengantin & editorial dengan pendekatan personal, higienis,
                dan berstandar luxury internasional.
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
              <p style={{ fontSize: '0.85rem', color: 'rgba(247,243,236,0.75)', display: 'flex', gap: 8, marginBottom: 8 }}>
                <MapPin size={15} /> Jl. Kemang Raya No. 28, Jakarta Selatan
              </p>
              <p style={{ fontSize: '0.85rem', color: 'rgba(247,243,236,0.75)', display: 'flex', gap: 8 }}>
                <Calendar size={15} /> By Appointment Only · 05.00 – 21.00 WIB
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
              <p style={{ fontSize: '0.85rem', color: 'rgba(247,243,236,0.75)', display: 'flex', gap: 8, marginBottom: 8 }}>
                <Camera size={15} /> @makeupartist.byagnayu
              </p>
              <p style={{ fontSize: '0.85rem', color: 'rgba(247,243,236,0.75)', display: 'flex', gap: 8 }}>
                <Mail size={15} /> hello@makeupartistbyagnayu.id
              </p>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© 2026 Makeupartist.byagnayu. Seluruh hak cipta dilindungi.</span>
            <button
              type="button"
              style={{ color: '#e4c99b', fontSize: '0.78rem' }}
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
                    Permintaan Reservasi Diterima
                  </h4>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: 22 }}>
                    Data reservasi atas nama <strong>{formData.clientName}</strong> telah
                    otomatis masuk ke jadwal <strong>Studio Admin</strong> dengan status
                    Menunggu DP.
                  </p>
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => setBookingModalOpen(false)}
                    >
                      Tutup
                    </button>
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => {
                        setBookingModalOpen(false);
                        onOpenAdmin();
                      }}
                    >
                      Lihat di Dashboard Admin
                    </button>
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
                      {SERVICE_PACKAGES.map((pkg) => (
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
                      placeholder="Hotel / Rumah / Studio Atelier Kemang"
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
