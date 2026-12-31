'use client';
import { useEffect, useState } from 'react';
import { useLanguage } from '../../../../shared/ui/localization/LocalizationProvider';
import { getAuthEntryCopy } from '../lib/auth-copy';
import { consentSession } from '../lib/consent';
import { loginDestination } from '../lib/login-return';
import { useSessionSnapshot } from './SessionGate';
import { Alert } from './ui/alert';
import { Button } from './ui/button';

/** Offers the way on to someone who is still signed in. It never moves them by itself, so another account can still sign in. */
export function AlreadySignedIn() {
  const { locale } = useLanguage();
  const copy = getAuthEntryCopy(locale);
  const { status, signOut } = useSessionSnapshot();
  const [destination, setDestination] = useState('');
  useEffect(() => {
    setDestination(loginDestination(new URLSearchParams(window.location.search)));
    const session = consentSession();
    if (session.getSnapshot().status === 'idle') void session.bootstrap().catch(() => { /* The form still works. */ });
  }, []);
  if (status !== 'authenticated' || signOut || !destination) return null;
  return <div className="auth-entry-actions auth-entry-signed-in">
    <Alert variant="success" role="status">{copy.alreadySignedIn}</Alert>
    <Button asChild><a href={destination}>{copy.continueSignedIn}</a></Button>
    <p className="auth-entry-help">{copy.otherAccount}</p>
  </div>;
}
