import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Link2,
  MessageCircle,
  Settings,
} from 'lucide-react';
import type { SiteContent } from '../data/studioData';
import type { AdminLang } from '../utils/adminI18n';
import {
  buildBilingualWhatsAppGreeting,
  downloadBilingualPricelistPdf,
} from '../utils/pricelistPdf';

interface WhatsAppAutoReplyPanelProps {
  adminLang?: AdminLang;
  siteContent: SiteContent;
}

const WA_GREETING_STORAGE_KEY = 'byagnayu_wa_greeting_v2';
const PUBLIC_BASE_URL = 'https://makeupartist-byagnayu.cloud.run';

export const WhatsAppAutoReplyPanel: React.FC<WhatsAppAutoReplyPanelProps> = ({
  adminLang = 'id',
  siteContent,
}) => {
  const isEn = adminLang === 'en';
  const defaultGreeting = buildBilingualWhatsAppGreeting(siteContent, PUBLIC_BASE_URL);

  const [greetingText, setGreetingText] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(WA_GREETING_STORAGE_KEY);
      return saved && saved.trim() ? saved : defaultGreeting;
    } catch {
      return defaultGreeting;
    }
  });
  const [copiedGreeting, setCopiedGreeting] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Meta WhatsApp Cloud API optional full-auto webhook config
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [apiConfigured, setApiConfigured] = useState(false);
  const [apiEnabled, setApiEnabled] = useState(true);
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [verifyToken, setVerifyToken] = useState('byagnayu-wa-verify');
  const [webhookUrl, setWebhookUrl] = useState(`${PUBLIC_BASE_URL}/api/whatsapp/webhook`);
  const [pricelistPdfUrl, setPricelistPdfUrl] = useState(`${PUBLIC_BASE_URL}/api/pricelist.pdf`);
  const [savingApi, setSavingApi] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Sync latest packages & brand info to server so /api/pricelist.pdf is always up to date
  useEffect(() => {
    fetch('/api/whatsapp/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setApiConfigured(Boolean(d.configured));
        if (typeof d.enabled === 'boolean') setApiEnabled(d.enabled);
        if (d.verifyToken) setVerifyToken(d.verifyToken);
        if (d.webhookUrl) setWebhookUrl(d.webhookUrl);
        if (d.pricelistPdfUrl) setPricelistPdfUrl(d.pricelistPdfUrl);
      })
      .catch(() => {});

    fetch('/api/whatsapp/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brandName: siteContent.brandName,
        footerPhone: siteContent.footerPhone || '',
        footerInstagram: siteContent.footerInstagram || '',
        footerThreads: siteContent.footerThreads || '',
        footerEmail: siteContent.footerEmail || '',
        packages: siteContent.packages,
      }),
    }).catch(() => {});
  }, [
    siteContent.brandName,
    siteContent.footerPhone,
    siteContent.footerInstagram,
    siteContent.footerThreads,
    siteContent.footerEmail,
    siteContent.packages,
  ]);

  const handleCopyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    if (key === 'greeting') {
      setCopiedGreeting(true);
      setTimeout(() => setCopiedGreeting(false), 2200);
    } else {
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const handleSaveGreeting = () => {
    try {
      localStorage.setItem(WA_GREETING_STORAGE_KEY, greetingText);
    } catch {
      // ignore
    }
    fetch('/api/whatsapp/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customGreeting: greetingText }),
    }).catch(() => {});
    setNotice({
      ok: true,
      text: isEn
        ? 'Bilingual greeting message saved.'
        : 'Template pesan otomatis 2 bahasa berhasil disimpan.',
    });
  };

  const handleResetGreeting = () => {
    const fresh = buildBilingualWhatsAppGreeting(siteContent, PUBLIC_BASE_URL);
    setGreetingText(fresh);
    try {
      localStorage.removeItem(WA_GREETING_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadBilingualPricelistPdf(siteContent, PUBLIC_BASE_URL);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSaveCloudApi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingApi(true);
    setNotice(null);
    try {
      const res = await fetch('/api/whatsapp/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: apiEnabled,
          phoneNumberId: phoneNumberId.trim(),
          accessToken: accessToken.trim(),
          verifyToken: verifyToken.trim(),
          customGreeting: greetingText.trim(),
          brandName: siteContent.brandName,
          footerPhone: siteContent.footerPhone || '',
          footerInstagram: siteContent.footerInstagram || '',
          footerThreads: siteContent.footerThreads || '',
          footerEmail: siteContent.footerEmail || '',
          packages: siteContent.packages,
        }),
      });
      const data = await res.json();
      if (data?.ok) {
        setApiConfigured(Boolean(data.configured));
        setNotice({
          ok: true,
          text: isEn
            ? 'WhatsApp Cloud API auto-reply settings saved.'
            : 'Pengaturan Webhook Auto-Reply WhatsApp Cloud API tersimpan.',
        });
      } else {
        setNotice({
          ok: false,
          text: data?.error || (isEn ? 'Failed to save settings.' : 'Gagal menyimpan pengaturan.'),
        });
      }
    } catch {
      setNotice({
        ok: false,
        text: isEn ? 'Unable to reach server.' : 'Gagal terhubung ke server.',
      });
    } finally {
      setSavingApi(false);
    }
  };

  return (
    <section className="panel work-section-panel">
      <div className="panel-header work-panel-header">
        <div>
          <h2 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageCircle size={16} />
            {isEn ? 'WhatsApp Auto-Reply (ID & EN)' : 'Pesan Otomatis WhatsApp (ID & EN)'}
          </h2>
          <p className="work-panel-sub">
            {isEn
              ? 'Automatic bilingual reply with Website link, Direct Reservation link & Service Packages PDF.'
              : 'Balasan otomatis 2 bahasa berisi Link Website, Link Reservasi Langsung, dan PDF Paket Layanan.'}
          </p>
        </div>

        <div className="work-header-controls">
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
          >
            <Download size={14} />
            {downloadingPdf
              ? isEn
                ? 'Creating PDF...'
                : 'Membuat PDF...'
              : isEn
              ? 'Download PDF (ID & EN)'
              : 'Unduh PDF (ID & EN)'}
          </button>
          <a
            href={pricelistPdfUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-outline btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <FileText size={14} />
            {isEn ? 'Open Live PDF' : 'Buka Link PDF'}
          </a>
        </div>
      </div>

      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {notice && (
          <div className={`drive-alert ${notice.ok ? 'success' : 'error'}`}>
            <span>{notice.text}</span>
          </div>
        )}

        {/* Quick Links Summary */}
        <div className="work-composer-card" style={{ marginBottom: 0 }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#111', marginBottom: 10 }}>
            {isEn ? 'Automatic Links Included in Reply' : 'Link Otomatis yang Tersedia'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              { key: 'web', label: 'Website', value: PUBLIC_BASE_URL },
              {
                key: 'res',
                label: isEn ? 'Direct Reservation' : 'Link Reservasi Langsung',
                value: `${PUBLIC_BASE_URL}/?reserve=1`,
              },
              {
                key: 'pdf',
                label: isEn ? 'Packages PDF (ID & EN)' : 'PDF Paket Layanan (ID & EN)',
                value: pricelistPdfUrl,
              },
            ].map((item) => (
              <div
                key={item.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  padding: '8px 10px',
                  background: '#ffffff',
                  border: '1px solid #e6e6e6',
                  borderRadius: 6,
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#666' }}>
                    {item.label}
                  </div>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      color: '#111',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.value}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => handleCopyText(item.value, item.key)}
                  >
                    {copiedField === item.key ? <Check size={12} /> : <Copy size={12} />}
                    {copiedField === item.key
                      ? isEn
                        ? 'Copied'
                        : 'Tersalin'
                      : isEn
                      ? 'Copy'
                      : 'Salin'}
                  </button>
                  <a
                    href={item.value}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-outline btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Option 1: Ready-to-Use Greeting Message for WhatsApp Business App */}
        <div className="work-composer-card" style={{ marginBottom: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              marginBottom: 8,
            }}
          >
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#111' }}>
                {isEn
                  ? '1. WhatsApp Business Greeting Message (Ready Now)'
                  : '1. Pesan Salam WhatsApp Business (Langsung Pakai di HP)'}
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#666' }}>
                {isEn
                  ? 'Copy and paste into WhatsApp Business → Business Tools → Greeting Message.'
                  : 'Salin lalu tempel di WhatsApp Business → Fitur Bisnis → Pesan Salam agar otomatis terkirim setiap ada chat masuk.'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={handleResetGreeting}
              >
                {isEn ? 'Reset Default' : 'Reset Default'}
              </button>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={handleSaveGreeting}
              >
                <Check size={13} />
                {isEn ? 'Save' : 'Simpan'}
              </button>
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => handleCopyText(greetingText, 'greeting')}
              >
                {copiedGreeting ? <Check size={13} /> : <Copy size={13} />}
                {copiedGreeting
                  ? isEn
                    ? 'Copied!'
                    : 'Tersalin!'
                  : isEn
                  ? 'Copy Message'
                  : 'Salin Pesan'}
              </button>
            </div>
          </div>

          <textarea
            className="form-textarea"
            rows={11}
            value={greetingText}
            onChange={(e) => setGreetingText(e.target.value)}
            style={{ fontSize: '0.8rem', lineHeight: 1.55 }}
          />
        </div>

        {/* Option 2: Meta WhatsApp Cloud API Webhook (Full Auto + PDF Document Attachment) */}
        <div className="work-composer-card" style={{ marginBottom: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#111', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Link2 size={14} />
                {isEn
                  ? '2. Full Auto-Reply + PDF Attachment (Meta WhatsApp Cloud API)'
                  : '2. Balasan Otomatis Penuh + Lampiran PDF (Meta WhatsApp Cloud API)'}
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#666' }}>
                {isEn
                  ? 'Automatically sends both the bilingual greeting and the PDF file attachment to every new WhatsApp sender.'
                  : 'Mengirim otomatis teks 2 bahasa sekaligus file PDF Paket Layanan ke setiap pengirim chat baru via API resmi Meta.'}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className={`badge ${apiConfigured ? 'badge-ok' : 'badge-neutral'}`}>
                {apiConfigured
                  ? isEn
                    ? 'API Connected'
                    : 'API Terhubung'
                  : isEn
                  ? 'Optional Setup'
                  : 'Opsional'}
              </span>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => setShowApiConfig((v) => !v)}
              >
                <Settings size={13} />
                {showApiConfig
                  ? isEn
                    ? 'Hide'
                    : 'Tutup'
                  : isEn
                  ? 'Configure API'
                  : 'Atur API'}
              </button>
            </div>
          </div>

          {showApiConfig && (
            <form onSubmit={handleSaveCloudApi} style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="form-grid" style={{ gap: 10 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Webhook Callback URL</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input className="form-input" readOnly value={webhookUrl} />
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => handleCopyText(webhookUrl, 'webhook')}
                    >
                      {copiedField === 'webhook' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Verify Token</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="form-input"
                      value={verifyToken}
                      onChange={(e) => setVerifyToken(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => handleCopyText(verifyToken, 'verify')}
                    >
                      {copiedField === 'verify' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="form-grid" style={{ gap: 10 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">WhatsApp Phone Number ID</label>
                  <input
                    className="form-input"
                    placeholder="123456789012345"
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value)}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Meta WhatsApp Access Token</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="EAAG..."
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                  />
                </div>
              </div>

              <div className="work-composer-footer">
                <label className="work-checkbox-label">
                  <input
                    type="checkbox"
                    checked={apiEnabled}
                    onChange={(e) => setApiEnabled(e.target.checked)}
                  />
                  <span>
                    {isEn
                      ? 'Enable automatic WhatsApp reply + PDF attachment'
                      : 'Aktifkan balasan otomatis WhatsApp + lampiran PDF'}
                  </span>
                </label>

                <button type="submit" className="btn-primary btn-sm" disabled={savingApi}>
                  <Check size={13} />
                  {savingApi
                    ? isEn
                      ? 'Saving...'
                      : 'Menyimpan...'
                    : isEn
                    ? 'Save Webhook Settings'
                    : 'Simpan Pengaturan API'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
