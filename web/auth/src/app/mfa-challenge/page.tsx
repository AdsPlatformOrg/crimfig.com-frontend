'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { getMfaChallengeCopy, getMfaProblemCopy } from '@/lib/auth-copy';
import { authEntryLink } from '@/lib/auth-entry';
import { loginDestination } from '@/lib/login-return';
import { clearMfaChallenge, MfaError, normaliseSignInCode, readMfaChallenge, readSentEmailCode, readSignInMethods, requestMfaReset, sendEmailCode, type SentEmailCode, validBackupCode, verifyEmailCode, verifySignInCode } from '@/lib/mfa';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { publishedLocales } from '../../../../../shared/ui/localization/locale';
import { CodeInput } from '../../../../../shared/ui/code-input/CodeInput';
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
  const [working, setWorking] = useState<'' | 'verify' | 'reset' | 'send'>('');
  const [methods, setMethods] = useState({ app: true, email: false }), [byEmail, setByEmail] = useState(false), [byBackup, setByBackup] = useState(false);
  const [sent, setSent] = useState<SentEmailCode | null>(null), [secondsLeft, setSecondsLeft] = useState(0);
  const busy = useRef(false), alive = useRef(true), opened = useRef(false), leaving = useRef(false), input = useRef<HTMLInputElement>(null);

  async function run(kind: 'verify' | 'reset' | 'send', work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true; setWorking(kind); setError('');
    try { await work(); }
    catch (problem) {
      const kindOf = problem instanceof MfaError ? problem.problem : 'unavailable';
      if (kindOf === 'expired') clearMfaChallenge();
      if (alive.current) { if (kindOf === 'expired') setState('expired'); else { setError(problems[kindOf]); setCode(''); } }
    } finally { if (!leaving.current) { busy.current = false; if (alive.current) setWorking(''); } }
  }
  const send = () => run('send', async () => { const next = await sendEmailCode(); if (alive.current) { setCode(''); setSent(next); } });
  function chooseEmail() {
    const earlier = readSentEmailCode();
    setByEmail(true); setByBackup(false); setCode(''); setError(''); setSent(earlier);
    if (!earlier) void send();
  }

  useEffect(() => {
    alive.current = true;
    if (!opened.current) {
      opened.current = true;
      setSearch(window.location.search);
      const available = readSignInMethods(), ready = readMfaChallenge() !== null;
      setMethods(available); setState(ready ? 'ready' : 'expired');
      // With no authenticator there is nothing to choose, so the code is sent straight away.
      if (ready && !available.app) chooseEmail();
    }
    return () => { alive.current = false; };
    // Runs once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!sent) return;
    const count = () => setSecondsLeft(Math.max(0, Math.ceil((sent.resendAt - Date.now()) / 1000)));
    count(); const timer = window.setInterval(count, 1000);
    return () => window.clearInterval(timer);
  }, [sent]);

  // The field is disabled while a request runs, so focus returns to it afterwards.
  useEffect(() => { if (sent && working === '') input.current?.focus(); }, [sent, working]);

  const verify = (event: React.FormEvent) => {
    event.preventDefault();
    if (byBackup ? !validBackupCode(code) : !/^\d{6}$/.test(code)) { setError(byBackup ? copy.enterBackup : byEmail ? copy.emailEnterCode : copy.enterCode); return; }
    void run('verify', async () => { await (byEmail ? verifyEmailCode(code) : verifySignInCode(code));
      // Stays busy while the next page opens, so the code cannot be sent again.
      leaving.current = true; window.location.assign(loginDestination(new URLSearchParams(window.location.search))); });
  };

  const chooseAppOrBackup = (backup: boolean) => { setByEmail(false); setByBackup(backup); setCode(''); setError(''); };
  const described = error ? 'mfa-code-help mfa-code-error' : 'mfa-code-help';

  return <main className="auth-entry" data-theme="light"><Card className="auth-entry-card">
    {publishedLocales.length > 1 && <LanguagePicker publishedOnly />}
    <AuthBrandHeader appearance="light" title={copy.title} subtitle={state === 'ready' ? (byEmail ? copy.emailSubtitle : byBackup ? copy.backupSubtitle : copy.subtitle) : undefined} />
    {state === 'loading' && <p role="status">{copy.loading}</p>}
    {state === 'expired' && <Alert variant="destructive">{copy.expiredError}</Alert>}
    {state === 'requested' && <Alert variant="success">{copy.resetRequested}</Alert>}
    {state === 'ready' && <>
      {error && <Alert variant="destructive" id="mfa-code-error">{error}</Alert>}
      {byEmail && !error && (working === 'send' ? <p className="auth-entry-status" role="status">{copy.emailSending}</p> : sent && <Alert variant="success">{copy.emailSent.replace('{email}', sent.sentTo)}</Alert>)}
      {(!byEmail || sent) && <form onSubmit={verify} aria-busy={working !== ''}>
        <div>
          <label htmlFor="mfa-code">{byEmail ? copy.emailCodeLabel : byBackup ? copy.backupLabel : copy.codeLabel}</label>
          {byBackup
            ? <Input key="backup" id="mfa-code" autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} required value={code} aria-describedby={described} aria-invalid={error ? true : undefined}
              onChange={event => setCode(normaliseSignInCode(event.target.value))} disabled={working !== ''} />
            : <CodeInput key={byEmail ? 'email' : 'app'} id="mfa-code" ref={input} autoSubmit required value={code} aria-describedby={described} aria-invalid={error ? true : undefined} onChange={setCode} disabled={working !== ''} />}
          <p id="mfa-code-help" className="auth-entry-help">{byEmail ? copy.emailCodeHelp : byBackup ? copy.backupHelp : copy.codeHelp}</p>
        </div>
        <Button type="submit" loading={working === 'verify'} disabled={working !== ''}>{working === 'verify' ? copy.verifying : copy.verify}</Button>
      </form>}
      {byEmail && <div className="auth-entry-choices">
        <Button type="button" variant={sent ? 'outline' : 'default'} loading={working === 'send'} disabled={working !== '' || secondsLeft > 0} onClick={() => void send()}>
          {sent ? copy.emailResend : copy.emailSend}{secondsLeft > 0 && ` (${secondsLeft}s)`}</Button>
        {methods.app && <Button type="button" variant="ghost" disabled={working !== ''} onClick={() => chooseAppOrBackup(false)}>{copy.useApp}</Button>}
      </div>}
      {byBackup && <div className="auth-entry-choices"><Button type="button" variant="ghost" disabled={working !== ''} onClick={() => chooseAppOrBackup(false)}>{copy.useApp}</Button></div>}
      {!byEmail && <>
        {methods.email && <div className="auth-entry-choices"><Button type="button" variant="outline" disabled={working !== ''} onClick={chooseEmail}>{copy.useEmail}</Button></div>}
        <details className="auth-entry-help">
          <summary style={{ minHeight: 44, cursor: 'pointer', display: 'flex', alignItems: 'center' }}>{copy.lostAccess}</summary>
          <p>{copy.lostHelp}</p>
          <div className="auth-entry-choices">
          {!byBackup && <Button type="button" variant="outline" disabled={working !== ''} onClick={() => chooseAppOrBackup(true)}>{copy.useBackup}</Button>}
          <Button type="button" variant="outline" loading={working === 'reset'} disabled={working !== ''}
            onClick={() => void run('reset', async () => { await requestMfaReset(); clearMfaChallenge(); if (alive.current) setState('requested'); })}>{copy.requestReset}</Button>
          </div>
        </details>
      </>}
    </>}
    <p className="auth-entry-footer"><Link href={authEntryLink('/login', search)} onClick={clearMfaChallenge}>{copy.backToSignIn}</Link></p>
  </Card></main>;
}
