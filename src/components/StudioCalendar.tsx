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

  const cells: Array<{ day: number | null; dateStr?: string; isSunday: boolean }> = [];
  for (let i = 0; i < firstDay; i++) cells.push({ day: null, isSunday: i === 0 });
  for (let d = 1; d <= daysInMonth; d++) {
    const mStr = String(cursor.month + 1).padStart(2, '0');
    const dStr = String(d).padStart(2, '0');
    const dow = new Date(cursor.year, cursor.month, d).getDay();
    cells.push({ day: d, dateStr: `${cursor.year}-${mStr}-${dStr}`, isSunday: dow === 0 });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: null, isSunday: cells.length % 7 === 0 });
  }

  const monthBookingCount = useMemo(() => {
    const prefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-`;
    return bookings.filter((b) => b.eventDate?.startsWith(prefix)).length;
  }, [bookings, cursor.year, cursor.month]);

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

  const goToday = () => {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDate(todayStr);
  };

  const selectedBookings = bookingsByDate[selectedDate] || [];

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title">
          {isEn ? 'Booking Calendar' : 'Kalender Booking'}
        </h2>
      </div>

      <div className="panel-body">
        <div className="work-schedule-split">
          <div className="work-cal-card work-cal-classic">
            <div className="work-cal-classic-bar">
              <div className="work-cal-title-wrap">
                <h3 className="work-cal-classic-title">
                  {monthNames[cursor.month]} {cursor.year}
                </h3>
                {monthBookingCount > 0 && (
                  <span className="work-cal-classic-count">{monthBookingCount}</span>
                )}
              </div>
              <div className="work-cal-nav">
                <button
                  type="button"
                  className="work-cal-classic-btn"
                  onClick={prevMonth}
                  aria-label={isEn ? 'Previous month' : 'Bulan sebelumnya'}
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  className="work-cal-classic-today"
                  onClick={goToday}
                >
                  {isEn ? 'Today' : 'Hari Ini'}
                </button>
                <button
                  type="button"
                  className="work-cal-classic-btn"
                  onClick={nextMonth}
                  aria-label={isEn ? 'Next month' : 'Bulan berikutnya'}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className="work-cal-classic-body">
              <div className="work-cal-weekdays">
                {dayNames.map((name, i) => (
                  <div key={name} className={`work-cal-wd ${i === 0 ? 'is-sun' : ''}`}>
                    {name}
                  </div>
                ))}
              </div>

              <div className="work-cal-grid">
                {cells.map((cell, idx) => {
                  if (!cell.day || !cell.dateStr) {
                    return <div key={`empty-${idx}`} className="work-cal-cell is-empty" />;
                  }
                  const dayBookings = bookingsByDate[cell.dateStr] || [];
                  const count = dayBookings.length;
                  const isSelected = selectedDate === cell.dateStr;
                  const isToday = todayStr === cell.dateStr;
                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateStr!)}
                      title={
                        count > 0
                          ? dayBookings.map((b) => `${b.eventTime} ${b.clientName}`).join(' · ')
                          : undefined
                      }
                      className={`work-cal-cell ${cell.isSunday ? 'is-sun' : ''} ${
                        isToday ? 'is-today' : ''
                      } ${isSelected ? 'is-selected' : ''} ${count > 0 ? 'has-items' : ''}`}
                    >
                      <span className="work-cal-day-num">{cell.day}</span>
                      <span className="work-cal-dots" aria-hidden="true">
                        {dayBookings.slice(0, 3).map((b) => (
                          <span
                            key={`bdot-${b.id}`}
                            className={`work-cal-dot ${
                              b.status === 'Selesai' || b.status === 'Lunas'
                                ? 'is-done'
                                : b.status === 'DP Diterima' || b.status === 'On Process'
                                ? 'is-progress'
                                : ''
                            }`}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Date Events */}
          <div className="work-agenda-col">
            <div className="work-agenda-bar">
              <div className="work-agenda-title">
                {isEn ? `Schedule · ${selectedDate}` : `Jadwal · ${selectedDate}`}
              </div>
            </div>

            {selectedBookings.length === 0 ? (
              <div className="work-empty-box">
                {isEn
                  ? 'No bookings scheduled on this date.'
                  : 'Tidak ada jadwal booking di tanggal ini.'}
              </div>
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
    </div>
  );
};
