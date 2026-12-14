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
  return longDateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}
