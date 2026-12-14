/** 3 → "03" — car and item numbers in the Figma mono labels. */
export const pad2 = (n: number) => String(n).padStart(2, '0');

/** "2026-10" → "Oct 2026"; "" or anything unparseable → "". */
export function formatMonth(date: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(date);
  if (!match) return '';
  const when = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return when.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
