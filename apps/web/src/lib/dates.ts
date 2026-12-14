const LOCALE = 'es-PE';
const LIMA = 'America/Lima';

const isoDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: LIMA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Calendar dates have no time zone: they are read and shown in UTC so the day never shifts.
const longDateFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const dayTitleFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const limaTimeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: LIMA,
  hour: '2-digit',
  minute: '2-digit',
});

function atUtcMidnight(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00Z`);
}

/** Today in Lima as "2026-09-24", the same day the API uses. */
export function todayInLima(now: Date = new Date()): string {
  return isoDateFormat.format(now);
}

/** Completed years; someone born on February 29 turns a year older on March 1. */
export function ageOn(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  const hadBirthday = today.slice(5) >= birthDate.slice(5);
  return hadBirthday ? years : years - 1;
}

/** "2005-03-10" → "10 de marzo de 2005" */
export function formatLongDate(isoDate: string): string {
  return longDateFormat.format(atUtcMidnight(isoDate));
}

/** The time in Lima as "09:05", which can be compared as text. */
export function timeInLima(now: Date = new Date()): string {
  return limaTimeFormat.format(now);
}

/** True only for days that exist: "2026-02-30" is not one. */
export function isIsoDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const date = atUtcMidnight(text);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** "2026-09-30" plus 1 day → "2026-10-01" */
export function addDays(isoDate: string, days: number): string {
  const date = atUtcMidnight(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** "2026-09-24" → "jueves 24 de setiembre". Built from parts: es-PE adds a comma by default. */
export function formatDay(isoDate: string): string {
  const parts = dayTitleFormat.formatToParts(atUtcMidnight(isoDate));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('weekday')} ${part('day')} de ${part('month')}`;
}

/** "2026-09-24" → "Jueves 24 de setiembre" */
export function formatDayTitle(isoDate: string): string {
  const day = formatDay(isoDate);
  return day.charAt(0).toUpperCase() + day.slice(1);
}
