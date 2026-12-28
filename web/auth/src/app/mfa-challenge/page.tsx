'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { getMfaChallengeCopy, getMfaProblemCopy } from '@/lib/auth-copy';
import { authEntryLink } from '@/lib/auth-entry';
import { loginDestination } from '@/lib/login-return';
import { clearMfaChallenge, MfaError, normaliseSignInCode, readMfaChallenge, requestMfaReset, validSignInCode, verifySignInCode } from '@/lib/mfa';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { publishedLocales } from '../../../../../shared/ui/localization/locale';
import { AuthBrandHeader } from '@/components/AuthBrandHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function MfaChallengePage() {
  const { locale } = useLanguage();
  const copy = getMfaChallengeCopy(locale), problems = getMfaProblemCopy(locale);
  const [code, setCode] = useState(''), [error, setError] = useState(''), [search, setSearch] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'expired' | 'requested'>('loading');
  const [working, setWorking] = useState<'' | 'verify' | 'reset'>('');
  const busy = useRef(false), alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    setSearch(window.location.search);
    setState(readMfaChallenge() ? 'ready' : 'expired');
    return () => { alive.current = false; };
  }, []);

  async function run(kind: 'verify' | 'reset', work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true; setWorking(kind); setError('');
    try { await work(); }
    catch (problem) {
      const kindOf = problem instanceof MfaError ? problem.problem : 'unavailable';
      if (kindOf === 'expired') clearMfaChallenge();
      if (alive.current) { if (kindOf === 'expired') setState('expired'); else { setError(problems[kindOf]); setCode(''); } }
    } finally { busy.current = false; if (alive.current) setWorking(''); }
  }
  const verify = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validSignInCode(code)) { setError(copy.enterCode); return; }
    void run('verify', async () => { await verifySignInCode(code); window.location.assign(loginDestination(new URLSearchParams(window.location.search))); });
  };

  return <main className="auth-entry" data-theme="light"><Card className="auth-entry-card">
    {publishedLocales.length > 1 && <LanguagePicker publishedOnly />}
    <AuthBrandHeader appearance="light" title={copy.title} subtitle={state === 'ready' ? copy.subtitle : undefined} />
    {state === 'loading' && <p role="status">{copy.loading}</p>}
    {state === 'expired' && <Alert variant="destructive">{copy.expiredError}</Alert>}
    {state === 'requested' && <Alert variant="success">{copy.resetRequested}</Alert>}
    {state === 'ready' && <>
      {error && <Alert variant="destructive" id="mfa-code-error">{error}</Alert>}
      <form onSubmit={verify} aria-busy={working !== ''}>
        <div>
          <label htmlFor="mfa-code">{copy.codeLabel}</label>
          <Input id="mfa-code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} required value={code}
            aria-describedby={error ? 'mfa-code-help mfa-code-error' : 'mfa-code-help'} aria-invalid={error ? true : undefined}
            onChange={event => setCode(normaliseSignInCode(event.target.value))} disabled={working !== ''} />
          <p id="mfa-code-help" className="auth-entry-help">{copy.codeHelp}</p>
        </div>
        <Button type="submit" loading={working === 'verify'} disabled={working !== ''}>{working === 'verify' ? copy.verifying : copy.verify}</Button>
      </form>
      <details className="auth-entry-help">
        <summary style={{ minHeight: 44, cursor: 'pointer', display: 'flex', alignItems: 'center' }}>{copy.lostAccess}</summary>
        <p>{copy.lostHelp}</p>
        <Button type="button" variant="outline" loading={working === 'reset'} disabled={working !== ''}
          onClick={() => void run('reset', async () => { await requestMfaReset(); clearMfaChallenge(); if (alive.current) setState('requested'); })}>{copy.requestReset}</Button>
      </details>
    </>}
    <p className="auth-entry-footer"><Link href={authEntryLink('/login', search)} onClick={clearMfaChallenge}>{copy.backToSignIn}</Link></p>
  </Card></main>;
}
