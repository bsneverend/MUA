import React from 'react';
import { formatIDR } from '../data/studioData';
import type { AdminLang } from '../utils/adminI18n';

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
  periodLabel: string;
  seriesPoints: ChartSeriesPoint[];
  compact?: boolean;
  adminLang?: AdminLang;
}

export const FinanceChartPanel: React.FC<FinanceChartPanelProps> = ({
  chartType,
  onChangeChartType,
  income,
  expense,
  periodLabel,
  seriesPoints,
  compact = true,
  adminLang = 'id',
}) => {
  const isEn = adminLang === 'en';
  const total = income + expense;
  const net = income - expense;
  const incomePct = total > 0 ? Math.round((income / total) * 100) : 0;
  const expensePct = total > 0 ? 100 - incomePct : 0;
  const marginPct = income > 0 ? Math.round((net / income) * 100) : 0;

  const size = compact ? 132 : 180;
  const strokeWidth = compact ? 20 : 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const incomeDash = total > 0 ? (income / total) * circumference : 0;
  const expenseDash = total > 0 ? (expense / total) * circumference : 0;

  const effectiveSeries: ChartSeriesPoint[] =
    seriesPoints.length > 0
      ? seriesPoints
      : [{ label: periodLabel.slice(0, 10), income, expense }];
  const maxVal = Math.max(
    1,
    ...effectiveSeries.map((p) => Math.max(p.income, p.expense))
  );

  return (
    <div className="finance-mini-chart-card">
      <div className="finance-mini-chart-head">
        <div>
          <div className="finance-mini-chart-title">
            {isEn ? 'Financial Chart' : 'Grafik Posisi'}
          </div>
          <div className="finance-mini-chart-sub">{periodLabel}</div>
        </div>
        <select
          className="form-select mini-chart-select"
          aria-label={isEn ? 'Select chart type' : 'Pilih model grafik'}
          value={chartType}
          onChange={(e) => onChangeChartType(e.target.value as FinanceChartType)}
        >
          <option value="donut">{isEn ? 'Donut / Pie' : 'Lingkaran'}</option>
          <option value="bar">{isEn ? 'Bar' : 'Batang'}</option>
          <option value="line">{isEn ? 'Line' : 'Garis'}</option>
          <option value="none">{isEn ? 'No Chart' : 'Tanpa Grafik'}</option>
        </select>
      </div>

      {chartType === 'none' ? (
        <div className="finance-mini-chart-off">
          {isEn
            ? 'Chart hidden. Select a chart type above to display.'
            : 'Grafik disembunyikan. Pilih model di atas untuk menampilkan.'}
        </div>
      ) : (
        <div className="finance-mini-chart-body">
          {chartType === 'donut' && (
            <div className="mini-donut-row">
              <div className="mini-donut-wrap">
                <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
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
                <div className="mini-donut-center">
                  <span className="mini-donut-lbl">Margin</span>
                  <strong
                    className="mini-donut-val"
                    style={{ color: net < 0 ? '#8c2f2f' : '#111111' }}
                  >
                    {total === 0 ? '0%' : `${marginPct}%`}
                  </strong>
                </div>
              </div>

              <div className="mini-chart-legend">
                <div className="mini-legend-item">
                  <span className="mini-legend-k">
                    <i className="finance-dot" style={{ background: '#2f6b47' }} />
                    {isEn ? 'Inflow' : 'Masuk'} ({incomePct}%)
                  </span>
                  <strong style={{ color: '#2f6b47' }}>{formatIDR(income)}</strong>
                </div>
                <div className="mini-legend-item">
                  <span className="mini-legend-k">
                    <i className="finance-dot" style={{ background: '#222222' }} />
                    {isEn ? 'Outflow' : 'Keluar'} ({expensePct}%)
                  </span>
                  <strong>{formatIDR(expense)}</strong>
                </div>
                <div className="mini-legend-item mini-legend-net">
                  <span>{net >= 0 ? 'Surplus' : isEn ? 'Deficit' : 'Defisit'}</span>
                  <strong style={{ color: net >= 0 ? '#2f6b47' : '#8c2f2f' }}>
                    {formatIDR(net)}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {chartType === 'bar' && (
            <div>
              <div className="finance-bar-grid" style={{ height: 118 }}>
                {effectiveSeries.slice(-6).map((pt) => (
                  <div key={pt.label} className="finance-bar-col">
                    <div className="finance-bar-pair">
                      <div
                        className="finance-bar-income"
                        style={{
                          height: `${pt.income > 0 ? Math.max(5, (pt.income / maxVal) * 100) : 0}%`,
                        }}
                        title={`${isEn ? 'Income' : 'Pendapatan'}: ${formatIDR(pt.income)}`}
                      />
                      <div
                        className="finance-bar-expense"
                        style={{
                          height: `${pt.expense > 0 ? Math.max(5, (pt.expense / maxVal) * 100) : 0}%`,
                        }}
                        title={`${isEn ? 'Expense' : 'Beban'}: ${formatIDR(pt.expense)}`}
                      />
                    </div>
                    <span className="finance-bar-label" title={pt.label}>
                      {pt.label}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mini-legend-inline">
                <span>
                  <i className="finance-dot" style={{ background: '#2f6b47' }} />{' '}
                  {isEn ? 'Inflow' : 'Masuk'} {incomePct}%
                </span>
                <span>
                  <i className="finance-dot" style={{ background: '#222222' }} />{' '}
                  {isEn ? 'Outflow' : 'Keluar'} {expensePct}%
                </span>
              </div>
            </div>
          )}

          {chartType === 'line' && (() => {
            const pts = effectiveSeries.slice(-8);
            const w = 260;
            const h = 116;
            const padX = 16;
            const padY = 12;
            const innerW = w - padX * 2;
            const innerH = h - padY * 2 - 12;
            const getX = (i: number) =>
              pts.length === 1 ? w / 2 : padX + (i / (pts.length - 1)) * innerW;
            const getY = (val: number) =>
              padY + innerH - (val / maxVal) * innerH;
            const incPoints = pts.map((p, i) => `${getX(i)},${getY(p.income)}`).join(' ');
            const expPoints = pts.map((p, i) => `${getX(i)},${getY(p.expense)}`).join(' ');

            return (
              <div>
                <svg viewBox={`0 0 ${w} ${h}`} className="finance-line-svg" style={{ maxWidth: '100%' }}>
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
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={incPoints}
                      />
                      <polyline
                        fill="none"
                        stroke="#222222"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={expPoints}
                      />
                    </>
                  )}
                  {pts.map((p, i) => (
                    <g key={p.label}>
                      <circle cx={getX(i)} cy={getY(p.income)} r="3.2" fill="#2f6b47" />
                      <circle cx={getX(i)} cy={getY(p.expense)} r="3" fill="#222222" />
                      <text x={getX(i)} y={h - 2} textAnchor="middle" fontSize="8" fill="#666666">
                        {p.label.slice(0, 7)}
                      </text>
                    </g>
                  ))}
                </svg>
                <div className="mini-legend-inline">
                  <span>
                    <i className="finance-dot" style={{ background: '#2f6b47' }} />{' '}
                    {isEn ? 'Inflow' : 'Masuk'} {incomePct}%
                  </span>
                  <span>
                    <i className="finance-dot" style={{ background: '#222222' }} />{' '}
                    {isEn ? 'Outflow' : 'Keluar'} {expensePct}%
                  </span>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
