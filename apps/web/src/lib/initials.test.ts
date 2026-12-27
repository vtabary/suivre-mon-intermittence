import { expect, it } from 'vitest';
import { initialsOf } from '@/lib/initials';

it.each([
  ['camille@example.org', 'C'],
  ['camille.durand@example.org', 'CD'],
  ['jean-marc.petit@example.org', 'JM'],
  ['_élodie@example.org', 'É'],
])('reads the initials of %s', (email, initials) => {
  expect(initialsOf(email)).toBe(initials);
});
