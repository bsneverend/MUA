import React from 'react';
import { MoreVertical, Paperclip, Pencil, Trash2 } from 'lucide-react';
import {
  formatIDR,
  type AdminSectionLabel,
  type BookingItem,
  type ExpenseItem,
} from '../data/studioData';
import type { FinancePeriodMode } from '../utils/financeReportPdf';
import { FinanceDonutChart } from './FinanceDonutChart';

export interface LedgerEntryView {
  id: string;
  sourceId: string;
  date: string;
  type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
  receiptImage?: string;
  expenseRef?: ExpenseItem;
}

interface PeriodOption {
  key: string;
  label: string;
}

interface PeriodSummaryRow {
  key: string;
  label: string;
  income: number;
  expense: number;
  count: number;
}

interface ReceivableRow {
  booking: BookingItem;
  remaining: number;
}

interface FinanceTabProps {
  labels: AdminSectionLabel;
  financePeriod: FinancePeriodMode;
  onChangeFinancePeriod: (mode: FinancePeriodMode) => void;
  availablePeriodOptions: PeriodOption[];
  activePeriodKey: string;
  activePeriodLabel: string;
  onSelectPeriodKey: (key: string) => void;
  periodIncome: number;
  periodIncomeCount: number;
  periodExpense: number;
  periodExpenseCount: number;
  periodNet: number;
  periodMargin: number;
  totalRevenue: number;
  periodExpenseByCategory: Array<{ category: string; amount: number; pct: number }>;
  ledgerFilter: 'all' | 'income' | 'expense';
  onChangeLedgerFilter: (filter: 'all' | 'income' | 'expense') => void;
  filteredLedger: LedgerEntryView[];
  filteredLedgerIncome: number;
  filteredLedgerExpense: number;
  periodEntriesCount: number;
  periodSummaries: PeriodSummaryRow[];
  receivables: ReceivableRow[];
  totalReceivables: number;
  formatBookingCode: (b: BookingItem) => string;
  openMenuId: string | null;
  onToggleMenu: (id: string | null) => void;
  onEditExpense: (exp: ExpenseItem) => void;
  onDeleteExpense: (id: string) => void;
  onPreviewReceipt: (img: string) => void;
}

export const FinanceTab: React.FC<FinanceTabProps> = ({
  labels,
  financePeriod,
  onChangeFinancePeriod,
  availablePeriodOptions,
  activePeriodKey,
  activePeriodLabel,
  onSelectPeriodKey,
  periodIncome,
  periodIncomeCount,
  periodExpense,
  periodExpenseCount,
  periodNet,
  periodMargin,
  totalRevenue,
  periodExpenseByCategory,
  ledgerFilter,
  onChangeLedgerFilter,
  filteredLedger,
  filteredLedgerIncome,
  filteredLedgerExpense,
  periodEntriesCount,
  periodSummaries,
  receivables,
  totalReceivables,
  formatBookingCode,
  openMenuId,
  onToggleMenu,
  onEditExpense,
  onDeleteExpense,
  onPreviewReceipt,
}) => {
  const filteredNet = filteredLedgerIncome - filteredLedgerExpense;

  return (
    <>
      {/* 1. Period Control Bar */}
      <div className="finance-period-bar">
        <div className="portfolio-filters">
          {(
            [
              ['week', 'Mingguan'],
              ['month', 'Bulanan'],
              ['year', 'Tahunan'],
              ['all', 'Semua'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`filter-btn ${financePeriod === val ? 'active' : ''}`}
              onClick={() => onChangeFinancePeriod(val)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="finance-period-controls">
          {financePeriod !== 'all' && (
            <select
              className="form-select finance-period-select"
              aria-label="Pilih periode laporan keuangan"
              value={activePeriodKey}
              onChange={(e) => onSelectPeriodKey(e.target.value)}
            >
              {availablePeriodOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
            {periodEntriesCount} transaksi
          </span>
        </div>
      </div>

      {/* 2. Summary Total (Period-Synced) */}
      <div className="kpi-grid-4">
        <div className="kpi-card">
          <div className="kpi-label">{labels.card1Label}</div>
          <div className="kpi-value" style={{ color: '#2f6b47' }}>
            {formatIDR(periodIncome)}
          </div>
          <div className="kpi-hint">
            {periodIncomeCount} masuk · Booking {formatIDR(totalRevenue)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">{labels.card2Label}</div>
          <div className="kpi-value" style={{ color: '#111111' }}>
            {formatIDR(periodExpense)}
          </div>
          <div className="kpi-hint">
            {periodExpenseCount} keluar &amp; restock
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">{labels.card3Label}</div>
          <div
            className="kpi-value"
            style={{ color: periodNet >= 0 ? '#2f6b47' : '#8c2f2f' }}
          >
            {formatIDR(periodNet)}
          </div>
          <div className="kpi-hint">
            {periodIncome > 0 ? `Margin laba ${periodMargin}%` : 'Pemasukan − Pengeluaran'}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">{labels.card4Label}</div>
          <div
            className="kpi-value"
            style={{ color: totalReceivables > 0 ? '#7a5c36' : '#2f6b47' }}
          >
            {formatIDR(totalReceivables)}
          </div>
          <div className="kpi-hint">
            {receivables.length} booking belum lunas
          </div>
        </div>
      </div>

      {/* 3. Donut Chart (Period-Synced) */}
      <FinanceDonutChart
        income={periodIncome}
        expense={periodExpense}
        receivablesTotal={totalReceivables}
        periodLabel={activePeriodLabel}
        expenseByCategory={periodExpenseByCategory}
      />

      {/* 4. History Jurnal / Buku Besar (Standard Accounting Format) */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              History Jurnal ({filteredLedger.length})
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              Buku besar transaksi · {activePeriodLabel}
            </p>
          </div>
          <div className="portfolio-filters">
            {(
              [
                ['all', 'Semua'],
                ['income', 'Pemasukan'],
                ['expense', 'Pengeluaran'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`filter-btn ${ledgerFilter === val ? 'active' : ''}`}
                onClick={() => onChangeLedgerFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="desktop-only-table">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 108 }}>Tanggal</th>
                <th style={{ width: 112 }}>Ref / ID</th>
                <th>Keterangan &amp; Akun</th>
                <th style={{ textAlign: 'right', width: 142 }}>Masuk (Debit)</th>
                <th style={{ textAlign: 'right', width: 142 }}>Keluar (Kredit)</th>
                <th style={{ width: 56, textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredLedger.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: 'center',
                      padding: '28px 16px',
                      color: 'var(--text-muted)',
                      fontSize: '0.85rem',
                    }}
                  >
                    Belum ada transaksi jurnal pada periode {activePeriodLabel}.
                  </td>
                </tr>
              ) : (
                filteredLedger.map((row) => (
                  <tr key={row.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>{row.date}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                      {row.id.slice(0, 12)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                        {row.description}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                        <span className="badge badge-neutral">{row.category}</span>
                        {row.receiptImage && (
                          <button
                            type="button"
                            className="badge badge-gold"
                            style={{ cursor: 'pointer' }}
                            onClick={() => onPreviewReceipt(row.receiptImage!)}
                          >
                            <Paperclip size={11} /> Bukti
                          </button>
                        )}
                      </div>
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontWeight: row.type === 'income' ? 600 : 400,
                        color: row.type === 'income' ? '#2f6b47' : 'var(--text-muted)',
                      }}
                    >
                      {row.type === 'income' ? formatIDR(row.amount) : '—'}
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        fontWeight: row.type === 'expense' ? 600 : 400,
                        color: row.type === 'expense' ? '#111111' : 'var(--text-muted)',
                      }}
                    >
                      {row.type === 'expense' ? formatIDR(row.amount) : '—'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {row.expenseRef ? (
                        <div className="action-menu-wrap">
                          <button
                            type="button"
                            className={`action-trigger ${openMenuId === row.id ? 'open' : ''}`}
                            onClick={() => onToggleMenu(openMenuId === row.id ? null : row.id)}
                            aria-label="Menu aksi transaksi"
                          >
                            <MoreVertical size={16} />
                          </button>
                          {openMenuId === row.id && (
                            <div className="action-popover">
                              <button
                                type="button"
                                className="action-popover-item"
                                onClick={() => {
                                  onToggleMenu(null);
                                  onEditExpense(row.expenseRef!);
                                }}
                              >
                                <Pencil size={14} /> Edit
                              </button>
                              <button
                                type="button"
                                className="action-popover-item danger"
                                onClick={() => {
                                  onToggleMenu(null);
                                  if (window.confirm(`Hapus transaksi "${row.description}"?`)) {
                                    onDeleteExpense(row.sourceId);
                                  }
                                }}
                              >
                                <Trash2 size={14} /> Hapus
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          Auto
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="ledger-total-row">
                <td colSpan={3}>TOTAL ({filteredLedger.length} Transaksi)</td>
                <td style={{ textAlign: 'right', color: '#2f6b47', whiteSpace: 'nowrap' }}>
                  {formatIDR(filteredLedgerIncome)}
                </td>
                <td style={{ textAlign: 'right', color: '#111111', whiteSpace: 'nowrap' }}>
                  {formatIDR(filteredLedgerExpense)}
                </td>
                <td />
              </tr>
              <tr className={`ledger-net-row ${filteredNet < 0 ? 'loss' : ''}`}>
                <td colSpan={3}>LABA / RUGI BERSIH (DEBIT − KREDIT)</td>
                <td
                  colSpan={2}
                  style={{
                    textAlign: 'right',
                    color: filteredNet >= 0 ? '#2f6b47' : '#8c2f2f',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatIDR(filteredNet)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Mobile Unified Accounting Cards */}
        <div className="mobile-exp-list">
          {filteredLedger.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px 14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Belum ada transaksi jurnal pada periode {activePeriodLabel}.
            </div>
          ) : (
            filteredLedger.map((row) => (
              <div
                key={row.id}
                className="alert-item"
                style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {row.date}
                    </span>
                    <span className={`badge ${row.type === 'income' ? 'badge-ok' : 'badge-neutral'}`}>
                      {row.type === 'income' ? 'Debit / Masuk' : 'Kredit / Keluar'}
                    </span>
                    <span className="badge badge-neutral">{row.category}</span>
                  </div>
                  {row.expenseRef && (
                    <div className="action-menu-wrap">
                      <button
                        type="button"
                        className={`action-trigger ${openMenuId === row.id ? 'open' : ''}`}
                        style={{ width: 30, height: 30 }}
                        onClick={() => onToggleMenu(openMenuId === row.id ? null : row.id)}
                        aria-label="Menu aksi transaksi"
                      >
                        <MoreVertical size={15} />
                      </button>
                      {openMenuId === row.id && (
                        <div className="action-popover">
                          <button
                            type="button"
                            className="action-popover-item"
                            onClick={() => {
                              onToggleMenu(null);
                              onEditExpense(row.expenseRef!);
                            }}
                          >
                            <Pencil size={14} /> Edit
                          </button>
                          <button
                            type="button"
                            className="action-popover-item danger"
                            onClick={() => {
                              onToggleMenu(null);
                              if (window.confirm(`Hapus transaksi "${row.description}"?`)) {
                                onDeleteExpense(row.sourceId);
                              }
                            }}
                          >
                            <Trash2 size={14} /> Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <span style={{ fontSize: '0.84rem', color: 'var(--text-primary)', flex: 1, minWidth: 0 }}>
                    {row.description}
                    {row.receiptImage && (
                      <button
                        type="button"
                        className="badge badge-gold"
                        style={{ marginLeft: 6, cursor: 'pointer' }}
                        onClick={() => onPreviewReceipt(row.receiptImage!)}
                      >
                        <Paperclip size={10} /> Bukti
                      </button>
                    )}
                  </span>
                  <strong
                    style={{
                      fontSize: '0.86rem',
                      whiteSpace: 'nowrap',
                      color: row.type === 'income' ? '#2f6b47' : '#111111',
                    }}
                  >
                    {row.type === 'income' ? '+ ' : '− '}
                    {formatIDR(row.amount)}
                  </strong>
                </div>
              </div>
            ))
          )}

          <div className="mobile-ledger-totals">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Total Masuk (Debit)</span>
              <strong style={{ color: '#2f6b47' }}>{formatIDR(filteredLedgerIncome)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Total Keluar (Kredit)</span>
              <strong>{formatIDR(filteredLedgerExpense)}</strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: 6,
                fontWeight: 700,
              }}
            >
              <span>Laba / Rugi Bersih</span>
              <span style={{ color: filteredNet >= 0 ? '#2f6b47' : '#8c2f2f' }}>
                {formatIDR(filteredNet)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Clickable Period Summary Breakdown */}
      {periodSummaries.length > 0 && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Rekap per Periode</h2>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                Klik baris periode untuk langsung melihat grafik &amp; laporan periode tersebut
              </p>
            </div>
          </div>

          <div className="desktop-only-table">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Periode</th>
                  <th>Transaksi</th>
                  <th style={{ textAlign: 'right' }}>Pemasukan</th>
                  <th style={{ textAlign: 'right' }}>Pengeluaran</th>
                  <th style={{ textAlign: 'right' }}>Laba Bersih</th>
                  <th style={{ textAlign: 'right' }}>Margin</th>
                </tr>
              </thead>
              <tbody>
                {periodSummaries.map((p) => {
                  const net = p.income - p.expense;
                  const margin = p.income > 0 ? Math.round((net / p.income) * 100) : 0;
                  const isActive = p.key === activePeriodKey;
                  return (
                    <tr
                      key={p.key}
                      className={`period-row-clickable ${isActive ? 'period-row-active' : ''}`}
                      onClick={() => onSelectPeriodKey(p.key)}
                    >
                      <td style={{ fontWeight: 600 }}>{p.label}</td>
                      <td>{p.count} trx</td>
                      <td style={{ textAlign: 'right', color: '#2f6b47', fontWeight: 600 }}>
                        {formatIDR(p.income)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatIDR(p.expense)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          fontWeight: 700,
                          color: net >= 0 ? '#111111' : '#8c2f2f',
                        }}
                      >
                        {formatIDR(net)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span
                          className={`badge ${
                            margin >= 50 ? 'badge-ok' : margin >= 0 ? 'badge-gold' : 'badge-danger'
                          }`}
                        >
                          {p.income > 0 ? `${margin}%` : '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mobile-exp-list">
            {periodSummaries.map((p) => {
              const net = p.income - p.expense;
              const margin = p.income > 0 ? Math.round((net / p.income) * 100) : 0;
              const isActive = p.key === activePeriodKey;
              return (
                <div
                  key={p.key}
                  className="alert-item period-row-clickable"
                  style={{
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    gap: 6,
                    borderColor: isActive ? '#111111' : undefined,
                    background: isActive ? '#f5f5f5' : undefined,
                  }}
                  onClick={() => onSelectPeriodKey(p.key)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.86rem' }}>{p.label}</strong>
                    <span
                      className={`badge ${
                        margin >= 50 ? 'badge-ok' : margin >= 0 ? 'badge-gold' : 'badge-danger'
                      }`}
                    >
                      {p.income > 0 ? `Margin ${margin}%` : `${p.count} trx`}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                    <span style={{ color: '#2f6b47' }}>+ {formatIDR(p.income)}</span>
                    <span>− {formatIDR(p.expense)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', borderTop: '1px solid var(--border-subtle)', paddingTop: 5 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Laba Bersih</span>
                    <strong style={{ color: net >= 0 ? '#111111' : '#8c2f2f' }}>
                      {formatIDR(net)}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. Daftar Piutang Klien (Accounts Receivable) */}
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">{labels.panelTitle} ({receivables.length})</h2>
          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#7a5c36' }}>
            Total Sisa: {formatIDR(totalReceivables)}
          </span>
        </div>
        <div className="desktop-only-table">
          <table className="data-table">
            <thead>
              <tr>
                <th>No. Booking &amp; Klien</th>
                <th>Paket &amp; Acara</th>
                <th style={{ textAlign: 'right' }}>Total Booking</th>
                <th style={{ textAlign: 'right' }}>Diterima</th>
                <th style={{ textAlign: 'right' }}>Sisa Piutang</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {receivables.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: 'center',
                      padding: '24px 16px',
                      color: 'var(--text-muted)',
                      fontSize: '0.85rem',
                    }}
                  >
                    Tidak ada piutang. Semua booking sudah lunas.
                  </td>
                </tr>
              ) : (
                receivables.map(({ booking: b, remaining }) => (
                  <tr key={b.id}>
                    <td>
                      <div style={{ fontSize: '0.69rem', fontWeight: 700, color: '#7a5c36' }}>
                        {formatBookingCode(b)}
                      </div>
                      <div style={{ fontWeight: 600 }}>{b.clientName}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{b.service}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Acara: {b.eventDate}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>{formatIDR(b.totalPrice)}</td>
                    <td style={{ textAlign: 'right', color: '#2f6b47' }}>
                      {formatIDR(b.dpPaid)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: '#7a5c36' }}>
                      {formatIDR(remaining)}
                    </td>
                    <td>
                      <span className={`badge ${b.dpPaid > 0 ? 'badge-gold' : 'badge-warn'}`}>
                        {b.dpPaid > 0 ? 'Menunggu Pelunasan' : 'Belum DP'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mobile-inv-list">
          {receivables.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '18px 14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Tidak ada piutang. Semua booking sudah lunas.
            </div>
          ) : (
            receivables.map(({ booking: b, remaining }) => (
              <div key={b.id} className="inv-card">
                <div className="inv-card-top">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#7a5c36' }}>
                      {formatBookingCode(b)}
                    </div>
                    <strong style={{ fontSize: '0.92rem' }}>{b.clientName}</strong>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {b.service} · {b.eventDate}
                    </div>
                  </div>
                  <span className={`badge ${b.dpPaid > 0 ? 'badge-gold' : 'badge-warn'}`}>
                    {b.dpPaid > 0 ? 'Sisa' : 'Belum DP'}
                  </span>
                </div>
                <div className="inv-card-bottom">
                  <div>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                      Diterima / Total
                    </span>
                    <strong style={{ fontSize: '0.84rem' }}>
                      {formatIDR(b.dpPaid)} / {formatIDR(b.totalPrice)}
                    </strong>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                      Sisa Piutang
                    </span>
                    <strong style={{ fontSize: '0.92rem', color: '#7a5c36' }}>
                      {formatIDR(remaining)}
                    </strong>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
};
