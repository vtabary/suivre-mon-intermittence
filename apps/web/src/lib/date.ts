import { civilDateSchema } from '@smi/schemas';

const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Writes an instant sent by the server in the time zone of the device. */
export const formatDateTime = (value: string | Date) => dateTimeFormat.format(new Date(value));

// A civil date has no time zone: it is read, then written, as midnight UTC.
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' });

/** Writes the civil dates of a period, or a single one when it lasts one day. */
export const formatPeriod = (first: string, last: string) =>
  dateFormat.formatRange(new Date(first), new Date(last));

const longDateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

/** Writes a civil date with the whole name of its month. */
export const formatLongDate = (date: string) => longDateFormat.format(new Date(date));

const dayFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' });

/** Writes a civil date with its day of the week. */
export const formatDay = (date: string) => dayFormat.format(new Date(date));

const shortDayFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Same, shortened: "lun. 1 juin 2026". */
export const formatShortDay = (date: string) => shortDayFormat.format(new Date(date));

const monthFormat = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Writes a month given as YYYY-MM, for example "juin 2026". */
export const formatMonth = (month: string) => monthFormat.format(new Date(`${month}-01`));

const monthNameFormat = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' });
const shortMonthFormat = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' });

/** Name of a month given as YYYY-MM, for example "juillet". */
export const nameMonth = (month: string) => monthNameFormat.format(new Date(`${month}-01`));

/** Same, shortened: "juil.". */
export const nameShortMonth = (month: string) => shortMonthFormat.format(new Date(`${month}-01`));

/** Midnight of a civil date in the time zone of the device, as a calendar on the screen expects. */
export const toLocalDate = (civilDate: string) => new Date(`${civilDate}T00:00:00`);

/** Civil date of an instant in the time zone of the device. */
export const toCivilDate = (date: Date) =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

/** Civil date of the current day on the device. */
export const today = () => toCivilDate(new Date());

/** Writes a civil date as it is typed: DD/MM/YYYY. An empty text stays empty. */
export const writeDate = (civilDate: string) => civilDate.split('-').reverse().join('/');

/** Reads a date typed as DD/MM/YYYY. Returns an empty text when it is incomplete or impossible. */
export function readTypedDate(text: string): string {
  const [, day = '', month = '', year = ''] = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text) ?? [];
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return civilDateSchema.safeParse(date).data ?? '';
}

/** Adds the slashes to a date being typed. Also understands a pasted civil date. */
export function completeTypedDate(text: string): string {
  const compact = text.trim();
  if (civilDateSchema.safeParse(compact).success) return writeDate(compact);
  return compact
    .replace(/[\s./-]+/g, '/')
    .replace(/^(\d{2})(\d)/, '$1/$2')
    .replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2');
}
