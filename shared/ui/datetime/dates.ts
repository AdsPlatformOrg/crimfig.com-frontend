import { formattingLocale, type Locale } from '../localization/locale';

/** Reference zone for support and debugging. Lagos is UTC+1 all year. */
export const REFERENCE_ZONE = 'Africa/Lagos';
export const MISSING_DATE = '—';

const intlLocale = (locale: Locale) => locale === 'en' ? 'en-GB' : formattingLocale(locale);
// Creating a formatter is slow, so long tables share one per language, zone and format.
const formatters = new Map<string, Intl.DateTimeFormat>();
function format(value: Date, locale: Locale, timeZone: string, options: Intl.DateTimeFormatOptions) {
  const key = JSON.stringify([locale, timeZone, options]);
  let formatter = formatters.get(key);
  if (!formatter) formatters.set(key, formatter = new Intl.DateTimeFormat(intlLocale(locale), { ...options, timeZone }));
  return formatter.format(value);
}

/** Reads a server time. A time without a zone returns null, because guessing would use the viewer's zone. */
export function parseInstant(value: string | null | undefined): Date | null {
  const parts = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)(\.\d{1,3})?\d*(Z|[+-]\d{2}(?::?\d{2})?)$/i.exec(value ?? '');
  if (!parts) return null;
  const [, day, time, fraction = '', zone] = parts;
  const offset = zone.length === 3 ? zone + ':00' : zone.length === 5 ? zone.slice(0, 3) + ':' + zone.slice(3) : zone.toUpperCase();
  const date = new Date(`${day}T${time}${fraction}${offset}`);
  return parseDay(day) && Number.isFinite(date.getTime()) ? date : null;
}

/** Lagos time with its offset, for the hidden `data-ref-date` attribute. */
export const referenceDate = (value: Date) => new Date(value.getTime() + 3_600_000).toISOString().slice(0, 19) + '+01:00';

/** 28 Dec 2026 */
export const formatDate = (value: Date, locale: Locale, timeZone: string) =>
  format(value, locale, timeZone, { day: 'numeric', month: 'short', year: 'numeric' });

/** 28 Dec 2026, 14:05 */
export const formatDateTime = (value: Date, locale: Locale, timeZone: string) =>
  format(value, locale, timeZone, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Monday, 28 December 2026, 14:05:32 (Lagos) */
export function formatFullDateTime(value: Date, locale: Locale, timeZone: string) {
  const day: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
  const date = locale === 'en'
    ? format(value, locale, timeZone, { weekday: 'long' }) + ', ' + format(value, locale, timeZone, day)
    : format(value, locale, timeZone, { weekday: 'long', ...day });
  const time = format(value, locale, timeZone, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  return `${date}, ${time} (${zoneName(timeZone)})`;
}

/** New York, Lagos, UTC-5 */
export function zoneName(timeZone: string) {
  // Etc/GMT+5 means five hours behind UTC, so its own name would mislead.
  if (!timeZone.includes('/') || timeZone.startsWith('Etc/')) {
    return new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'shortOffset' }).formatToParts(0)
      .find(part => part.type === 'timeZoneName')!.value.replace('GMT', 'UTC');
  }
  return timeZone.slice(timeZone.lastIndexOf('/') + 1).replaceAll('_', ' ');
}

function parseDay(day: string): Date | null {
  const date = new Date(day + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(date.getTime()) && date.toISOString().startsWith(day) ? date : null;
}

/** A calendar day (`2026-12-28`) from a report, schedule or chart. Never converted to the viewer's zone. */
export function formatDay(day: string, locale: Locale, style: 'full' | 'short' = 'full') {
  const date = parseDay(day);
  return date ? format(date, locale, 'UTC', { day: 'numeric', month: 'short', ...(style === 'full' && { year: 'numeric' }) }) : MISSING_DATE;
}

/** 1–28 Dec 2026 */
export function formatDayRange(from: string, to: string, locale: Locale) {
  const start = parseDay(from), end = parseDay(to);
  if (!start || !end || start > end) return MISSING_DATE;
  return new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).formatRange(start, end);
}
