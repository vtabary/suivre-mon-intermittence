/** Value that applies from a day, until the next one. */
export interface DatedValue {
  from: string;
  value: number;
}

/** Value that applies on a day. Before the first one or after the last one, the closest known. */
export function valueOn(values: readonly [DatedValue, ...DatedValue[]], date: string): number {
  const [first, ...others] = values;
  return others.reduce((current, one) => (one.from <= date ? one : current), first).value;
}
