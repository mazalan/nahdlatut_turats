/**
 * Escapes LIKE/ILIKE wildcards (`%`, `_`) and the escape character itself so user input is
 * matched literally. PostgreSQL's default LIKE escape character is the backslash.
 */
export function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, '\\$&');
}

/** `%input%` pattern for a literal "contains" match with ILIKE. */
export function containsPattern(raw: string): string {
  return `%${escapeLikePattern(raw)}%`;
}
