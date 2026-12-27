import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_PRINT_SETTINGS,
  type FinanceReportPrintSettings,
  type InvoicePrintSettings,
  type PrintSettings,
} from '../data/studioData';

interface PrintSettingsPanelProps {
  value?: PrintSettings;
  onChange: (next: PrintSettings) => void;
}

export const PrintSettingsPanel: React.FC<PrintSettingsPanelProps> = ({
  value,
  onChange,
}) => {
  const [subTab, setSubTab] = useState<'invoice' | 'finance'>('invoice');

  const merged: PrintSettings = {
    invoice: { ...DEFAULT_PRINT_SETTINGS.invoice, ...(value?.invoice || {}) },
    finance: { ...DEFAULT_PRINT_SETTINGS.finance, ...(value?.finance || {}) },
  };

  const updateInvoice = (patch: Partial<InvoicePrintSettings>) => {
    onChange({
      ...merged,
      invoice: { ...merged.invoice, ...patch },
    });
  };

  const updateFinance = (patch: Partial<FinanceReportPrintSettings>) => {
    onChange({
      ...merged,
      finance: { ...merged.finance, ...patch },
    });
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Pengaturan Format Cetak &amp; PDF</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            Ubah teks, rekening transfer, syarat &amp; ketentuan, dan isi laporan sesuai kebutuhan Anda.
            Klik <strong>Simpan Perubahan</strong> di atas untuk menyimpan.
          </p>
        </div>
        <div className="portfolio-filters">
          <button
            type="button"
            className={`filter-btn ${subTab === 'invoice' ? 'active' : ''}`}
            onClick={() => setSubTab('invoice')}
          >
            Invoice
          </button>
          <button
            type="button"
            className={`filter-btn ${subTab === 'finance' ? 'active' : ''}`}
            onClick={() => setSubTab('finance')}
          >
            Laporan Keuangan
          </button>
        </div>
      </div>

      <div className="panel-body">
        {subTab === 'invoice' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Judul Dokumen</label>
                <input
                  className="form-input"
                  value={merged.invoice.docTitle}
                  onChange={(e) => updateInvoice({ docTitle: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Tagline Studio (di bawah Nama Brand)</label>
                <input
                  className="form-input"
                  value={merged.invoice.studioTagline}
                  onChange={(e) => updateInvoice({ studioTagline: e.target.value })}
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Label Status Lunas</label>
                <input
                  className="form-input"
                  value={merged.invoice.paidLabel}
                  onChange={(e) => updateInvoice({ paidLabel: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Label Status Belum Lunas</label>
                <input
                  className="form-input"
                  value={merged.invoice.unpaidLabel}
                  onChange={(e) => updateInvoice({ unpaidLabel: e.target.value })}
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Label Blok Klien</label>
                <input
                  className="form-input"
                  value={merged.invoice.billedToLabel}
                  onChange={(e) => updateInvoice({ billedToLabel: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Label Blok Jadwal &amp; Booking ID</label>
                <input
                  className="form-input"
                  value={merged.invoice.scheduleLabel}
                  onChange={(e) => updateInvoice({ scheduleLabel: e.target.value })}
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Judul Kolom Layanan</label>
                <input
                  className="form-input"
                  value={merged.invoice.serviceColLabel}
                  onChange={(e) => updateInvoice({ serviceColLabel: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Judul Kolom Nominal</label>
                <input
                  className="form-input"
                  value={merged.invoice.amountColLabel}
                  onChange={(e) => updateInvoice({ amountColLabel: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Judul Metode Pembayaran</label>
              <input
                className="form-input"
                value={merged.invoice.paymentMethodTitle}
                onChange={(e) => updateInvoice({ paymentMethodTitle: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Detail Rekening Transfer</label>
              <input
                className="form-input"
                value={merged.invoice.paymentMethodText}
                onChange={(e) => updateInvoice({ paymentMethodText: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Judul Syarat &amp; Ketentuan</label>
              <input
                className="form-input"
                value={merged.invoice.termsTitle}
                onChange={(e) => updateInvoice({ termsTitle: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Isi Syarat &amp; Ketentuan (1 baris = 1 poin)
              </label>
              <textarea
                className="form-textarea"
                rows={4}
                value={merged.invoice.termsLines.join('\n')}
                onChange={(e) =>
                  updateInvoice({
                    termsLines: e.target.value.split('\n'),
                  })
                }
              />
            </div>

            <div className="form-group">
              <label className="form-label">Catatan Penutup (Footer Invoice)</label>
              <input
                className="form-input"
                value={merged.invoice.footerNote}
                onChange={(e) => updateInvoice({ footerNote: e.target.value })}
              />
            </div>

            <div>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() =>
                  onChange({
                    ...merged,
                    invoice: { ...DEFAULT_PRINT_SETTINGS.invoice },
                  })
                }
              >
                <RotateCcw size={13} /> Reset Format Invoice ke Default
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">
                Judul Awal Laporan (otomatis diikuti Mingguan / Bulanan / Tahunan)
              </label>
              <input
                className="form-input"
                value={merged.finance.reportTitlePrefix}
                onChange={(e) =>
                  updateFinance({ reportTitlePrefix: e.target.value })
                }
              />
            </div>

            <div
              style={{
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                background: 'var(--bg-ivory)',
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                Bagian yang ditampilkan di PDF Laporan Keuangan
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={merged.finance.showChart}
                  onChange={(e) => updateFinance({ showChart: e.target.checked })}
                />
                Grafik Lingkaran (Donut Chart) Pemasukan vs Pengeluaran
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={merged.finance.showCategoryBreakdown}
                  onChange={(e) =>
                    updateFinance({ showCategoryBreakdown: e.target.checked })
                  }
                />
                Ringkasan Pengeluaran Terbesar per Kategori
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={merged.finance.showReceivables}
                  onChange={(e) => updateFinance({ showReceivables: e.target.checked })}
                />
                Daftar Piutang Klien Berjalan
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={merged.finance.showSignature}
                  onChange={(e) => updateFinance({ showSignature: e.target.checked })}
                />
                Blok Tanda Tangan di Akhir Laporan
              </label>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Keterangan Tanda Tangan</label>
                <input
                  className="form-input"
                  value={merged.finance.signatureTitle}
                  onChange={(e) => updateFinance({ signatureTitle: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Nama Penandatangan (kosong = Nama Brand)
                </label>
                <input
                  className="form-input"
                  placeholder="mis. I Gusti Agung Ayu Iswara"
                  value={merged.finance.signatureName}
                  onChange={(e) => updateFinance({ signatureName: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Catatan Kaki Laporan (opsional)</label>
              <textarea
                className="form-textarea"
                rows={2}
                placeholder="mis. Dokumen ini dibuat secara otomatis oleh sistem pembukuan studio."
                value={merged.finance.footerNote}
                onChange={(e) => updateFinance({ footerNote: e.target.value })}
              />
            </div>

            <div>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() =>
                  onChange({
                    ...merged,
                    finance: { ...DEFAULT_PRINT_SETTINGS.finance },
                  })
                }
              >
                <RotateCcw size={13} /> Reset Format Laporan ke Default
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
