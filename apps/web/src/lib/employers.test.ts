import { describe, expect, it } from 'vitest';
import { searchEmployers } from './employers';

describe('searchEmployers', () => {
  const theatre = { id: 'a', name: 'Théâtre de l’Étoile', siret: '73282932000074' };
  const festival = { id: 'b', name: 'Festival 2026', siret: null };
  const search = (text: string) => searchEmployers([theatre, festival], text);

  it.each(["theatre de l'etoile", ' ÉTOILE ', '732 829', '32000074'])('finds %s', (text) => {
    expect(search(text)).toEqual([theatre]);
  });

  it('keeps all of them without a text, and none when nothing matches', () => {
    expect(search(' ')).toEqual([theatre, festival]);
    expect(search('cirque')).toEqual([]);
  });
});
