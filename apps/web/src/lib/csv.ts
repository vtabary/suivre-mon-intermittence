/** Spreadsheets run a text that starts with one of these as a formula, even from a file. */
const formulaStart = /^[=+\-@\t\r]/;

function writeText(text: string): string {
  const safe = formulaStart.test(text) ? `'${text}` : text;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** A number is written with a decimal comma, and without any separator of thousands. */
const writeCell = (cell: string | number) =>
  typeof cell === 'number' ? String(cell).replace('.', ',') : writeText(cell);

/**
 * Writes a table as a CSV file that the French versions of LibreOffice and Excel open directly:
 * semicolons between the cells, and a byte order mark, without which Excel breaks the accents.
 */
export const writeCsv = (rows: (string | number)[][]) =>
  `\uFEFF${rows.map((row) => `${row.map(writeCell).join(';')}\r\n`).join('')}`;
