export const digitsIn = (text: string) => text.replace(/\D/g, '');

/**
 * Finds a code in pasted or suggested text, such as "123 456" or "Your code is 123456".
 * Returns null when there is none, so a backup code or another number never becomes a wrong code.
 */
export function readCode(text: string, length: number): string | null {
  const joined = text.replace(/[\s-]/g, '');
  if (/^\d+$/.test(joined)) return joined.length <= length ? joined : null;
  const words: string[] = text.match(/[A-Za-z0-9]+/g) ?? [], found = words.filter(word => word.length === length && /^\d+$/.test(word));
  return found.length === 1 ? found[0] : null;
}
