import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Globe,
  Music,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  DEFAULT_ARTIST_PROFILE,
  DEFAULT_I18N_CONFIG,
  DEFAULT_MUSIC_CONFIG,
  formatIDR,
  type ArtistProfile,
  type MusicPresetId,
  type PrintSettings,
  type SiteContent,
  type PortfolioLook,
  type TestimonialItem,
  type WebsiteI18nConfig,
  type WebsiteLangOverrides,
  type WebsiteMusicConfig,
} from '../data/studioData';
import { PrintSettingsPanel } from './PrintSettingsPanel';
import { buildPricelistPrintHtml, downloadPricelistPdf } from '../utils/pricelistPdf';
import {
  MUSIC_PRESETS,
  ambientAudio,
  extractYouTubeVideoId,
} from '../utils/ambientAudio';
import { ADMIN_UI_COPY, type AdminLang } from '../utils/adminI18n';

interface CmsEditorProps {
  content: SiteContent;
  printSettings: PrintSettings;
  adminLang?: AdminLang;
  onSavePrintSettings: (next: PrintSettings) => void;
  onSave: (next: SiteContent) => void;
  onReset: () => void;
}

type CmsSection =
  | 'hero'
  | 'portfolio'
  | 'kit'
  | 'packages'
  | 'testimonials'
  | 'profile'
  | 'language'
  | 'music'
  | 'print';

import { compressFileToDataUrl } from '../utils/cloudSync';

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
      const dataUrl = await compressFileToDataUrl(file, 220_000, 960);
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
  adminLang = 'id',
  onSavePrintSettings,
  onSave,
  onReset,
}) => {
  const ui = ADMIN_UI_COPY[adminLang];
  const [section, setSection] = useState<CmsSection>('hero');
  const [draft, setDraft] = useState<SiteContent>(content);
  const [draftPrint, setDraftPrint] = useState<PrintSettings>(printSettings);
  React.useEffect(() => {
    setDraftPrint(printSettings);
  }, [printSettings]);
  const [brandsText, setBrandsText] = useState(content.kitBrands.join(', '));
  const [profileCredsText, setProfileCredsText] = useState(
    (content.artistProfile?.credentials || DEFAULT_ARTIST_PROFILE.credentials).join(', ')
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [expandedPkgId, setExpandedPkgId] = useState<string | null>(null);
  const [downloadingPricelistPdf, setDownloadingPricelistPdf] = useState(false);
  const [editLangTab, setEditLangTab] = useState<'id' | 'en'>('en');
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [musicPreviewError, setMusicPreviewError] = useState('');

  useEffect(() => {
    return ambientAudio.subscribe((st) => {
      setPreviewPlaying(st === 'playing');
    });
  }, []);

  const artistProfileDraft: ArtistProfile = {
    ...DEFAULT_ARTIST_PROFILE,
    ...(draft.artistProfile || {}),
  };

  const musicDraft: WebsiteMusicConfig = {
    ...DEFAULT_MUSIC_CONFIG,
    ...(draft.musicConfig || {}),
  };

  const i18nDraft: WebsiteI18nConfig = {
    ...DEFAULT_I18N_CONFIG,
    ...(draft.i18nConfig || {}),
    id: { ...(draft.i18nConfig?.id || {}) },
    en: { ...(draft.i18nConfig?.en || {}) },
  };

  const updateArtistProfile = (patch: Partial<ArtistProfile>) => {
    setDraft((prev) => ({
      ...prev,
      artistProfile: {
        ...DEFAULT_ARTIST_PROFILE,
        ...(prev.artistProfile || {}),
        ...patch,
      },
    }));
  };

  const updateMusicConfig = (patch: Partial<WebsiteMusicConfig>) => {
    const nextMusic: WebsiteMusicConfig = {
      ...DEFAULT_MUSIC_CONFIG,
      ...(draft.musicConfig || {}),
      ...patch,
    };
    setMusicPreviewError('');
    setDraft((prev) => ({
      ...prev,
      musicConfig: nextMusic,
    }));
    if (previewPlaying) {
      ambientAudio.configure(nextMusic);
      if (!nextMusic.enabled) {
        setPreviewPlaying(false);
      }
    }
  };

  const updateI18nConfig = (patch: Partial<WebsiteI18nConfig>) => {
    setDraft((prev) => ({
      ...prev,
      i18nConfig: {
        ...DEFAULT_I18N_CONFIG,
        ...(prev.i18nConfig || {}),
        ...patch,
      },
    }));
  };

  const updateLangOverride = (
    langKey: 'id' | 'en',
    field: keyof WebsiteLangOverrides,
    value: string
  ) => {
    setDraft((prev) => {
      const current = prev.i18nConfig || DEFAULT_I18N_CONFIG;
      return {
        ...prev,
        i18nConfig: {
          ...DEFAULT_I18N_CONFIG,
          ...current,
          [langKey]: {
            ...(current[langKey] || {}),
            [field]: value,
          },
        },
      };
    });
  };

  const handleToggleMusicPreview = async () => {
    setMusicPreviewError('');
    if (previewPlaying) {
      ambientAudio.mute();
      setPreviewPlaying(false);
      return;
    }
    if (musicDraft.preset === 'custom-audio' && !musicDraft.customAudioUrl?.trim()) {
      setMusicPreviewError(
        adminLang === 'en'
          ? 'Please enter an audio URL (.mp3/.m4a) or upload an audio file first.'
          : 'Masukkan link audio (.mp3/.m4a) atau upload file audio terlebih dahulu.'
      );
      return;
    }
    ambientAudio.configure({ ...musicDraft, enabled: true });
    const ok = await ambientAudio.tryStart(true);
    setPreviewPlaying(ok);
    if (!ok) {
      setMusicPreviewError(
        ambientAudio.getLastError() ||
          (adminLang === 'en'
            ? 'Unable to start audio. Check device volume or try another track.'
            : 'Audio tidak dapat diputar. Pastikan volume perangkat aktif atau coba pilih lagu lain.')
      );
    }
  };

  const handleSaveAll = () => {
    const updated: SiteContent = {
      ...draft,
      kitBrands: brandsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      artistProfile: {
        ...artistProfileDraft,
        credentials: profileCredsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
      musicConfig: musicDraft,
      i18nConfig: i18nDraft,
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
    const html = buildPricelistPrintHtml(draft);
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
    } else {
      window.print();
    }
  };

  const handleDownloadPricelistPdf = async () => {
    setDownloadingPricelistPdf(true);
    try {
      await downloadPricelistPdf(draft);
    } catch {
      alert('Gagal membuat PDF pricelist. Silakan coba lagi.');
    } finally {
      setDownloadingPricelistPdf(false);
    }
  };

  const handleMovePackage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.packages.length) return;
    setDraft((prev) => {
      const next = [...prev.packages];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, packages: next };
    });
  };

  const handleUpdateTestimonial = (idx: number, patch: Partial<TestimonialItem>) => {
    setDraft((prev) => ({
      ...prev,
      testimonials: (prev.testimonials || []).map((item, i) =>
        i === idx ? { ...item, ...patch } : item
      ),
    }));
  };

  const handleAddTestimonial = () => {
    const newItem: TestimonialItem = {
      id: `t-${Date.now()}`,
      quote: 'Hasil makeup sangat halus, tahan lama, dan sesuai keinginan.',
      author: 'Nama Klien',
      event: 'Bridal Client · Jakarta',
      avatar: '',
    };
    setDraft((prev) => ({
      ...prev,
      testimonials: [...(prev.testimonials || []), newItem],
    }));
  };

  const handleDeleteTestimonial = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      testimonials: (prev.testimonials || []).filter((_, i) => i !== idx),
    }));
  };

  const handleMoveTestimonial = (idx: number, dir: -1 | 1) => {
    const list = draft.testimonials || [];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    setDraft((prev) => {
      const next = [...(prev.testimonials || [])];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, testimonials: next };
    });
  };

  const handleUploadTestimonialAvatar = async (
    idx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressFileToDataUrl(file, 55_000, 360);
      handleUpdateTestimonial(idx, { avatar: dataUrl });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div>
      {/* Section Selector & Save Bar */}
      <div
        className="panel cms-section-tabs"
        style={{
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div className="accounting-select-wrap" style={{ flex: '1 1 260px' }}>
          <label htmlFor="cms-section-select" className="accounting-select-label">
            {adminLang === 'en' ? 'Edit Section:' : 'Pilih Bagian:'}
          </label>
          <select
            id="cms-section-select"
            className="form-select accounting-view-select"
            value={section}
            onChange={(e) => setSection(e.target.value as CmsSection)}
            aria-label={adminLang === 'en' ? 'Select website section to edit' : 'Pilih bagian website yang ingin diedit'}
          >
            <option value="hero">{ui.cmsTabHero}</option>
            <option value="portfolio">{ui.cmsTabPortfolio}</option>
            <option value="kit">{ui.cmsTabKit}</option>
            <option value="packages">{ui.cmsTabPackages}</option>
            <option value="testimonials">{ui.cmsTabTestimonials}</option>
            <option value="profile">{ui.cmsTabProfile}</option>
            <option value="language">{ui.cmsTabLanguage}</option>
            <option value="music">{ui.cmsTabMusic}</option>
            <option value="print">{ui.cmsTabPrint}</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {savedNotice && (
            <span className="badge badge-ok">
              <Check size={13} /> {ui.cmsSavedLive}
            </span>
          )}
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => {
              onReset();
              setDraft(content);
            }}
            title={adminLang === 'en' ? 'Restore default content' : 'Kembalikan konten awal'}
          >
            <RotateCcw size={14} /> {ui.cmsReset}
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={handleSaveAll}>
            <Save size={14} /> {ui.cmsSaveChanges}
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
              <div>
                <h2 className="panel-title">Paket Layanan &amp; Harga ({draft.packages.length})</h2>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  Format editorial modern · Klik <strong>Edit</strong> pada paket untuk mengubah detail atau foto
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={handlePrintPricelist}
                >
                  <Printer size={14} /> Preview &amp; Cetak
                </button>
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  disabled={downloadingPricelistPdf}
                  onClick={handleDownloadPricelistPdf}
                >
                  <Download size={14} /> {downloadingPricelistPdf ? 'Membuat PDF...' : 'Unduh PDF'}
                </button>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => {
                    const id = `pkg-${Date.now()}`;
                    setDraft((prev) => ({
                      ...prev,
                      packages: [
                        ...prev.packages,
                        {
                          id,
                          name: 'Paket Baru',
                          tag: 'Signature',
                          price: 1500000,
                          duration: '2 Jam',
                          features: ['Skin prep & konsultasi look'],
                        },
                      ],
                    }));
                    setExpandedPkgId(id);
                  }}
                >
                  <Plus size={14} /> Tambah Paket
                </button>
              </div>
            </div>

            <div className="panel-body" style={{ padding: 0 }}>
              {draft.packages.map((pkg, idx) => {
                const isOpen = expandedPkgId === pkg.id;
                const num = String(idx + 1).padStart(2, '0');
                return (
                  <div
                    key={pkg.id}
                    className={`pkg-editor-row ${pkg.featured ? 'is-featured' : ''}`}
                  >
                    {/* Modern Compact Editorial Overview Row */}
                    <div className="pkg-editor-head">
                      <div className="pkg-editor-thumb">
                        {pkg.sampleImage ? (
                          <img src={pkg.sampleImage} alt={pkg.name} />
                        ) : (
                          <span>{num}</span>
                        )}
                      </div>
                      <div className="pkg-editor-meta">
                        <div className="pkg-editor-kicker">
                          <span className="pkg-editor-num">{num}</span>
                          <span className="pkg-editor-tag">{pkg.tag || 'Package'}</span>
                          {pkg.featured && <span className="pkg-editor-flag">Signature</span>}
                        </div>
                        <div className="pkg-editor-name">{pkg.name}</div>
                        <div className="pkg-editor-sub">
                          {pkg.duration} · {pkg.features.filter(Boolean).length} poin layanan
                        </div>
                      </div>
                      <div className="pkg-editor-right">
                        <div className="pkg-editor-price">{formatIDR(pkg.price)}</div>
                        <div className="pkg-editor-actions">
                          <button
                            type="button"
                            className="action-trigger"
                            style={{ width: 28, height: 28 }}
                            disabled={idx === 0}
                            title="Geser ke atas"
                            onClick={() => handleMovePackage(idx, -1)}
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            className="action-trigger"
                            style={{ width: 28, height: 28 }}
                            disabled={idx === draft.packages.length - 1}
                            title="Geser ke bawah"
                            onClick={() => handleMovePackage(idx, 1)}
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            type="button"
                            className={isOpen ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}
                            style={{ padding: '5px 11px', fontSize: '0.72rem' }}
                            onClick={() => setExpandedPkgId(isOpen ? null : pkg.id)}
                          >
                            {isOpen ? (
                              <>
                                Tutup <ChevronUp size={13} />
                              </>
                            ) : (
                              <>
                                Edit <ChevronDown size={13} />
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className="action-trigger"
                            style={{ width: 28, height: 28, color: 'var(--status-danger)' }}
                            title="Hapus paket"
                            onClick={() => {
                              if (window.confirm(`Hapus paket "${pkg.name}"?`)) {
                                setDraft((prev) => ({
                                  ...prev,
                                  packages: prev.packages.filter((_, i) => i !== idx),
                                }));
                              }
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Clean Editor Form */}
                    {isOpen && (
                      <div className="pkg-editor-body">
                        <label className="pkg-featured-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(pkg.featured)}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                packages: prev.packages.map((p, i) =>
                                  i === idx ? { ...p, featured: e.target.checked } : p
                                ),
                              }))
                            }
                          />
                          <span>Tandai sebagai <strong>Signature Selection</strong> (paket unggulan di web &amp; PDF)</span>
                        </label>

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
                          label="Foto Editorial Paket (Tampil di Web &amp; PDF Rate Card)"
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
                    )}
                  </div>
                );
              })}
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

      {/* TESTIMONIALS / REVIEWS */}

      {/* TESTIMONIALS / ULASAN EDITOR */}
      {section === 'testimonials' && (
        <div className="panel">
          <div className="panel-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 className="panel-title">Ulasan &amp; Testimoni Klien</h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Tambahkan foto profil klien, ubah kutipan ulasan, atau atur urutan kapan saja lalu klik Simpan Perubahan.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={handleAddTestimonial}
            >
              <Plus size={14} /> Tambah Ulasan
            </button>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {(draft.testimonials || []).length === 0 ? (
              <div
                style={{
                  padding: '28px 16px',
                  textAlign: 'center',
                  border: '1px dashed var(--border-strong)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-muted)',
                  fontSize: '0.84rem',
                }}
              >
                Belum ada ulasan. Klik <strong>Tambah Ulasan</strong> untuk menambahkan testimoni klien.
              </div>
            ) : (
              (draft.testimonials || []).map((item, idx) => {
                const initials = (item.author || 'K')
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase() || '')
                  .join('');
                return (
                  <div
                    key={item.id}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-md)',
                      padding: 18,
                      background: 'var(--bg-surface)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        marginBottom: 14,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {item.avatar ? (
                          <img
                            src={item.avatar}
                            alt={item.author}
                            style={{
                              width: 48,
                              height: 48,
                              borderRadius: '50%',
                              objectFit: 'cover',
                              border: '1px solid var(--border-strong)',
                              flexShrink: 0,
                            }}
                          />
                        ) : (
                          <span
                            style={{
                              width: 48,
                              height: 48,
                              borderRadius: '50%',
                              background: '#141414',
                              color: '#ffffff',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {initials || 'K'}
                          </span>
                        )}
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                            Ulasan #{idx + 1} · {item.author || 'Klien'}
                          </div>
                          <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                            <label
                              className="btn-outline btn-sm"
                              style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                            >
                              <Upload size={13} />
                              {item.avatar ? 'Ganti Foto Profil' : 'Upload Foto Profil'}
                              <input
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                onChange={(e) => handleUploadTestimonialAvatar(idx, e)}
                              />
                            </label>
                            {item.avatar && (
                              <button
                                type="button"
                                className="btn-outline btn-sm"
                                style={{ color: 'var(--status-danger)' }}
                                onClick={() => handleUpdateTestimonial(idx, { avatar: '' })}
                              >
                                Hapus Foto
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          disabled={idx === 0}
                          onClick={() => handleMoveTestimonial(idx, -1)}
                          title="Pindah ke atas"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          disabled={idx === (draft.testimonials || []).length - 1}
                          onClick={() => handleMoveTestimonial(idx, 1)}
                          title="Pindah ke bawah"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          style={{ color: 'var(--status-danger)' }}
                          onClick={() => handleDeleteTestimonial(idx)}
                          title="Hapus ulasan"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Nama Klien</label>
                        <input
                          className="form-input"
                          value={item.author}
                          onChange={(e) =>
                            handleUpdateTestimonial(idx, { author: e.target.value })
                          }
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Acara / Lokasi Klien</label>
                        <input
                          className="form-input"
                          placeholder="mis. Bridal Client · Jakarta Selatan"
                          value={item.event}
                          onChange={(e) =>
                            handleUpdateTestimonial(idx, { event: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Isi Ulasan / Testimoni</label>
                      <textarea
                        className="form-textarea"
                        rows={3}
                        value={item.quote}
                        onChange={(e) =>
                          handleUpdateTestimonial(idx, { quote: e.target.value })
                        }
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* UNIFIED PROFILE, CERTIFICATIONS & STUDIO CONTACT EDITOR */}
      {section === 'profile' && (
        <>
          <div className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Profile &amp; Sertifikasi MUA</h2>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Tampil menyatu dengan Alamat &amp; Kontak di bagian bawah website (menu Profile).
                </p>
              </div>
            </div>
            <div className="panel-body">
              <div className="form-group">
                <label className="form-label">Foto Profil MUA (Opsional)</label>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: 12,
                    border: '1px solid var(--border-strong)',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-ivory)',
                    flexWrap: 'wrap',
                  }}
                >
                  {artistProfileDraft.image ? (
                    <img
                      src={artistProfileDraft.image}
                      alt={artistProfileDraft.name}
                      style={{
                        width: 68,
                        height: 82,
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-subtle)',
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 68,
                        height: 82,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px dashed var(--border-strong)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.68rem',
                        color: 'var(--text-muted)',
                        textAlign: 'center',
                        padding: 6,
                        flexShrink: 0,
                      }}
                    >
                      Belum ada foto
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <label
                      className="btn-outline btn-sm"
                      style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <Upload size={13} />
                      {artistProfileDraft.image ? 'Ganti Foto Profile' : 'Upload Foto Profile'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const dataUrl = await compressFileToDataUrl(file, 160_000, 840);
                            updateArtistProfile({ image: dataUrl });
                          } finally {
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {artistProfileDraft.image && (
                      <button
                        type="button"
                        className="btn-outline btn-sm"
                        style={{ color: 'var(--status-danger)' }}
                        onClick={() => updateArtistProfile({ image: '' })}
                      >
                        Hapus Foto
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Nama Lengkap / Artist</label>
                  <input
                    className="form-input"
                    value={artistProfileDraft.name}
                    onChange={(e) => updateArtistProfile({ name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Titel / Sertifikasi</label>
                  <input
                    className="form-input"
                    placeholder="mis. Professional · Certified Makeup Artist"
                    value={artistProfileDraft.role}
                    onChange={(e) => updateArtistProfile({ role: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Paragraf Bio 1</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={artistProfileDraft.bio1}
                  onChange={(e) => updateArtistProfile({ bio1: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Paragraf Bio 2 (Opsional)</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={artistProfileDraft.bio2}
                  onChange={(e) => updateArtistProfile({ bio2: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Sertifikasi &amp; Keunggulan (pisahkan dengan koma)</label>
                <input
                  className="form-input"
                  placeholder="Certified Professional MUA, Bridal & Editorial Specialist"
                  value={profileCredsText}
                  onChange={(e) => setProfileCredsText(e.target.value)}
                />
              </div>

              {/* Compact Certificates Upload Area */}
              <div
                className="form-group"
                style={{
                  marginBottom: 0,
                  paddingTop: 14,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginBottom: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <label className="form-label" style={{ marginBottom: 2 }}>
                      Area Sertifikat MUA (Maks. 6)
                    </label>
                    <p style={{ fontSize: '0.73rem', color: 'var(--text-muted)', margin: 0 }}>
                      Unggah foto sertifikat resmi agar tampil di area kecil menu Profile.
                    </p>
                  </div>
                  {(artistProfileDraft.certificates || []).length < 6 && (
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => {
                        const existing = artistProfileDraft.certificates || [];
                        updateArtistProfile({
                          certificates: [
                            ...existing,
                            {
                              id: `cert-${Date.now()}`,
                              title: 'Certified Professional Makeup Artist',
                              issuer: '',
                              image: '',
                            },
                          ],
                        });
                      }}
                    >
                      <Plus size={13} /> Tambah Sertifikat
                    </button>
                  )}
                </div>

                {(artistProfileDraft.certificates || []).length === 0 ? (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px dashed var(--border-strong)',
                      background: 'var(--bg-ivory)',
                      fontSize: '0.78rem',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Belum ada foto sertifikat yang diunggah. Klik &ldquo;Tambah Sertifikat&rdquo; untuk menambahkan.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(artistProfileDraft.certificates || []).map((cert, cIdx) => (
                      <div
                        key={cert.id}
                        style={{
                          padding: 12,
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-ivory)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            {cert.image ? (
                              <img
                                src={cert.image}
                                alt={cert.title || 'Sertifikat'}
                                style={{
                                  width: 68,
                                  height: 50,
                                  objectFit: 'cover',
                                  borderRadius: 6,
                                  border: '1px solid var(--border-subtle)',
                                  flexShrink: 0,
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: 68,
                                  height: 50,
                                  borderRadius: 6,
                                  border: '1px dashed var(--border-strong)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.62rem',
                                  color: 'var(--text-muted)',
                                  textAlign: 'center',
                                  padding: 4,
                                  flexShrink: 0,
                                }}
                              >
                                Foto
                              </div>
                            )}
                            <label
                              className="btn-outline btn-sm"
                              style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                            >
                              <Upload size={13} />
                              {cert.image ? 'Ganti Foto' : 'Upload Sertifikat'}
                              <input
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  try {
                                    const dataUrl = await compressFileToDataUrl(file, 75_000, 720);
                                    const list = [...(artistProfileDraft.certificates || [])];
                                    list[cIdx] = { ...list[cIdx], image: dataUrl };
                                    updateArtistProfile({ certificates: list });
                                  } finally {
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>
                          </div>
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            style={{ color: 'var(--status-danger)' }}
                            onClick={() => {
                              const list = (artistProfileDraft.certificates || []).filter(
                                (_, i) => i !== cIdx
                              );
                              updateArtistProfile({ certificates: list });
                            }}
                          >
                            <Trash2 size={13} /> Hapus
                          </button>
                        </div>

                        <div className="form-grid" style={{ gap: 10 }}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Nama Sertifikat</label>
                            <input
                              className="form-input"
                              placeholder="mis. Bridal Makeup Masterclass"
                              value={cert.title}
                              onChange={(e) => {
                                const list = [...(artistProfileDraft.certificates || [])];
                                list[cIdx] = { ...list[cIdx], title: e.target.value };
                                updateArtistProfile({ certificates: list });
                              }}
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Lembaga / Tahun</label>
                            <input
                              className="form-input"
                              placeholder="mis. BNSP / Academy · 2025"
                              value={cert.issuer}
                              onChange={(e) => {
                                const list = [...(artistProfileDraft.certificates || [])];
                                list[cIdx] = { ...list[cIdx], issuer: e.target.value };
                                updateArtistProfile({ certificates: list });
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Alamat Studio &amp; Informasi Kontak</h2>
            </div>
            <div className="panel-body">
              <div className="form-group">
                <label className="form-label">Deskripsi Singkat Studio</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={draft.footerDesc}
                  onChange={(e) => setDraft({ ...draft, footerDesc: e.target.value })}
                />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Alamat Studio (Klik → Google Maps)</label>
                  <input
                    className="form-input"
                    value={draft.footerAddress}
                    onChange={(e) => setDraft({ ...draft, footerAddress: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Jam Operasional (Klik → Reservasi)</label>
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
                  <label className="form-label">Threads Handle</label>
                  <input
                    className="form-input"
                    placeholder="@makeupartist.byagnayu"
                    value={draft.footerThreads || ''}
                    onChange={(e) => setDraft({ ...draft, footerThreads: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">No. HP / WhatsApp Perusahaan</label>
                  <input
                    className="form-input"
                    placeholder="mis. 0812-3456-7890"
                    value={draft.footerPhone || ''}
                    onChange={(e) => setDraft({ ...draft, footerPhone: e.target.value })}
                  />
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
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Teks Copyright</label>
                <input
                  className="form-input"
                  value={draft.footerCopyright}
                  onChange={(e) => setDraft({ ...draft, footerCopyright: e.target.value })}
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* LANGUAGE (ID / EN) CUSTOM EDITOR */}
      {section === 'language' && (
        <>
          <div className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Globe size={18} /> Pengaturan 2 Bahasa (Indonesia &amp; English)
                </h2>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Atur bahasa utama website, tombol pilihan bahasa di header, dan ubah teks kustom untuk Bahasa Indonesia maupun Bahasa Inggris.
                </p>
              </div>
            </div>
            <div className="panel-body">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Bahasa Default Website</label>
                  <select
                    className="form-select"
                    value={i18nDraft.defaultLang}
                    onChange={(e) =>
                      updateI18nConfig({
                        defaultLang: e.target.value === 'en' ? 'en' : 'id',
                      })
                    }
                  >
                    <option value="id">Indonesia (ID)</option>
                    <option value="en">English (EN)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Tombol Ganti Bahasa (ID / EN)</label>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      border: '1px solid var(--border-strong)',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-ivory)',
                      cursor: 'pointer',
                      fontSize: '0.84rem',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={i18nDraft.showSwitcher !== false}
                      onChange={(e) =>
                        updateI18nConfig({ showSwitcher: e.target.checked })
                      }
                    />
                    <span>Tampilkan tombol ID / EN di pojok kanan atas website</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header" style={{ flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2 className="panel-title">Custom Teks Website per Bahasa</h2>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Kosongkan kolom jika ingin menggunakan teks bawaan otomatis.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`filter-btn ${editLangTab === 'id' ? 'active' : ''}`}
                  onClick={() => setEditLangTab('id')}
                >
                  Indonesia (ID)
                </button>
                <button
                  type="button"
                  className={`filter-btn ${editLangTab === 'en' ? 'active' : ''}`}
                  onClick={() => setEditLangTab('en')}
                >
                  English (EN)
                </button>
              </div>
            </div>
            <div className="panel-body">
              {(() => {
                const cur = (editLangTab === 'en' ? i18nDraft.en : i18nDraft.id) || {};
                const isEn = editLangTab === 'en';
                const setF = (key: keyof WebsiteLangOverrides) => (
                  e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
                ) => updateLangOverride(editLangTab, key, e.target.value);

                return (
                  <>
                    <div
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        color: 'var(--text-muted)',
                        marginBottom: 10,
                      }}
                    >
                      1. Menu Navigasi Atas &amp; Tombol Hero ({isEn ? 'English' : 'Indonesia'})
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Menu Portofolio</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Portfolio' : 'Portofolio'}
                          value={cur.navPortfolio || ''}
                          onChange={setF('navPortfolio')}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Menu Pro Kit</label>
                        <input
                          className="form-input"
                          placeholder="Pro Kit"
                          value={cur.navProKit || ''}
                          onChange={setF('navProKit')}
                        />
                      </div>
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Menu Layanan</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Services' : 'Layanan'}
                          value={cur.navServices || ''}
                          onChange={setF('navServices')}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Menu Testimoni</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Reviews' : 'Testimoni'}
                          value={cur.navReviews || ''}
                          onChange={setF('navReviews')}
                        />
                      </div>
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Menu Profile</label>
                        <input
                          className="form-input"
                          placeholder="Profile"
                          value={cur.navProfile || ''}
                          onChange={setF('navProfile')}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Tombol Reservasi Hero</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Check Availability & Book' : 'Cek Jadwal & Reservasi'}
                          value={cur.heroCta || ''}
                          onChange={setF('heroCta')}
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        color: 'var(--text-muted)',
                        margin: '16px 0 10px',
                        paddingTop: 14,
                        borderTop: '1px solid var(--border-subtle)',
                      }}
                    >
                      2. Hero &amp; Pro Kit ({isEn ? 'English' : 'Indonesia'})
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Headline Awal Hero</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Timeless beauty, ' : draft.heroTitleStart}
                          value={cur.heroTitleStart || ''}
                          onChange={setF('heroTitleStart')}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Kata Aksen Hero</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'perfected' : draft.heroTitleAccent}
                          value={cur.heroTitleAccent || ''}
                          onChange={setF('heroTitleAccent')}
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Headline Akhir Hero</label>
                      <input
                        className="form-input"
                        placeholder={isEn ? ' for your most memorable day.' : draft.heroTitleEnd}
                        value={cur.heroTitleEnd || ''}
                        onChange={setF('heroTitleEnd')}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Deskripsi Hero</label>
                      <textarea
                        className="form-textarea"
                        rows={2}
                        placeholder={isEn ? 'Editorial makeup artistry...' : draft.heroDesc}
                        value={cur.heroDesc || ''}
                        onChange={setF('heroDesc')}
                      />
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Judul Pro Kit</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Healthy, radiant skin...' : draft.kitTitle}
                          value={cur.kitTitle || ''}
                          onChange={setF('kitTitle')}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Eyebrow Pro Kit</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'World-Class Standard' : draft.kitEyebrow}
                          value={cur.kitEyebrow || ''}
                          onChange={setF('kitEyebrow')}
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Narasi Pro Kit 1</label>
                      <textarea
                        className="form-textarea"
                        rows={2}
                        value={cur.kitDesc1 || ''}
                        onChange={setF('kitDesc1')}
                      />
                    </div>

                    <div
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        color: 'var(--text-muted)',
                        margin: '16px 0 10px',
                        paddingTop: 14,
                        borderTop: '1px solid var(--border-subtle)',
                      }}
                    >
                      3. Judul Portofolio, Layanan, Testimoni &amp; Profile ({isEn ? 'English' : 'Indonesia'})
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Judul Portofolio</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Selected Portfolio' : 'Portofolio Pilihan'}
                          value={cur.portfolioTitle || ''}
                          onChange={setF('portfolioTitle')}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Judul Layanan &amp; Paket</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Services & Packages' : 'Layanan & Paket'}
                          value={cur.servicesTitle || ''}
                          onChange={setF('servicesTitle')}
                        />
                      </div>
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Tombol Reservasi Paket</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Book This Package' : 'Reservasi Paket Ini'}
                          value={cur.bookPackageCta || ''}
                          onChange={setF('bookPackageCta')}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Judul Testimoni</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Trusted by Our Clients' : 'Kepercayaan Klien Kami'}
                          value={cur.testimonialsTitle || ''}
                          onChange={setF('testimonialsTitle')}
                        />
                      </div>
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Judul Bagian Profile</label>
                        <input
                          className="form-input"
                          placeholder="Profile"
                          value={cur.profileTitle || ''}
                          onChange={setF('profileTitle')}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Judul Area Sertifikat</label>
                        <input
                          className="form-input"
                          placeholder={isEn ? 'Certificates' : 'Sertifikat'}
                          value={cur.certificatesHeading || ''}
                          onChange={setF('certificatesHeading')}
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Bio Artist Paragraf 1 ({isEn ? 'EN' : 'ID'})</label>
                      <textarea
                        className="form-textarea"
                        rows={2}
                        placeholder={artistProfileDraft.bio1}
                        value={cur.artistBio1 || ''}
                        onChange={setF('artistBio1')}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Bio Artist Paragraf 2 ({isEn ? 'EN' : 'ID'})</label>
                      <textarea
                        className="form-textarea"
                        rows={2}
                        placeholder={artistProfileDraft.bio2}
                        value={cur.artistBio2 || ''}
                        onChange={setF('artistBio2')}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Deskripsi Singkat Studio ({isEn ? 'EN' : 'ID'})</label>
                      <textarea
                        className="form-textarea"
                        rows={2}
                        placeholder={draft.footerDesc}
                        value={cur.footerDesc || ''}
                        onChange={setF('footerDesc')}
                      />
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </>
      )}

      {/* BACKGROUND MUSIC & SONG SWITCHER */}
      {section === 'music' && (
        <div className="panel">
          <div className="panel-header" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Music size={18} /> Musik Latar &amp; Ganti Lagu Website
              </h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Pilih instrumen musik bawaan atau ganti dengan lagu pilihan Anda sendiri. Klik &ldquo;Tes Lagu&rdquo; untuk mendengarkan langsung.
              </p>
            </div>
            <button
              type="button"
              className={previewPlaying ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}
              onClick={() => void handleToggleMusicPreview()}
            >
              {previewPlaying ? <Square size={13} /> : <Play size={13} />}
              {previewPlaying ? 'Hentikan Tes' : 'Tes Lagu'}
            </button>
          </div>
          <div className="panel-body">
            {musicPreviewError && (
              <div
                role="alert"
                style={{
                  marginBottom: 14,
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: '#faf2f2',
                  border: '1px solid #e0c1c1',
                  color: '#8c2f2f',
                  fontSize: '0.8rem',
                }}
              >
                {musicPreviewError}
              </div>
            )}
            <div className="form-grid" style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '12px 14px',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-ivory)',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={musicDraft.enabled}
                  onChange={(e) => updateMusicConfig({ enabled: e.target.checked })}
                />
                <span>
                  {adminLang === 'en'
                    ? 'Enable background music on Website & Studio Admin'
                    : 'Aktifkan musik latar di Website Publik & Studio Admin'}
                </span>
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '12px 14px',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-ivory)',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={musicDraft.autoplay}
                  disabled={!musicDraft.enabled}
                  onChange={(e) => updateMusicConfig({ autoplay: e.target.checked })}
                />
                <span>Putar otomatis saat pengunjung membuka website</span>
              </label>
            </div>

            <div className="form-group">
              <label
                className="form-label"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Volume2 size={13} /> Volume Musik
                </span>
                <span>{Math.round((musicDraft.volume || 0.7) * 100)}%</span>
              </label>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={Math.round((musicDraft.volume || 0.7) * 100)}
                onChange={(e) =>
                  updateMusicConfig({ volume: Number(e.target.value) / 100 })
                }
                style={{ width: '100%', accentColor: '#141414' }}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Pilih Lagu / Instrumen</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                {MUSIC_PRESETS.map((preset) => {
                  const selected = musicDraft.preset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateMusicConfig({ preset: preset.id as MusicPresetId })}
                      style={{
                        textAlign: 'left',
                        padding: '13px 14px',
                        borderRadius: 'var(--radius-sm)',
                        border: selected ? '1.5px solid #141414' : '1px solid var(--border-subtle)',
                        background: selected ? '#141414' : 'var(--bg-ivory)',
                        color: selected ? '#ffffff' : 'var(--text-primary)',
                        cursor: 'pointer',
                        transition: 'all 0.18s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                        <strong style={{ fontSize: '0.84rem' }}>{preset.name}</strong>
                        {selected && <Check size={14} />}
                      </div>
                      <div
                        style={{
                          fontSize: '0.68rem',
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          opacity: selected ? 0.72 : 0.6,
                          marginBottom: 5,
                        }}
                      >
                        {preset.mood}
                      </div>
                      <div
                        style={{
                          fontSize: '0.74rem',
                          lineHeight: 1.45,
                          opacity: selected ? 0.85 : 0.72,
                        }}
                      >
                        {preset.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {musicDraft.preset === 'custom-audio' && (() => {
              const ytId = extractYouTubeVideoId(musicDraft.customAudioUrl || '');
              return (
                <div
                  style={{
                    padding: 16,
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-ivory)',
                    marginTop: 12,
                  }}
                >
                  <div className="form-group">
                    <label className="form-label">
                      {adminLang === 'en' ? 'Track Title (Optional)' : 'Nama Lagu (Opsional)'}
                    </label>
                    <input
                      className="form-input"
                      placeholder={
                        adminLang === 'en'
                          ? 'e.g. Soft Bridal Piano Instrumental'
                          : 'mis. Piano Bridal Instrumental'
                      }
                      value={musicDraft.customTrackName || ''}
                      onChange={(e) =>
                        updateMusicConfig({ customTrackName: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label">
                      {adminLang === 'en' ? 'YouTube Link' : 'Link YouTube'}
                    </label>
                    <input
                      className="form-input"
                      placeholder="https://www.youtube.com/watch?v=... atau https://youtu.be/..."
                      value={
                        (musicDraft.customAudioUrl || '').startsWith('data:')
                          ? ''
                          : musicDraft.customAudioUrl || ''
                      }
                      onChange={(e) => {
                        updateMusicConfig({ customAudioUrl: e.target.value });
                      }}
                    />
                    <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 6 }}>
                      {adminLang === 'en'
                        ? 'Paste any public YouTube video link (youtube.com/watch?v=..., youtu.be/..., or YouTube Music). Click "Tes Lagu" above to preview immediately.'
                        : 'Cukup tempel link YouTube publik (youtube.com/watch?v=..., youtu.be/..., atau YouTube Music). Klik "Tes Lagu" di atas untuk langsung memutar.'}
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {ytId && (
                      <span className="badge badge-ok">
                        <Check size={12} />{' '}
                        {adminLang === 'en'
                          ? `YouTube ready (ID: ${ytId})`
                          : `Link YouTube siap diputar (ID: ${ytId})`}
                      </span>
                    )}
                    {musicDraft.customAudioUrl && !ytId && (
                      <span className="badge badge-warn">
                        {adminLang === 'en'
                          ? 'Enter a valid YouTube link'
                          : 'Masukkan link YouTube yang valid'}
                      </span>
                    )}
                    {musicDraft.customAudioUrl && (
                      <button
                        type="button"
                        className="btn-outline btn-sm"
                        style={{ color: 'var(--status-danger)' }}
                        onClick={() => {
                          updateMusicConfig({ customAudioUrl: '', customTrackName: '' });
                        }}
                      >
                        <Trash2 size={13} />{' '}
                        {adminLang === 'en' ? 'Clear Link' : 'Hapus Link'}
                      </button>
                    )}
                  </div>

                  {ytId && (
                    <div
                      style={{
                        marginTop: 12,
                        borderRadius: 'var(--radius-sm)',
                        overflow: 'hidden',
                        border: '1px solid var(--border-subtle)',
                        background: '#111111',
                      }}
                    >
                      <iframe
                        width="100%"
                        height="168"
                        referrerPolicy="strict-origin-when-cross-origin"
                        src={`https://www.youtube.com/embed/${encodeURIComponent(ytId)}?rel=0&modestbranding=1&playsinline=1`}
                        title="YouTube Music Preview"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        style={{ display: 'block', border: 0 }}
                      />
                    </div>
                  )}
                </div>
              );
            })()}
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
