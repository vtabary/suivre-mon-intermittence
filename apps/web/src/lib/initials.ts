/** Initials shown for an account, from its address: it is the only name that an account has. */
export function initialsOf(email: string): string {
  const [name = ''] = email.split('@');
  const words = name.split(/[^\p{L}\p{N}]+/u).filter((word) => word !== '');
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}
