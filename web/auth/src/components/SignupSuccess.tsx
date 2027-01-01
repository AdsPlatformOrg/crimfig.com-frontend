'use client';

import { useEffect, useRef, useState } from 'react';
import { readSharedCookieChoice } from '../../../../shared/ui/cookie-choice';
import { dropGoogleTagOnLeave, googleTagLoaded, loadGoogleTag } from '../../../../shared/ui/google-tag';
import { useLanguage } from '../../../../shared/ui/localization/LocalizationProvider';
import { getAuthEntryCopy } from '../lib/auth-copy';
import { clearRefusedGoogleAdCookies } from '../lib/google-ad-choice';
import { takeSignupSuccess } from '../lib/signup-success';
import { AuthBrandHeader } from './AuthBrandHeader';
import { AuthHelpLink } from './AuthHelpLink';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Card } from './ui/card';

/** Shown once an account is created. Google counts this page, so it holds no form and no personal details. */
export function SignupSuccess() {
  const language = useLanguage();
  const [arrival, setArrival] = useState<ReturnType<typeof takeSignupSuccess>>(null);
  const started = useRef(false);

  useEffect(() => {
    const stopDropping = dropGoogleTagOnLeave();
    if (!started.current) {
      started.current = true;
      clearRefusedGoogleAdCookies();
      const found = takeSignupSuccess();
      // Nobody signed up in this tab, so there is nothing to confirm here.
      if (!found) window.location.replace('/login');
      else {
        setArrival(found);
        if (found.isNew && readSharedCookieChoice() === 'accepted') loadGoogleTag();
      }
    }
    // Back can bring the whole page back with the tag still in it. A fresh load has no tag.
    const onReturn = (event: PageTransitionEvent) => {
      if (event.persisted && googleTagLoaded()) window.location.reload();
    };
    window.addEventListener('pageshow', onReturn);
    return () => {
      window.removeEventListener('pageshow', onReturn);
      stopDropping();
    };
  }, []);

  if (!arrival) return <main className="auth-entry" data-theme="light" aria-busy="true" />;
  const locale = arrival.locale ?? language.locale;
  const copy = getAuthEntryCopy(locale);
  return (
    <main className="auth-entry" data-theme="light" lang={locale}>
      <Card className="auth-entry-card">
        <AuthBrandHeader appearance="light" title={copy.accountCreatedTitle} />
        <div className="auth-entry-actions">
          <Alert variant="success" role="status">{copy.accountCreated}</Alert>
          {/* The return address is added on click, so it is never in the page for Google's tag to read. */}
          <Button asChild>
            <a href="/login" onClick={(event) => { event.preventDefault(); window.location.assign(arrival.signInLink); }}>{copy.signInButton}</a>
          </Button>
        </div>
        <AuthHelpLink locale={locale} />
      </Card>
    </main>
  );
}
