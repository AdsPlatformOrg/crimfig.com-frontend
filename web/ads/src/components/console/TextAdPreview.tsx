'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Select } from '@/components/ui/select';
import { Field } from '@/components/ui/field';
import { textAdCard } from '../../lib/text-ad-card';
import { adSiteName } from '../../lib/text-ads';
import styles from './TextAdPreview.module.css';

type Words = { headline?: string | null; bodyText?: string | null; ctaText?: string | null; destinationUrl?: string | null };
const main = [[300, 250], [320, 100], [320, 50]] as const;
const more = [[250, 250], [300, 300], [336, 280], [728, 90], [970, 250]] as const;

function Sample({ ad, width, height, dark }: { ad: Words; width: number; height: number; dark: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const { headline, bodyText, ctaText, destinationUrl } = ad;
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    // No link, so a preview never opens or counts anything.
    const drawn = textAdCard(document, { width, height, headline, bodyText, ctaText, siteName: adSiteName(destinationUrl ?? '') }, dark);
    element.replaceChildren(drawn.card);
    drawn.fit();
  }, [headline, bodyText, ctaText, destinationUrl, width, height, dark]);
  return <figure className={styles.sample}>
    <figcaption className="cf-field-hint">{width} × {height}</figcaption>
    {/* Wide sizes scroll inside their own box, never the page. */}
    <div className={styles.scroll} tabIndex={width > 340 ? 0 : undefined} role="group" aria-label={`Preview ${width} by ${height}`}>
      <div ref={host} className={styles.ad} style={{ '--text-ad-width': width + 'px' } as CSSProperties} />
    </div>
  </figure>;
}

/** How a text ad looks in each size. Used by the advertiser's form and by staff review. */
export function TextAdPreview({ ad, allSizes = false }: { ad: Words; allSizes?: boolean }) {
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState(allSizes);
  return <section className={styles.preview} aria-label="Ad preview">
    <Field label="Preview on"><Select value={dark ? 'dark' : 'light'} onChange={event => setDark(event.target.value === 'dark')}>
      <option value="light">A light website</option><option value="dark">A dark website</option>
    </Select></Field>
    {main.map(([width, height]) => <Sample key={`${width}x${height}`} ad={ad} width={width} height={height} dark={dark} />)}
    <details open={open} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className={styles.summary}>Other sizes</summary>
      {open && <div className={styles.preview}>{more.map(([width, height]) => <Sample key={`${width}x${height}`} ad={ad} width={width} height={height} dark={dark} />)}</div>}
    </details>
  </section>;
}
