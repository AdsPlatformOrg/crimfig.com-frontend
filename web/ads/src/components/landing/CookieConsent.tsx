'use client';

import { useEffect, useRef, useState } from 'react';
import { readCookieChoice, saveCookieChoice, type CookieChoice } from '../../lib/cookie-choice';
import { clearGoogleAdCookies, dropGoogleTagOnLeave, googleTagLoaded, loadGoogleTag } from '../../lib/google-tag';
import { Button } from '../ui/button';
import { usePreviewCopy } from './usePreviewCopy';

const SETTINGS_HASH = '#cookie-settings';

/** The one cookie popup: it explains our cookies and asks before the Google tag loads. */
export function CookieConsent() {
  const copy = usePreviewCopy();
  const [open, setOpen] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const openedByVisitor = useRef(false);

  useEffect(() => {
    // Old console links are on their way to the dashboard.
    if (new URLSearchParams(window.location.search).get('view') === 'console') return;
    const showSettings = () => {
      if (window.location.hash !== SETTINGS_HASH) return;
      openedByVisitor.current = true;
      setOpen(true);
      title.current?.focus();
    };
    const choice = readCookieChoice();
    if (choice === 'accepted') loadGoogleTag();
    else clearGoogleAdCookies();
    if (choice === null) setOpen(true);
    showSettings();
    window.addEventListener('hashchange', showSettings);
    const stopDropping = dropGoogleTagOnLeave();
    return () => {
      window.removeEventListener('hashchange', showSettings);
      stopDropping();
    };
  }, []);

  useEffect(() => {
    if (open && openedByVisitor.current) title.current?.focus();
  }, [open]);

  const choose = (choice: CookieChoice) => {
    saveCookieChoice(choice);
    setOpen(false);
    // Lets the Cookie settings link open the popup again.
    if (window.location.hash === SETTINGS_HASH) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    if (choice === 'accepted') {
      loadGoogleTag();
      return;
    }
    clearGoogleAdCookies();
    // Only a fresh page load stops a tag that is already running.
    if (googleTagLoaded()) window.location.reload();
  };

  if (!open) return null;
  return (
    <section className="cf-cookie-popup" aria-labelledby="cookie-popup-title">
      <h2 id="cookie-popup-title" ref={title} tabIndex={-1}>{copy('Cookies on CrimFig')}</h2>
      <p>
        {copy('Essential cookies keep CrimFig working. If you accept, we also use Google advertising cookies on this page to measure our ads and show you CrimFig ads on other sites.')}{' '}
        <a href="/cookies">{copy('Read our Cookie Policy')}</a>
      </p>
      <div className="cf-cookie-popup-actions">
        <Button variant="outline" onClick={() => choose('rejected')}>{copy('Reject')}</Button>
        <Button variant="outline" onClick={() => choose('accepted')}>{copy('Accept')}</Button>
      </div>
    </section>
  );
}
