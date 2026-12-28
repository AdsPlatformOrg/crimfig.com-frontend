'use client';

import React, { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLanguage } from '../localization/LocalizationProvider';
import { formatDate, formatDateTime, formatFullDateTime, MISSING_DATE, parseInstant, REFERENCE_ZONE, referenceDate } from './dates';
import styles from './DateTime.module.css';

const unchanging = () => () => {};
const deviceZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone || REFERENCE_ZONE;
// The server cannot know the viewer's zone, so the first render uses Lagos time.
const serverZone = () => REFERENCE_ZONE;

/**
 * Shows a server time in the zone chosen in the account, or the viewer's device zone, with the full date and time on hover, tap or keyboard focus.
 * Use `popup={false}` inside a link or button. Use `formatDay` for report, schedule and chart days.
 */
export function DateTime({ value, time = false, popup = true }: { value: string | null | undefined; time?: boolean; popup?: boolean }) {
  const { locale, timeZone } = useLanguage();
  const device = useSyncExternalStore(unchanging, deviceZone, serverZone);
  const zone = timeZone ?? device;
  const date = parseInstant(value);
  if (!date) return <>{MISSING_DATE}</>;
  const text = (time ? formatDateTime : formatDate)(date, locale, zone);
  return (
    <time className={styles.time} dateTime={date.toISOString()} data-ref-date={referenceDate(date)}>
      {popup ? <Details text={text} full={formatFullDateTime(date, locale, zone)} /> : text}
    </time>
  );
}

function Details({ text, full }: { text: string; full: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const pinned = useRef(false);
  const wrapper = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const box = panel.current, anchor = wrapper.current?.getBoundingClientRect();
    if (!open || !box || !anchor) return;
    // The top layer keeps the popup clear of scrolling tables and dialogs.
    box.showPopover?.();
    const { width, height } = box.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    box.style.left = Math.max(8, Math.min(anchor.left, clientWidth - width - 8)) + 'px';
    box.style.top = (anchor.bottom + height > clientHeight && anchor.top > height ? anchor.top - height : anchor.bottom) + 'px';
  }, [open, full]);

  useEffect(() => {
    if (!open) return;
    const close = () => { pinned.current = false; setOpen(false); };
    const outside = (event: Event) => { if (!wrapper.current?.contains(event.target as Node)) close(); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation(); // Closes the popup first, not the dialog around it.
      close();
    };
    window.addEventListener('keydown', escape, true);
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('keydown', escape, true);
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <span
      ref={wrapper}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(true); }}
      onPointerLeave={event => { if (event.pointerType === 'mouse' && !pinned.current) setOpen(false); }}
    >
      <button
        type="button"
        className={styles.trigger}
        aria-describedby={open ? id : undefined}
        onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setOpen(true); }}
        onBlur={() => { pinned.current = false; setOpen(false); }}
        onClick={event => {
          event.stopPropagation(); // A date inside a clickable row must not open the row.
          pinned.current = !pinned.current;
          setOpen(pinned.current);
        }}
      >
        {text}
      </button>
      {open && <span ref={panel} id={id} role="tooltip" popover="manual" className={styles.popup}>{full}</span>}
    </span>
  );
}
