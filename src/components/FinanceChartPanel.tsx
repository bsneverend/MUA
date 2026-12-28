import React from 'react';
import { formatIDR } from '../data/studioData';

export type FinanceChartType = 'donut' | 'bar' | 'line' | 'none';

export interface ChartSeriesPoint {
  label: string;
  income: number;
  expense: number;
}

interface FinanceChartPanelProps {
  chartType: FinanceChartType;
  onChangeChartType: (type: FinanceChartType) => void;
  income: number;
  expense: number;
  receivablesTotal: number;
  periodLabel: string;
  expenseByCategory: Array<{ category: string; amount: number; pct: number }>;
  seriesPoints: ChartSeriesPoint[];
}

export const FinanceChartPanel: React.FC<FinanceChartPanelProps> = ({
  chartType,
  onChangeChartType,
  income,
  expense,
  receivablesTotal,
  periodLabel,
  expenseByCategory,
  seriesPoints,
}) => {
  const total = income + expense;
  const net = income - expense;
  const incomePct = total > 0 ? Math.round((income / total) * 100) : 0;
  const expensePct = total > 0 ? 100 - incomePct : 0;
  const marginPct = income > 0 ? Math.round((net / income) * 100) : 0;

  // Donut geometry
  const size = 200;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const incomeDash = total > 0 ? (income / total) * circumference : 0;
  const expenseDash = total > 0 ? (expense / total) * circumference : 0;

  // Bar / Line series (fallback to single current period point if empty)
  const effectiveSeries: ChartSeriesPoint[] =
    seriesPoints.length > 0
      ? seriesPoints
      : [{ label: periodLabel.slice(0, 12), income, expense }];
  const maxVal = Math.max(
    1,
    ...effectiveSeries.map((p) => Math.max(p.income, p.expense))
  );

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Visualisasi &amp; Grafik Keuangan</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            Posisi arus kas &amp; komposisi · {periodLabel}
          </p>
        </div>
        <div className="portfolio-filters" role="group" aria-label="Pilih model grafik">
          {(
            [
              ['donut', 'Lingkaran'],
              ['bar', 'Batang'],
              ['line', 'Garis'],
              ['none', 'Sembunyikan'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`filter-btn ${chartType === val ? 'active' : ''}`}
              onClick={() => onChangeChartType(val)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {chartType !== 'none' && (
        <div className="panel-body">
          <div className="finance-chart-layout">
            {/* Chart Area */}
            {chartType === 'donut' && (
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
                    {total === 0 ? 'Kosong' : net >= 0 ? 'Surplus' : 'Defisit'}
                  </span>
                </div>
              </div>
            )}

            {chartType === 'bar' && (
              <div className="finance-alt-chart" aria-label="Grafik batang pemasukan dan pengeluaran">
                <div className="finance-bar-grid">
                  {effectiveSeries.slice(-6).map((pt) => (
                    <div key={pt.label} className="finance-bar-col">
                      <div className="finance-bar-pair">
                        <div
                          className="finance-bar-income"
                          style={{
                            height: `${pt.income > 0 ? Math.max(4, (pt.income / maxVal) * 100) : 0}%`,
                          }}
                          title={`Pendapatan: ${formatIDR(pt.income)}`}
                        />
                        <div
                          className="finance-bar-expense"
                          style={{
                            height: `${pt.expense > 0 ? Math.max(4, (pt.expense / maxVal) * 100) : 0}%`,
                          }}
                          title={`Beban: ${formatIDR(pt.expense)}`}
                        />
                      </div>
                      <span className="finance-bar-label" title={pt.label}>
                        {pt.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {chartType === 'line' && (() => {
              const pts = effectiveSeries.slice(-8);
              const w = 260;
              const h = 155;
              const padX = 18;
              const padY = 18;
              const innerW = w - padX * 2;
              const innerH = h - padY * 2;
              const getX = (i: number) =>
                pts.length === 1 ? w / 2 : padX + (i / (pts.length - 1)) * innerW;
              const getY = (val: number) =>
                padY + innerH - (val / maxVal) * innerH;
              const incPoints = pts.map((p, i) => `${getX(i)},${getY(p.income)}`).join(' ');
              const expPoints = pts.map((p, i) => `${getX(i)},${getY(p.expense)}`).join(' ');

              return (
                <div className="finance-alt-chart" aria-label="Grafik garis tren pemasukan dan pengeluaran">
                  <svg viewBox={`0 0 ${w} ${h}`} className="finance-line-svg">
                    {[0, 0.5, 1].map((t) => {
                      const gy = padY + innerH * (1 - t);
                      return (
                        <line
                          key={t}
                          x1={padX}
                          x2={w - padX}
                          y1={gy}
                          y2={gy}
                          stroke="#e6e6e6"
                          strokeDasharray={t === 0 ? undefined : '3 3'}
                        />
                      );
                    })}
                    {pts.length > 1 && (
                      <>
                        <polyline
                          fill="none"
                          stroke="#2f6b47"
                          strokeWidth="2.4"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          points={incPoints}
                        />
                        <polyline
                          fill="none"
                          stroke="#222222"
                          strokeWidth="2.2"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          points={expPoints}
                        />
                      </>
                    )}
                    {pts.map((p, i) => (
                      <g key={p.label}>
                        <circle cx={getX(i)} cy={getY(p.income)} r="3.4" fill="#2f6b47" />
                        <circle cx={getX(i)} cy={getY(p.expense)} r="3.2" fill="#222222" />
                        <text
                          x={getX(i)}
                          y={h - 3}
                          textAnchor="middle"
                          fontSize="8.5"
                          fill="#666666"
                        >
                          {p.label.slice(0, 7)}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              );
            })()}

            {/* Legend & Category Breakdown */}
            <div className="finance-breakdown">
              <div className="finance-legend-row">
                <span className="finance-legend-left">
                  <i className="finance-dot" style={{ background: '#2f6b47' }} />
                  <span>Pendapatan (Kas Masuk)</span>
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
                  <span>Beban &amp; Pengeluaran (Kas Keluar)</span>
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
                  Piutang Usaha (Posisi Klien)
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
                  Komposisi Beban ({periodLabel})
                </div>
                {expenseByCategory.length === 0 ? (
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Belum ada beban tercatat pada periode ini.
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
      )}
    </div>
  );
};
