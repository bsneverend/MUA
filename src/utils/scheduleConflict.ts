import type { BookingItem, ServicePackage } from '../data/studioData';

/**
 * Privacy-safe public schedule slot (zero client PII).
 * Stored in `siteContent/availability` so public visitors can check conflicts
 * without accessing the private `bookings` collection.
 */
export interface PublicBookedSlot {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24h)
  durationMins: number;
}

export function parsePackageDurationMins(
  durationText?: string,
  serviceName?: string
): number {
  const txt = (durationText || '').toLowerCase();
  // Match ranges like "3.5 – 4 Jam" or "2 - 2.5 Hours" or single "1.5 Jam"
  const matches = txt.match(/(\d+(?:[.,]\d+)?)/g);
  if (matches && matches.length > 0) {
    const nums = matches
      .map((n) => parseFloat(n.replace(',', '.')))
      .filter((n) => Number.isFinite(n) && n > 0 && n <= 16);
    if (nums.length > 0) {
      const maxHours = Math.max(...nums);
      return Math.round(maxHours * 60);
    }
  }
  const nameLower = (serviceName || '').toLowerCase();
  if (nameLower.includes('bridal')) return 240; // 4 jam
  if (nameLower.includes('editorial') || nameLower.includes('engagement')) return 150; // 2.5 jam
  if (nameLower.includes('graduation') || nameLower.includes('party')) return 90; // 1.5 jam
  return 120; // default 2 jam
}

export function timeToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec((hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) {
    return null;
  }
  return h * 60 + min;
}

export function formatMinutesAsTime(totalMins: number): string {
  const clamped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatSlotRange(slot: PublicBookedSlot): string {
  const start = timeToMinutes(slot.time);
  if (start === null) return `${slot.time} WIB`;
  const end = start + Math.max(30, slot.durationMins || 120);
  return `${formatMinutesAsTime(start)} – ${formatMinutesAsTime(end)} WIB`;
}

export function buildPublicBookedSlots(
  bookings: BookingItem[],
  packages: ServicePackage[]
): PublicBookedSlot[] {
  const pkgMap = new Map<string, ServicePackage>();
  for (const p of packages) {
    pkgMap.set(p.name.trim().toLowerCase(), p);
  }
  const slots: PublicBookedSlot[] = [];
  for (const b of bookings) {
    if (!b?.eventDate || !b?.eventTime) continue;
    const pkg = pkgMap.get((b.service || '').trim().toLowerCase());
    const durationMins = parsePackageDurationMins(pkg?.duration, b.service);
    slots.push({
      date: String(b.eventDate).slice(0, 10),
      time: String(b.eventTime).slice(0, 5),
      durationMins,
    });
  }
  return slots
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 500);
}

/**
 * Checks whether a requested (date, time, durationMins) overlaps any existing slot on the same date.
 */
export function findSlotConflict(
  date: string,
  time: string,
  durationMins: number,
  bookedSlots: PublicBookedSlot[]
): PublicBookedSlot | null {
  const cleanDate = (date || '').trim();
  const reqStart = timeToMinutes(time);
  if (!cleanDate || reqStart === null) return null;
  const reqEnd = reqStart + Math.max(30, durationMins || 120);

  for (const slot of bookedSlots) {
    if (slot.date !== cleanDate) continue;
    const slotStart = timeToMinutes(slot.time);
    if (slotStart === null) continue;
    const slotEnd = slotStart + Math.max(30, slot.durationMins || 120);
    // Overlap condition: [reqStart, reqEnd) intersects [slotStart, slotEnd)
    if (reqStart < slotEnd && reqEnd > slotStart) {
      return slot;
    }
  }
  return null;
}

export function getBookedSlotsForDate(
  date: string,
  bookedSlots: PublicBookedSlot[]
): PublicBookedSlot[] {
  const cleanDate = (date || '').trim();
  if (!cleanDate) return [];
  return bookedSlots
    .filter((s) => s.date === cleanDate)
    .sort((a, b) => a.time.localeCompare(b.time));
}

/**
 * Checks booking conflicts directly inside Studio Admin (includes clientName for admin visibility).
 */
export function findAdminBookingConflict(
  date: string,
  time: string,
  serviceName: string,
  bookings: BookingItem[],
  packages: ServicePackage[],
  excludeBookingId?: string | null
): { booking: BookingItem; range: string } | null {
  const cleanDate = (date || '').trim();
  const reqStart = timeToMinutes(time);
  if (!cleanDate || reqStart === null) return null;

  const pkgMap = new Map<string, ServicePackage>();
  for (const p of packages) {
    pkgMap.set(p.name.trim().toLowerCase(), p);
  }
  const reqPkg = pkgMap.get((serviceName || '').trim().toLowerCase());
  const reqDur = parsePackageDurationMins(reqPkg?.duration, serviceName);
  const reqEnd = reqStart + reqDur;

  for (const b of bookings) {
    if (excludeBookingId && b.id === excludeBookingId) continue;
    if (b.eventDate !== cleanDate) continue;
    const bStart = timeToMinutes(b.eventTime);
    if (bStart === null) continue;
    const bPkg = pkgMap.get((b.service || '').trim().toLowerCase());
    const bDur = parsePackageDurationMins(bPkg?.duration, b.service);
    const bEnd = bStart + bDur;
    if (reqStart < bEnd && reqEnd > bStart) {
      return {
        booking: b,
        range: `${formatMinutesAsTime(bStart)} – ${formatMinutesAsTime(bEnd)} WIB`,
      };
    }
  }
  return null;
}
