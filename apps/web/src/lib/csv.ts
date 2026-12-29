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

/** Characters that can separate the cells. A table copied from a spreadsheet uses tabs. */
const separators = ['\t', ';', ','];

/** Finds the separator of a table from its first line, which holds the names of the columns. */
function findSeparator(text: string): string {
  const [firstLine = ''] = text.trimStart().split(/[\r\n]/, 1);
  const count = (separator: string) => firstLine.split(separator).length;
  return separators.reduce((best, one) => (count(one) > count(best) ? one : best));
}

/** Removes the apostrophe that `writeCsv` puts before what looks like a formula. */
const readCell = (cell: string) =>
  (cell.startsWith("'") && formulaStart.test(cell.slice(1)) ? cell.slice(1) : cell).trim();

/**
 * Reads a table from a CSV file or copied from a spreadsheet. Returns undefined when a quotation
 * mark is never closed: the lines that follow it would silently end up in the same cell.
 */
export function readCsv(text: string): string[][] | undefined {
  const separator = findSeparator(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let isQuoted = false;
  const endCell = () => {
    row.push(readCell(cell));
    cell = '';
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let index = 0; index < source.length; index += 1) {
    const character = source.charAt(index);
    if (isQuoted) {
      if (character !== '"') cell += character;
      else if (source.charAt(index + 1) === '"') {
        cell += '"';
        index += 1;
      } else isQuoted = false;
    } else if (character === '"' && cell === '') isQuoted = true;
    else if (character === separator) endCell();
    else if (character === '\n') endRow();
    else cell += character;
  }
  if (isQuoted) return undefined;
  if (cell !== '' || row.length > 0) endRow();
  return rows;
}

/** Reads the text of a file. Excel does not always save in UTF-8. */
export function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
