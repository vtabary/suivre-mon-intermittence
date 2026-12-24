const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Writes an instant sent by the server in the time zone of the device. */
export const formatDateTime = (value: string | Date) => dateTimeFormat.format(new Date(value));
