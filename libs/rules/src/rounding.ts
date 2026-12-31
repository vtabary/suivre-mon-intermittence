/** Rounds down. The margin absorbs floating-point errors. */
export const truncate = (value: number) => Math.floor(value + 1e-6);
