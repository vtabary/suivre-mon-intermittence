import { expect, it } from 'vitest';
import { wrapText } from './progress-image';

it('splits a text between its words, even when one is too long', () => {
  const wrap = (text: string) => wrapText(text, 8, (part) => part.length);
  expect(wrap('36 h sur 507 h')).toEqual(['36 h sur', '507 h']);
  expect(wrap('a anniversaire b')).toEqual(['a', 'anniversaire', 'b']);
  expect(wrap('court')).toEqual(['court']);
});
