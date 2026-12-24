import { describe, expect, it } from 'vitest';
import { contractRequestSchema } from './contract.ts';

const day = {
  date: '2026-06-01',
  basis: 'day',
  hours: null,
  daysWorked: 1,
  rehearsal: false,
  grossCents: null,
};
const hours = { ...day, basis: 'hours', hours: 7.5 };
const contract = {
  employerId: 'a',
  label: '',
  annexe: '10',
  status: 'confirmed',
  startDate: '2026-06-01',
  endDate: '2026-06-03',
  entries: [day],
};

/** Paths of the values that are refused. */
const refused = (changes: object) =>
  contractRequestSchema
    .safeParse({ ...contract, ...changes })
    .error?.issues.map(({ path }) => path.join('.'));

describe('contractRequestSchema', () => {
  it.each([
    { label: 'L’Avare' },
    { entries: [day, hours, { ...day, date: '2026-06-03', grossCents: 12_345 }] },
    { annexe: '8', entries: [{ ...hours, hours: 24, daysWorked: 3 }] },
    { annexe: 'general', entries: [{ ...hours, hours: 7.33 }] },
    { annexe: '8', endDate: '2026-06-30', entries: [{ ...hours, hours: 151.67, daysWorked: 22 }] },
  ])('accepts %o', (changes) => {
    expect(refused(changes)).toBeUndefined();
  });

  it.each([
    ['label', { label: 'a'.repeat(101) }],
    ['endDate', { endDate: '2026-05-31' }],
    ['startDate', { startDate: '0026-06-01' }],
    ['entries', { entries: [] }],
    ['entries.0.date', { entries: [{ ...day, date: '2026-05-31' }] }],
    ['entries.1.date', { entries: [day, { ...day, date: '2026-06-04' }] }],
    ['entries.0.basis', { annexe: '8' }],
    ['entries.0.basis', { annexe: 'teaching' }],
    ['entries.0.hours', { entries: [{ ...day, hours: 8 }] }],
    ['entries.0.hours', { entries: [{ ...hours, hours: null }] }],
    ['entries.0.hours', { entries: [{ ...hours, hours: 0 }] }],
    ['entries.0.hours', { entries: [{ ...hours, hours: 7.333 }] }],
    ['entries.0.hours', { entries: [{ ...hours, hours: 24.5 }] }],
    ['entries.0.daysWorked', { entries: [{ ...day, daysWorked: 2 }] }],
    ['entries.0.daysWorked', { entries: [{ ...hours, daysWorked: 4 }] }],
    ['entries.0.grossCents', { entries: [{ ...day, grossCents: 10.5 }] }],
    [
      'entries.1.id',
      {
        entries: [
          { ...day, id: 'a' },
          { ...day, id: 'a' },
        ],
      },
    ],
  ])('refuses %s in %o', (path, changes) => {
    expect(refused(changes)).toEqual([path]);
  });
});
