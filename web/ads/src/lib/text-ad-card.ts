/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The same drawing code the ad script uses on websites, so a preview looks like the real ad.
 * Copied from the backend: `api/ads-api/src/modules/delivery/text-ad-card.ts`. Change both together.
 */
export function textAdCard(doc: any, ad: any, dark: boolean) {
  const width = ad.width > 0 ? ad.width : 300;
  const height = ad.height > 0 ? ad.height : 250;
  const strip = height <= 50;
  const row = height <= 100 && width > 400;
  const large = height > 100;
  const roomy = width > 600 && large;
  const ink = dark ? '#FFFFFF' : '#171B2A';
  const soft = dark ? '#CBD5E1' : '#475569';
  const line = dark ? '#64748B' : '#CBD5E1';
  const pad = strip ? 3 : large ? 14 : 7;

  function add(parent: any, tag: string, css: string, text?: string) {
    const element = doc.createElement(tag);
    element.style.cssText = css;
    if (text) element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  const card = doc.createElement('div');
  card.setAttribute('data-cf-text-ad', width + 'x' + height);
  card.style.cssText = 'position:relative;box-sizing:border-box;display:block;width:100%;max-width:' + width + 'px;min-height:' + height +
    'px;margin:0 auto;padding:0;overflow:hidden;border:1px solid ' + line + ';border-radius:8px;background:' + (dark ? '#171B2A' : '#FFFFFF') +
    ";font-family:Poppins,Arial,Helvetica,sans-serif;font-size:16px;text-align:start;";
  const safe = typeof ad.clickUrl === 'string' && /^https?:\/\//i.test(ad.clickUrl);
  const link = add(card, safe ? 'a' : 'div', 'box-sizing:border-box;display:flex;align-items:center;width:100%;min-height:' + (height - 2) +
    'px;padding:' + pad + 'px ' + (large ? pad : 32) + 'px ' + pad + 'px ' + (large ? pad : 10) + 'px;color:' + ink + ';text-decoration:none;');
  if (safe) {
    link.href = ad.clickUrl;
    link.target = '_blank';
    link.rel = 'sponsored noopener noreferrer';
  }
  const content = add(link, 'span', 'display:flex;flex:1 1 auto;min-width:0;' + (row ? 'flex-direction:row;align-items:center;gap:16px;' : 'flex-direction:column;gap:' + (large ? '0.5em;' : strip ? '0;' : '0.2em;')));
  const words = add(content, 'span', 'display:flex;flex-direction:column;flex:1 1 auto;min-width:0;gap:' + (large ? '0.5em;' : '0;'));

  const top = add(words, 'span', 'display:flex;align-items:center;gap:6px;min-width:0;color:' + soft + ';font-size:12px;line-height:16px;' + (large ? 'padding-inline-end:24px;' : ''));
  const label = add(top, 'span', 'flex:none;border:1px solid ' + soft + ';border-radius:4px;padding:0 4px;color:' + ink + ';font-size:11px;font-weight:700;line-height:14px;', 'Ad');
  label.setAttribute('data-cf-ad-label', 'true');
  if (ad.siteName) add(top, 'span', 'min-width:0;overflow-wrap:anywhere;direction:ltr;', ad.siteName);

  const headline = add(words, 'span', 'display:block;color:' + ink + ';font-weight:600;line-height:1.25;overflow-wrap:anywhere;font-size:' +
    (roomy ? '1.5em' : large ? '1.25em' : strip ? '0.8125em' : row ? '1.0625em' : '0.875em') + ';', ad.headline || '');
  headline.dir = 'auto';
  if (ad.bodyText && (large || row)) {
    const body = add(words, 'span', 'display:block;color:' + soft + ';font-weight:400;line-height:1.4;overflow-wrap:anywhere;font-size:' + (roomy ? '1em' : '0.875em') + ';', ad.bodyText);
    body.dir = 'auto';
  }
  if (ad.ctaText && !strip) {
    const button = add(content, 'span', 'flex:none;align-self:' + (row ? 'center' : 'flex-start') + ';max-width:100%;box-sizing:border-box;border-radius:6px;background:#D4143A;color:#FFFFFF;font-weight:600;line-height:1.3;overflow-wrap:anywhere;' +
      (large ? 'padding:0.5em 1em;font-size:0.875em;margin-top:0.25em;' : row ? 'padding:0.5em 1em;font-size:0.875em;' : 'padding:0.15em 0.75em;font-size:0.8125em;'), ad.ctaText);
    button.dir = 'auto';
  }

  return {
    card,
    /** Call once the card is on the page. Long words get smaller first; after that the box grows. */
    fit() {
      for (let size = 16; size >= 13; size--) {
        card.style.fontSize = size + 'px';
        if (content.offsetHeight + pad * 2 + 2 <= height) return;
      }
    },
  };
}
