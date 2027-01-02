/** Limits and buttons come from the server with the creation capabilities. Null there means text ads are closed. */
export type TextAdRules = { headlineMax: number; bodyMax: number; buttons: string[] };
export type TextAdWords = { headline: string; bodyText: string; ctaText: string; destinationUrl: string };

/** Letters as a person counts them: "ẹ́" is one. */
export function countLetters(text: string): number {
  const clean = text.normalize('NFC').replace(/\s+/g, ' ').trim();
  return typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(clean)].length : [...clean].length;
}

/** What stops this text ad from being sent, or null. The server checks again. */
export function textAdProblem(ad: TextAdWords, rules: TextAdRules): string | null {
  if (!ad.headline.trim()) return 'Write a headline.';
  if (countLetters(ad.headline) > rules.headlineMax) return `Make the headline ${rules.headlineMax} letters or fewer.`;
  if (countLetters(ad.bodyText) > rules.bodyMax) return `Make the text ${rules.bodyMax} letters or fewer.`;
  try {
    const url = new URL(ad.destinationUrl.trim());
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
  } catch {
    return 'Enter a website link that starts with https://.';
  }
  return null;
}

/** The website name shown on the ad. A long name keeps its real ending. */
export function adSiteName(destinationUrl: string, max = 30): string {
  try {
    const host = new URL(destinationUrl.trim()).hostname.replace(/^www\./, '');
    return host.length > max ? '…' + host.slice(1 - max) : host;
  } catch {
    return '';
  }
}
