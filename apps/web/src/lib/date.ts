const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Writes an instant sent by the server in the time zone of the device. */
export const formatDateTime = (value: string | Date) => dateTimeFormat.format(new Date(value));

// A civil date has no time zone: it is read, then written, as midnight UTC.
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' });

/** Writes the civil dates of a period, or a single one when it lasts one day. */
export const formatPeriod = (first: string, last: string) =>
  dateFormat.formatRange(new Date(first), new Date(last));

const dayFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' });

/** Writes a civil date with its day of the week. */
export const formatDay = (date: string) => dayFormat.format(new Date(date));

/** Midnight of a civil date in the time zone of the device, as a calendar on the screen expects. */
export const toLocalDate = (civilDate: string) => new Date(`${civilDate}T00:00:00`);

/** Civil date of an instant in the time zone of the device. */
export const toCivilDate = (date: Date) =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
