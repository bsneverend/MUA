import React from 'react';
import { formatIDR } from '../data/studioData';

interface FinanceDonutChartProps {
  income: number;
  expense: number;
  receivablesTotal: number;
  periodLabel: string;
  expenseByCategory: Array<{ category: string; amount: number; pct: number }>;
}

export const FinanceDonutChart: React.FC<FinanceDonutChartProps> = ({
  income,
  expense,
  receivablesTotal,
  periodLabel,
  expenseByCategory,
}) => {
  const total = income + expense;
  const net = income - expense;
  const incomePct = total > 0 ? Math.round((income / total) * 100) : 0;
  const expensePct = total > 0 ? 100 - incomePct : 0;
  const marginPct = income > 0 ? Math.round((net / income) * 100) : 0;

  const size = 200;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const incomeDash = total > 0 ? (income / total) * circumference : 0;
  const expenseDash = total > 0 ? (expense / total) * circumference : 0;

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Grafik Posisi Keuangan</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            Proporsi arus kas masuk &amp; keluar · {periodLabel}
          </p>
        </div>
        <span
          className={`badge ${
            total === 0 ? 'badge-neutral' : net >= 0 ? 'badge-ok' : 'badge-danger'
          }`}
        >
          {total === 0 ? 'Belum Ada Transaksi' : net >= 0 ? 'Surplus / Laba' : 'Defisit / Rugi'}
        </span>
      </div>

      <div className="panel-body">
        <div className="finance-chart-layout">
          <div className="donut-wrap" aria-label="Grafik lingkaran pemasukan dan pengeluaran">
            <svg width="210" height="210" viewBox={`0 0 ${size} ${size}`}>
              <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke="#ededed"
                  strokeWidth={strokeWidth}
                />
                {total > 0 && income > 0 && (
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="#2f6b47"
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${incomeDash} ${circumference}`}
                    strokeDashoffset={0}
                  />
                )}
                {total > 0 && expense > 0 && (
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="#222222"
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${expenseDash} ${circumference}`}
                    strokeDashoffset={-incomeDash}
                  />
                )}
              </g>
            </svg>
            <div className="donut-center">
              <span className="donut-center-label">
                {total === 0 ? 'Belum Ada' : 'Margin Laba'}
              </span>
              <span
                className="donut-center-value"
                style={{ color: net < 0 ? '#8c2f2f' : '#111111' }}
              >
                {total === 0 ? '0%' : `${marginPct}%`}
              </span>
              <span className="donut-center-sub">
                {total === 0 ? 'Periode kosong' : net >= 0 ? 'Surplus' : 'Defisit'}
              </span>
            </div>
          </div>

          <div className="finance-breakdown">
            <div className="finance-legend-row">
              <span className="finance-legend-left">
                <i className="finance-dot" style={{ background: '#2f6b47' }} />
                <span>Pemasukan (Debit / Kas Masuk)</span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10, whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {incomePct}%
                </span>
                <strong style={{ color: '#2f6b47' }}>{formatIDR(income)}</strong>
              </span>
            </div>

            <div className="finance-legend-row">
              <span className="finance-legend-left">
                <i className="finance-dot" style={{ background: '#222222' }} />
                <span>Pengeluaran (Kredit / Kas Keluar)</span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10, whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {expensePct}%
                </span>
                <strong>{formatIDR(expense)}</strong>
              </span>
            </div>

            <div
              className="finance-legend-row"
              style={{
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: 10,
                marginTop: 2,
              }}
            >
              <span className="finance-legend-left" style={{ fontWeight: 600 }}>
                Laba / Rugi Bersih (Periode)
              </span>
              <strong
                style={{
                  fontSize: '1rem',
                  color: net >= 0 ? '#2f6b47' : '#8c2f2f',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatIDR(net)}
              </strong>
            </div>

            <div className="finance-legend-row" style={{ fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>
                Piutang Klien (Posisi Berjalan)
              </span>
              <strong style={{ color: receivablesTotal > 0 ? '#7a5c36' : 'var(--text-primary)' }}>
                {formatIDR(receivablesTotal)}
              </strong>
            </div>

            <div className="finance-cat-list">
              <div
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: 'var(--text-muted)',
                }}
              >
                Komposisi Pengeluaran ({periodLabel})
              </div>
              {expenseByCategory.length === 0 ? (
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Belum ada pengeluaran tercatat pada periode ini.
                </span>
              ) : (
                expenseByCategory.slice(0, 4).map((cat) => (
                  <div key={cat.category} className="finance-cat-item">
                    <div className="finance-cat-head">
                      <span>{cat.category}</span>
                      <span>
                        <strong>{formatIDR(cat.amount)}</strong> · {cat.pct}%
                      </span>
                    </div>
                    <div className="finance-cat-track">
                      <div className="finance-cat-fill" style={{ width: `${cat.pct}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
