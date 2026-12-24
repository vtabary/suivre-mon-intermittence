const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Writes an instant sent by the server in the time zone of the device. */
export const formatDateTime = (value: string | Date) => dateTimeFormat.format(new Date(value));

// A civil date has no time zone: it is read, then written, as midnight UTC.
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' });

/** Writes the civil dates of a period, or a single one when it lasts one day. */
export const formatPeriod = (first: string, last: string) =>
  dateFormat.formatRange(new Date(first), new Date(last));
