const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface ZonedParts {
  year: number;
  month: number; // 0-11
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = Sunday
}

/** Break an epoch-ms timestamp into wall-clock parts for a fixed UTC offset (IST = 330). */
export function zonedParts(tsMs: number, utcOffsetMinutes: number): ZonedParts {
  const d = new Date(tsMs + utcOffsetMinutes * 60_000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay(),
  };
}

const p2 = (n: number) => String(n).padStart(2, '0');

/** Compact axis label. Shows the date when the day (intraday) or month/year (daily) rolls over. */
export function formatAxisLabel(
  t: number,
  prevT: number | undefined,
  intraday: boolean,
  utcOffsetMinutes: number,
): string {
  const a = zonedParts(t, utcOffsetMinutes);
  const b = prevT === undefined ? undefined : zonedParts(prevT, utcOffsetMinutes);
  if (intraday) {
    const newDay = !b || a.day !== b.day || a.month !== b.month || a.year !== b.year;
    return newDay ? `${a.day} ${MONTHS[a.month]}` : `${p2(a.hour)}:${p2(a.minute)}`;
  }
  if (!b || a.year !== b.year) return String(a.year);
  if (a.month !== b.month) return MONTHS[a.month]!;
  return String(a.day);
}

/** Full label for the crosshair, e.g. `Fri 27 Nov '26  15:15`. */
export function formatCrosshairTime(
  t: number,
  intraday: boolean,
  utcOffsetMinutes: number,
): string {
  const a = zonedParts(t, utcOffsetMinutes);
  const date = `${WEEKDAYS[a.weekday]} ${a.day} ${MONTHS[a.month]} '${p2(a.year % 100)}`;
  return intraday ? `${date}  ${p2(a.hour)}:${p2(a.minute)}` : date;
}
