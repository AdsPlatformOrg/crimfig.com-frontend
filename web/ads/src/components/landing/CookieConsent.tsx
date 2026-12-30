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
  const [details, setDetails] = useState(false);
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
    <>
      <div className="cf-cookie-popup-dim" aria-hidden="true" />
      <section className="cf-cookie-popup" aria-labelledby="cookie-popup-title">
        <h2 id="cookie-popup-title" ref={title} tabIndex={-1}>{copy('Can we use advertising cookies?')}</h2>
        <p>
          {copy('Sadly, not the kind you eat. These help us see which of our ads work and show you CrimFig ads on other sites. Everything works the same if you say no.')}{' '}
          <a href="/cookies">{copy('Read our Cookie Policy')}</a>
        </p>
        {details && (
          <dl id="cookie-popup-details">
            <div>
              <dt>{copy('Essential')}<span>{copy('Always on')}</span></dt>
              <dd>{copy('Keep you signed in and remember your theme and language.')}</dd>
            </div>
            <div>
              <dt>{copy('Google advertising')}<span>{copy('Your choice')}</span></dt>
              <dd>{copy('Only on this page, and only if you accept.')}</dd>
            </div>
          </dl>
        )}
        <div className="cf-cookie-popup-actions">
          <Button className="cf-cookie-popup-answer" onClick={() => choose('accepted')}>{copy('Accept')}</Button>
          <Button className="cf-cookie-popup-answer" onClick={() => choose('rejected')}>{copy('Reject')}</Button>
          <Button variant="outline" aria-expanded={details} aria-controls={details ? 'cookie-popup-details' : undefined} onClick={() => setDetails(!details)}>
            {copy(details ? 'Hide details' : 'See details')}
          </Button>
        </div>
      </section>
    </>
  );
}
