/** Makes the case, the accents and the kind of apostrophe irrelevant to a comparison. */
export const simplify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replaceAll('’', "'")
    .toLowerCase();
