import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type { BookingItem } from '../data/studioData';
import type { AdminLang } from '../utils/adminI18n';

interface StudioCalendarProps {
  bookings: BookingItem[];
  buildGoogleCalendarUrl: (b: BookingItem) => string;
  adminLang?: AdminLang;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAY_NAMES_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const StudioCalendar: React.FC<StudioCalendarProps> = ({
  bookings,
  buildGoogleCalendarUrl,
  adminLang = 'id',
}) => {
  const isEn = adminLang === 'en';
  const monthNames = isEn ? MONTH_NAMES_EN : MONTH_NAMES_ID;
  const dayNames = isEn ? DAY_NAMES_EN : DAY_NAMES_ID;
  const todayStr = new Date().toISOString().slice(0, 10);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  const bookingsByDate = useMemo(() => {
    const map: Record<string, BookingItem[]> = {};
    for (const b of bookings) {
      if (!b.eventDate) continue;
      if (!map[b.eventDate]) map[b.eventDate] = [];
      map[b.eventDate].push(b);
    }
    return map;
  }, [bookings]);

  const firstDay = new Date(cursor.year, cursor.month, 1).getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();

  const cells: Array<{ day: number | null; dateStr?: string }> = [];
  for (let i = 0; i < firstDay; i++) cells.push({ day: null });
  for (let d = 1; d <= daysInMonth; d++) {
    const mStr = String(cursor.month + 1).padStart(2, '0');
    const dStr = String(d).padStart(2, '0');
    cells.push({ day: d, dateStr: `${cursor.year}-${mStr}-${dStr}` });
  }

  const prevMonth = () => {
    setCursor((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const nextMonth = () => {
    setCursor((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const selectedBookings = bookingsByDate[selectedDate] || [];

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title">
          {isEn ? 'Booking Calendar' : 'Kalender Booking'}
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="action-trigger"
            onClick={prevMonth}
            aria-label={isEn ? 'Previous month' : 'Bulan sebelumnya'}
          >
            <ChevronLeft size={16} />
          </button>
          <span style={{ fontWeight: 600, fontSize: '0.88rem', minWidth: 120, textAlign: 'center' }}>
            {monthNames[cursor.month]} {cursor.year}
          </span>
          <button
            type="button"
            className="action-trigger"
            onClick={nextMonth}
            aria-label={isEn ? 'Next month' : 'Bulan berikutnya'}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="panel-body">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: 4,
            textAlign: 'center',
            marginBottom: 8,
          }}
        >
          {dayNames.map((name) => (
            <div
              key={name}
              style={{
                fontSize: '0.68rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--text-muted)',
                padding: '4px 0',
              }}
            >
              {name}
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: 4,
          }}
        >
          {cells.map((cell, idx) => {
            if (!cell.day || !cell.dateStr) {
              return <div key={`empty-${idx}`} style={{ height: 42 }} />;
            }
            const count = bookingsByDate[cell.dateStr]?.length || 0;
            const isSelected = selectedDate === cell.dateStr;
            const isToday = todayStr === cell.dateStr;
            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr!)}
                style={{
                  height: 44,
                  borderRadius: 'var(--radius-sm)',
                  border: isSelected
                    ? '1px solid var(--accent-gold)'
                    : isToday
                    ? '1px solid var(--border-strong)'
                    : '1px solid transparent',
                  background: isSelected
                    ? 'var(--accent-gold-light)'
                    : count > 0
                    ? 'rgba(0, 0, 0, 0.05)'
                    : 'transparent',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  color: 'var(--text-primary)',
                  fontWeight: isSelected || isToday || count > 0 ? 600 : 400,
                  fontSize: '0.84rem',
                }}
              >
                <span>{cell.day}</span>
                {count > 0 && (
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: 'var(--accent-gold-dark)',
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Date Events */}
        <div
          style={{
            marginTop: 18,
            paddingTop: 16,
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            {isEn ? `Schedule for ${selectedDate}` : `Jadwal Tanggal ${selectedDate}`}
          </div>

          {selectedBookings.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {isEn
                ? 'No bookings scheduled on this date.'
                : 'Tidak ada jadwal booking di tanggal ini.'}
            </p>
          ) : (
            <div className="alert-list">
              {selectedBookings.map((b) => (
                <div
                  key={b.id}
                  className="alert-item"
                  style={{ flexWrap: 'wrap', gap: 10 }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                      {b.eventTime} WIB — {b.clientName}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {b.service} · {b.location}
                    </div>
                  </div>
                  <a
                    href={buildGoogleCalendarUrl(b)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="badge badge-gold"
                    style={{ textDecoration: 'none' }}
                  >
                    <Calendar size={12} /> Google Calendar
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
