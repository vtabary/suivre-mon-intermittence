import { describe, expect, it } from 'vitest';
import { decodeText, readCsv, writeCsv } from '@/lib/csv';

describe('readCsv', () => {
  it.each(['\t', ';', ','])('finds the separator %j', (separator) => {
    expect(readCsv(`a${separator}b\nc${separator}`)).toEqual([
      ['a', 'b'],
      ['c', ''],
    ]);
  });

  it('reads back what is written', () => {
    const rows = [
      ['Nom', 'Note'],
      ['Le "Rond" ; Paris', '=1+1'],
      ['Deux\nlignes', ''],
    ];
    expect(readCsv(writeCsv(rows))).toEqual(rows);
  });

  it('keeps the quotation marks inside a cell', () => {
    expect(readCsv('a;b\nLe "Rond";c')).toEqual([
      ['a', 'b'],
      ['Le "Rond"', 'c'],
    ]);
  });

  it('refuses a quotation mark that is never closed', () => {
    expect(readCsv('a;b\n"c;d\ne;f')).toBeUndefined();
  });
});

describe('decodeText', () => {
  it.each([
    ['UTF-8', [0xef, 0xbb, 0xbf, 0xc3, 0xa9]],
    ['Windows-1252', [0xe9]],
  ])('reads %s', (_, bytes) => {
    expect(decodeText(new Uint8Array(bytes).buffer)).toBe('é');
  });
});
