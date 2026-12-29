import { describe, expect, it } from 'vitest';
import {
  contractImportSchema,
  contractRequestSchema,
  importMaxContracts,
  importMaxEntries,
  paymentRequestSchema,
} from './contract.ts';

const day = {
  date: '2026-06-01',
  basis: 'day',
  hours: null,
  rehearsal: false,
  grossCents: null,
};
const hours = { ...day, basis: 'hours', hours: 7.5 };
const contract = {
  employerId: 'a',
  label: '',
  annexe: '10',
  status: 'signed',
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
    { annexe: 'general', entries: [{ ...hours, hours: 7.33 }] },
    { annexe: '8', entries: [{ ...hours, hours: 72 }] },
    { annexe: '8', endDate: '2026-06-30', entries: [{ ...hours, hours: 151.67 }] },
  ])('accepts %o', (changes) => {
    expect(refused(changes)).toBeUndefined();
  });

  it.each([
    ['label', { label: 'a'.repeat(101) }],
    // Never chosen: it comes from the end date.
    ['status', { status: 'finished' }],
    ['endDate', { endDate: '2026-05-31' }],
    ['startDate', { startDate: '0026-06-01' }],
    ['entries', { entries: [] }],
    ['entries.0.date', { entries: [{ ...day, date: '2026-05-31' }] }],
    ['entries.1.date', { entries: [day, { ...day, date: '2026-06-04' }] }],
    ['entries.0.basis', { annexe: '8' }],
    ['entries.0.basis', { annexe: 'teaching' }],
    ['entries.0.hours', { entries: [{ ...day, hours: 8 }] }],
    ['entries.0.hours', { entries: [{ ...hours, hours: null }] }],
    ['entries.0.hours', { annexe: '8', entries: [{ ...hours, hours: null }] }],
    ['entries.0.hours', { entries: [{ ...hours, hours: 72.5 }] }],
    ['entries.0.hours', { entries: [{ ...hours, hours: 0 }] }],
    ['entries.0.hours', { entries: [{ ...hours, hours: 7.333 }] }],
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

describe('paymentRequestSchema', () => {
  it.each([
    [{ entryIds: ['a', 'b'], paidOn: '2026-07-05' }, true],
    [{ entryIds: ['a'], paidOn: null }, true],
    [{ entryIds: [], paidOn: null }, false],
    [{ entryIds: ['a'] }, false],
    [{ entryIds: ['a'], paidOn: '0026-07-05' }, false],
    [{ entryIds: ['a'], paidOn: '05/07/2026' }, false],
  ])('checks %o', (body, isValid) => {
    expect(paymentRequestSchema.safeParse(body).success).toBe(isValid);
  });
});

describe('contractImportSchema', () => {
  const entry = { ...day, paidOn: null };
  const imported = { ...contract, employer: { name: 'Théâtre' }, entries: [entry] };
  const accepts = (...contracts: object[]) => contractImportSchema.safeParse({ contracts }).success;

  it('accepts a known employer or the name of a new one, not both', () => {
    expect(accepts(imported, { ...imported, employer: { id: 'a' } })).toBe(true);
    expect(accepts({ ...imported, employer: { id: 'a', name: 'Théâtre' } })).toBe(false);
    expect(accepts({ ...imported, employer: { name: ' ' } })).toBe(false);
  });

  it('applies the rules of a contract', () => {
    expect(accepts({ ...imported, endDate: '2026-05-31' })).toBe(false);
    expect(accepts({ ...imported, entries: [{ ...entry, date: '2026-06-04' }] })).toBe(false);
    expect(accepts({ ...imported, annexe: '8' })).toBe(false);
  });

  it('limits the contracts and their entries', () => {
    expect(accepts()).toBe(false);
    expect(accepts(...Array<object>(importMaxContracts).fill(imported))).toBe(true);
    expect(accepts(...Array<object>(importMaxContracts + 1).fill(imported))).toBe(false);
    const full = { ...imported, entries: Array<object>(250).fill(entry) };
    expect(accepts(...Array<object>(importMaxEntries / 250).fill(full))).toBe(true);
    expect(accepts(...Array<object>(importMaxEntries / 250).fill(full), imported)).toBe(false);
  });
});
