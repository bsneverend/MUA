import React, { useRef, useState } from 'react';
import { Check, Plus, Printer, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { formatIDR, type PrintSettings, type SiteContent, type PortfolioLook } from '../data/studioData';
import { PrintSettingsPanel } from './PrintSettingsPanel';

interface CmsEditorProps {
  content: SiteContent;
  printSettings: PrintSettings;
  onSavePrintSettings: (next: PrintSettings) => void;
  onSave: (next: SiteContent) => void;
  onReset: () => void;
}

type CmsSection = 'hero' | 'kit' | 'portfolio' | 'packages' | 'footer' | 'print';

function compressImageToDataUrl(file: File, maxWidth = 1200, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const ImageUploadField: React.FC<{
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
}> = ({ label, value, onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onChange(dataUrl);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: 10,
          border: '1px solid var(--border-strong)',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-ivory)',
        }}
      >
        <img
          src={value}
          alt={label}
          style={{
            width: 56,
            height: 56,
            objectFit: 'cover',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
            flexShrink: 0,
            background: 'var(--bg-cream)',
          }}
        />
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="btn-outline btn-sm"
            style={{ width: 'fit-content' }}
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            <Upload size={13} />
            {uploading ? 'Memproses...' : 'Upload Foto'}
          </button>
          <span
            style={{
              fontSize: '0.7rem',
              color: 'var(--text-muted)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {value.startsWith('data:') ? 'Foto berhasil diupload (terkompresi)' : value}
          </span>
        </div>
      </div>
    </div>
  );
};

export const CmsEditor: React.FC<CmsEditorProps> = ({
  content,
  printSettings,
  onSavePrintSettings,
  onSave,
  onReset,
}) => {
  const [section, setSection] = useState<CmsSection>('hero');
  const [draft, setDraft] = useState<SiteContent>(content);
  const [draftPrint, setDraftPrint] = useState<PrintSettings>(printSettings);
  React.useEffect(() => {
    setDraftPrint(printSettings);
  }, [printSettings]);
  const [brandsText, setBrandsText] = useState(content.kitBrands.join(', '));
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveAll = () => {
    const updated: SiteContent = {
      ...draft,
      kitBrands: brandsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    onSave(updated);
    onSavePrintSettings(draftPrint);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2600);
  };

  const handleUpdatePortfolio = (
    idx: number,
    patch: Partial<PortfolioLook>
  ) => {
    setDraft((prev) => ({
      ...prev,
      portfolio: prev.portfolio.map((item, i) =>
        i === idx ? { ...item, ...patch } : item
      ),
    }));
  };

  const handleAddPortfolio = () => {
    const newItem: PortfolioLook = {
      id: `look-${Date.now()}`,
      title: 'Look Baru',
      category: 'Bridal',
      image: '/images/look-soft-glam.jpg',
      note: 'Deskripsi singkat tampilan makeup ini.',
      productsUsed: 'Armani Luminous Silk · Charlotte Tilbury',
    };
    setDraft((prev) => ({ ...prev, portfolio: [...prev.portfolio, newItem] }));
  };

  const handleDeletePortfolio = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      portfolio: prev.portfolio.filter((_, i) => i !== idx),
    }));
  };

  const handlePrintPricelist = () => {
    const cardsHtml = draft.packages
      .map(
        (pkg) => `
        <div class="card ${pkg.featured ? 'featured' : ''}">
          ${
            pkg.sampleImage
              ? `<img src="${pkg.sampleImage}" alt="${pkg.name}" style="width:100%;height:170px;object-fit:cover;border-radius:8px;margin-bottom:12px;border:1px solid #e2e2e2;" />`
              : ''
          }
          <div class="tag">${pkg.tag}</div>
          <h2>${pkg.name}</h2>
          <div class="price">${formatIDR(pkg.price)}</div>
          <div class="duration">${pkg.duration}</div>
          <div class="divider"></div>
          <ul>
            ${pkg.features
              .filter(Boolean)
              .map((f) => `<li><span class="chk">✓</span><span>${f}</span></li>`)
              .join('')}
          </ul>
        </div>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pricelist — ${draft.brandName}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #f7f7f7; color: #111111; padding: 36px 28px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .topbar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 18px; }
    .btn { padding: 9px 16px; border-radius: 6px; border: 1px solid #333333; background: #333333; color: #fff; font-size: 13px; font-weight: 600; cursor: pointer; }
    .btn-out { background: transparent; color: #111111; border-color: #c7c7c7; }
    header { text-align: center; margin-bottom: 28px; }
    .eyebrow { font-size: 11px; font-weight: 600; letter-spacing: 0.24em; text-transform: uppercase; color: #333333; margin-bottom: 8px; }
    h1 { font-family: 'Cormorant Garamond', Georgia, serif; font-size: 38px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; line-height: 1.1; }
    .sub { font-size: 11px; letter-spacing: 0.26em; text-transform: uppercase; color: #555555; margin-top: 6px; }
    .line { width: 64px; height: 1px; background: #333333; margin: 16px auto; }
    .intro { max-width: 520px; margin: 0 auto; font-size: 13px; color: #555555; line-height: 1.6; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 22px; }
    .card { background: #fff; border: 1px solid #c7c7c7; border-radius: 10px; padding: 20px; break-inside: avoid; }
    .card.featured { border: 1.5px solid #333333; background: #f5f5f5; }
    .tag { font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #333333; margin-bottom: 6px; }
    h2 { font-family: 'Cormorant Garamond', Georgia, serif; font-size: 24px; font-weight: 600; margin-bottom: 4px; }
    .price { font-family: 'Cormorant Garamond', Georgia, serif; font-size: 26px; font-weight: 700; color: #111111; }
    .duration { font-size: 12px; color: #7a7a7a; margin-top: 2px; }
    .divider { height: 1px; background: #e2e2e2; margin: 12px 0; }
    ul { list-style: none; display: flex; flex-direction: column; gap: 7px; font-size: 12.5px; color: #333333; }
    li { display: flex; gap: 8px; line-height: 1.45; }
    .chk { color: #333333; font-weight: 700; }
    .note { background: #ebebeb; border-left: 3px solid #333333; padding: 12px 16px; font-size: 12px; color: #333333; border-radius: 4px; margin-bottom: 20px; }
    footer { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 18px; padding-top: 14px; border-top: 1px solid #c7c7c7; font-size: 11.5px; color: #555555; }
    @media (max-width: 640px) { .grid, footer { grid-template-columns: 1fr; } h1 { font-size: 28px; } body { padding: 20px 16px; } }
    @media print { .topbar { display: none !important; } body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="topbar">
    <button class="btn btn-out" onclick="window.close()">Tutup</button>
    <button class="btn" onclick="window.print()">Cetak / Simpan PDF</button>
  </div>
  <header>
    <div class="eyebrow">Official Rate Card · Investment &amp; Services</div>
    <h1>${draft.brandName}</h1>
    <div class="sub">${draft.brandSub}</div>
    <div class="line"></div>
    <p class="intro">Sentuhan tata rias editorial yang menonjolkan karakter asli kulit Anda—dirancang dengan kurasi produk luxury kelas dunia untuk momen teristimewa.</p>
  </header>
  <div class="grid">${cardsHtml}</div>
  <div class="note"><strong>Catatan Reservasi:</strong> Tanggal acara dikunci setelah pembayaran DP sebesar 50%. Jadwal &amp; kebutuhan home service luar kota dapat dikonsultasikan langsung melalui kontak di bawah.</div>
  <footer>
    <div><strong>Studio:</strong> ${draft.footerAddress}</div>
    <div><strong>Jam:</strong> ${draft.footerHours}</div>
    <div><strong>Instagram:</strong> ${draft.footerInstagram}</div>
    <div><strong>Email:</strong> ${draft.footerEmail}</div>
  </footer>
</body>
</html>`;

    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 450);
    } else {
      window.print();
    }
  };

  return (
    <div>
      {/* Section Tabs & Save Bar */}
      <div
        className="panel cms-section-tabs"
        style={{
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(
            [
              ['hero', 'Header & Hero'],
              ['kit', 'Pro-Kit & Narasi'],
              ['portfolio', 'Foto Portofolio'],
              ['packages', 'Paket & Harga'],
              ['footer', 'Footer & Kontak'],
              ['print', 'Format Cetak'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`filter-btn ${section === id ? 'active' : ''}`}
              onClick={() => setSection(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {savedNotice && (
            <span className="badge badge-ok">
              <Check size={13} /> Tersimpan & Live
            </span>
          )}
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => {
              onReset();
              setDraft(content);
            }}
            title="Kembalikan konten awal"
          >
            <RotateCcw size={14} /> Reset
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={handleSaveAll}>
            <Save size={14} /> Simpan Perubahan
          </button>
        </div>
      </div>

      {/* HERO & HEADER */}
      {section === 'hero' && (
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Header & Hero Utama</h2>
          </div>
          <div className="panel-body">
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Nama Brand (Header & Footer)</label>
                <input
                  className="form-input"
                  value={draft.brandName}
                  onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Sub-judul Brand</label>
                <input
                  className="form-input"
                  value={draft.brandSub}
                  onChange={(e) => setDraft({ ...draft, brandSub: e.target.value })}
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Eyebrow Lokasi / Tagline</label>
                <input
                  className="form-input"
                  value={draft.heroEyebrow}
                  onChange={(e) => setDraft({ ...draft, heroEyebrow: e.target.value })}
                />
              </div>
              <ImageUploadField
                label="Foto Hero"
                value={draft.heroImage}
                onChange={(url) => setDraft({ ...draft, heroImage: url })}
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Headline Awal</label>
                <input
                  className="form-input"
                  value={draft.heroTitleStart}
                  onChange={(e) => setDraft({ ...draft, heroTitleStart: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Kata Aksen (Miring Gold)</label>
                <input
                  className="form-input"
                  value={draft.heroTitleAccent}
                  onChange={(e) => setDraft({ ...draft, heroTitleAccent: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Headline Akhir</label>
              <input
                className="form-input"
                value={draft.heroTitleEnd}
                onChange={(e) => setDraft({ ...draft, heroTitleEnd: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Deskripsi Hero</label>
              <textarea
                className="form-textarea"
                rows={3}
                value={draft.heroDesc}
                onChange={(e) => setDraft({ ...draft, heroDesc: e.target.value })}
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Stat 1 (Angka / Label)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="form-input"
                    value={draft.heroStat1Value}
                    onChange={(e) => setDraft({ ...draft, heroStat1Value: e.target.value })}
                  />
                  <input
                    className="form-input"
                    value={draft.heroStat1Label}
                    onChange={(e) => setDraft({ ...draft, heroStat1Label: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Stat 2 (Angka / Label)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="form-input"
                    value={draft.heroStat2Value}
                    onChange={(e) => setDraft({ ...draft, heroStat2Value: e.target.value })}
                  />
                  <input
                    className="form-input"
                    value={draft.heroStat2Label}
                    onChange={(e) => setDraft({ ...draft, heroStat2Label: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRO-KIT & NARASI */}
      {section === 'kit' && (
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Bagian Pro-Kit & Narasi</h2>
          </div>
          <div className="panel-body">
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Eyebrow</label>
                <input
                  className="form-input"
                  value={draft.kitEyebrow}
                  onChange={(e) => setDraft({ ...draft, kitEyebrow: e.target.value })}
                />
              </div>
              <ImageUploadField
                label="Foto Pro-Kit"
                value={draft.kitImage}
                onChange={(url) => setDraft({ ...draft, kitImage: url })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Judul Bagian</label>
              <input
                className="form-input"
                value={draft.kitTitle}
                onChange={(e) => setDraft({ ...draft, kitTitle: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Paragraf 1</label>
              <textarea
                className="form-textarea"
                rows={3}
                value={draft.kitDesc1}
                onChange={(e) => setDraft({ ...draft, kitDesc1: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Paragraf 2</label>
              <textarea
                className="form-textarea"
                rows={2}
                value={draft.kitDesc2}
                onChange={(e) => setDraft({ ...draft, kitDesc2: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Daftar Brand (pisahkan dengan koma)</label>
              <input
                className="form-input"
                value={brandsText}
                onChange={(e) => setBrandsText(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* PORTFOLIO */}
      {section === 'portfolio' && (
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Foto & Narasi Portofolio ({draft.portfolio.length})</h2>
            <button type="button" className="btn-outline btn-sm" onClick={handleAddPortfolio}>
              <Plus size={14} /> Tambah Foto
            </button>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {draft.portfolio.map((look, idx) => (
              <div
                key={look.id}
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 16,
                  background: 'var(--bg-ivory)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <strong style={{ fontSize: '0.9rem' }}>Foto #{idx + 1}: {look.title}</strong>
                  <button
                    type="button"
                    className="badge badge-danger"
                    onClick={() => handleDeletePortfolio(idx)}
                  >
                    <Trash2 size={12} /> Hapus
                  </button>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Judul Look</label>
                    <input
                      className="form-input"
                      value={look.title}
                      onChange={(e) => handleUpdatePortfolio(idx, { title: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Kategori</label>
                    <select
                      className="form-select"
                      value={look.category}
                      onChange={(e) =>
                        handleUpdatePortfolio(idx, {
                          category: e.target.value as PortfolioLook['category'],
                        })
                      }
                    >
                      <option value="Bridal">Bridal</option>
                      <option value="Editorial">Editorial</option>
                      <option value="Graduation">Graduation</option>
                      <option value="Evening">Evening</option>
                    </select>
                  </div>
                </div>
                <ImageUploadField
                  label="Foto Look"
                  value={look.image}
                  onChange={(url) => handleUpdatePortfolio(idx, { image: url })}
                />
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Deskripsi Look</label>
                    <input
                      className="form-input"
                      value={look.note}
                      onChange={(e) => handleUpdatePortfolio(idx, { note: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Produk yang Digunakan</label>
                    <input
                      className="form-input"
                      value={look.productsUsed}
                      onChange={(e) => handleUpdatePortfolio(idx, { productsUsed: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PACKAGES */}
      {section === 'packages' && (
        <>
          <div className="panel pricelist-editor-screen">
            <div className="panel-header">
              <h2 className="panel-title">Paket Layanan & Harga ({draft.packages.length})</h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-gold btn-sm"
                  onClick={handlePrintPricelist}
                >
                  <Printer size={14} /> Cetak Pricelist PDF
                </button>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      packages: [
                        ...prev.packages,
                        {
                          id: `pkg-${Date.now()}`,
                          name: 'Paket Baru',
                          tag: 'Terbaru',
                          price: 1500000,
                          duration: '2 Jam',
                          features: ['Skin prep & konsultasi look'],
                        },
                      ],
                    }))
                  }
                >
                  <Plus size={14} /> Tambah Paket
                </button>
              </div>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {draft.packages.map((pkg, idx) => (
              <div
                key={pkg.id}
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 16,
                  background: 'var(--bg-ivory)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <strong style={{ fontSize: '0.9rem' }}>Paket #{idx + 1}: {pkg.name}</strong>
                  <button
                    type="button"
                    className="badge badge-danger"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        packages: prev.packages.filter((_, i) => i !== idx),
                      }))
                    }
                  >
                    <Trash2 size={12} /> Hapus Paket
                  </button>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Nama Paket</label>
                    <input
                      className="form-input"
                      value={pkg.name}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          packages: prev.packages.map((p, i) =>
                            i === idx ? { ...p, name: e.target.value } : p
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Harga (IDR)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={pkg.price}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          packages: prev.packages.map((p, i) =>
                            i === idx ? { ...p, price: Number(e.target.value) } : p
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Label / Tag</label>
                    <input
                      className="form-input"
                      value={pkg.tag}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          packages: prev.packages.map((p, i) =>
                            i === idx ? { ...p, tag: e.target.value } : p
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Durasi</label>
                    <input
                      className="form-input"
                      value={pkg.duration}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          packages: prev.packages.map((p, i) =>
                            i === idx ? { ...p, duration: e.target.value } : p
                          ),
                        }))
                      }
                    />
                  </div>
                </div>

                <ImageUploadField
                  label="Foto Contoh Portofolio Paket (Tampil di Web & PDF)"
                  value={pkg.sampleImage || '/images/look-kebaya.jpg'}
                  onChange={(url) =>
                    setDraft((prev) => ({
                      ...prev,
                      packages: prev.packages.map((p, i) =>
                        i === idx ? { ...p, sampleImage: url } : p
                      ),
                    }))
                  }
                />

                {/* Isi Layanan (Features) */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>
                      Isi Layanan ({pkg.features.length})
                    </label>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      style={{ padding: '4px 10px', fontSize: '0.7rem' }}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          packages: prev.packages.map((p, i) =>
                            i === idx
                              ? { ...p, features: [...p.features, ''] }
                              : p
                          ),
                        }))
                      }
                    >
                      <Plus size={12} /> Tambah Poin
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {pkg.features.map((feat, fIdx) => (
                      <div key={fIdx} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          className="form-input"
                          placeholder="Tulis rincian layanan..."
                          value={feat}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              packages: prev.packages.map((p, i) =>
                                i === idx
                                  ? {
                                      ...p,
                                      features: p.features.map((f, fi) =>
                                        fi === fIdx ? e.target.value : f
                                      ),
                                    }
                                  : p
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="action-trigger"
                          style={{ color: 'var(--status-danger)', flexShrink: 0 }}
                          aria-label="Hapus poin layanan"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              packages: prev.packages.map((p, i) =>
                                i === idx
                                  ? {
                                      ...p,
                                      features: p.features.filter((_, fi) => fi !== fIdx),
                                    }
                                  : p
                              ),
                            }))
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
            </div>
          </div>

          {/* Client-Ready Luxury Pricelist Brochure (Print / PDF Only) */}
          <div className="pricelist-print-only">
            <div className="pl-header">
              <div className="pl-eyebrow">Official Rate Card · Investment & Services</div>
              <h1 className="pl-brand">{draft.brandName}</h1>
              <div className="pl-sub">{draft.brandSub}</div>
              <div className="pl-divider" />
              <p className="pl-intro">
                Sentuhan tata rias editorial yang menonjolkan karakter asli kulit Anda—dirancang
                dengan kurasi produk luxury kelas dunia untuk momen teristimewa.
              </p>
            </div>

            <div className="pl-grid">
              {draft.packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className={`pl-card ${pkg.featured ? 'pl-card-featured' : ''}`}
                >
                  <div className="pl-card-tag">{pkg.tag}</div>
                  <h2 className="pl-card-name">{pkg.name}</h2>
                  <div className="pl-card-price">{formatIDR(pkg.price)}</div>
                  <div className="pl-card-duration">{pkg.duration}</div>
                  <div className="pl-card-divider" />
                  <ul className="pl-features">
                    {pkg.features.filter(Boolean).map((feat, fi) => (
                      <li key={fi}>
                        <span className="pl-check">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="pl-note">
              <strong>Catatan Reservasi:</strong> Tanggal acara dikunci setelah pembayaran DP
              sebesar 50%. Jadwal &amp; kebutuhan home service luar kota dapat dikonsultasikan
              langsung melalui kontak di bawah.
            </div>

            <div className="pl-footer">
              <div>
                <strong>Studio:</strong> {draft.footerAddress}
              </div>
              <div>
                <strong>Jam:</strong> {draft.footerHours}
              </div>
              <div>
                <strong>Instagram:</strong> {draft.footerInstagram}
              </div>
              <div>
                <strong>Email:</strong> {draft.footerEmail}
              </div>
            </div>
          </div>
        </>
      )}

      {/* FOOTER & KONTAK */}
      {section === 'footer' && (
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Footer & Informasi Kontak</h2>
          </div>
          <div className="panel-body">
            <div className="form-group">
              <label className="form-label">Deskripsi Singkat Footer</label>
              <textarea
                className="form-textarea"
                rows={2}
                value={draft.footerDesc}
                onChange={(e) => setDraft({ ...draft, footerDesc: e.target.value })}
              />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Alamat Studio</label>
                <input
                  className="form-input"
                  value={draft.footerAddress}
                  onChange={(e) => setDraft({ ...draft, footerAddress: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Jam Operasional</label>
                <input
                  className="form-input"
                  value={draft.footerHours}
                  onChange={(e) => setDraft({ ...draft, footerHours: e.target.value })}
                />
              </div>
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Instagram Handle</label>
                <input
                  className="form-input"
                  value={draft.footerInstagram}
                  onChange={(e) => setDraft({ ...draft, footerInstagram: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">No. HP / WhatsApp Perusahaan</label>
                <input
                  className="form-input"
                  placeholder="mis. 0812-3456-7890"
                  value={draft.footerPhone || ''}
                  onChange={(e) => setDraft({ ...draft, footerPhone: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Email Perusahaan</label>
              <input
                type="email"
                className="form-input"
                value={draft.footerEmail}
                onChange={(e) => setDraft({ ...draft, footerEmail: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Teks Copyright</label>
              <input
                className="form-input"
                value={draft.footerCopyright}
                onChange={(e) => setDraft({ ...draft, footerCopyright: e.target.value })}
              />
            </div>
          </div>
        </div>
      )}

      {/* PRINT & REPORT FORMAT SETTINGS */}
      {section === 'print' && (
        <PrintSettingsPanel
          value={draftPrint}
          onChange={(next) => setDraftPrint(next)}
        />
      )}
    </div>
  );
};
