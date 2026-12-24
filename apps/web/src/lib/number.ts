/** Reads a positive number typed with up to two decimals. Returns `NaN` when it is not one. */
export function parseDecimal(text: string): number {
  const compact = text.replace(/\s/g, '');
  return /^\d+([.,]\d{1,2})?$/.test(compact) ? Number(compact.replace(',', '.')) : NaN;
}

const decimalFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const euroFormat = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

export const formatDecimal = (value: number) => decimalFormat.format(value);
export const formatCents = (cents: number) => euroFormat.format(cents / 100);
