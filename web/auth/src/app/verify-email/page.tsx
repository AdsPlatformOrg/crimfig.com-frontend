'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { SessionError } from '@crimfig/session';
import { consentSession } from '@/lib/consent';
import { getApiUrl } from '@/lib/config';
import { getVerifyEmailCopy } from '@/lib/auth-copy';
import { confirmEmailResult, type ConfirmEmailResult } from '../../../../../shared/ui/confirm-email/result';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { AuthBrandHeader } from '@/components/AuthBrandHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/** An old link can ask for a new one by itself. Without a usable link, the person must be signed in. */
async function requestLink(token: string | null): Promise<ConfirmEmailResult> {
  if (token) {
    const response = await fetch(getApiUrl('/api/v1/auth/resend-verification-link'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
    });
    const result = await confirmEmailResult(response);
    if (result !== 'error' || response.status >= 500) return result;
  }
  try {
    return await confirmEmailResult(await consentSession().request(new URL('/api/v1/auth/resend-verification', window.location.origin), { method: 'POST' }));
  } catch (error) {
    if (error instanceof SessionError && error.kind === 'anonymous') return 'signin';
    throw error;
  }
}

function VerifyEmailContent() {
  const { locale } = useLanguage();
  const copy = getVerifyEmailCopy(locale);
  const token = useSearchParams().get('token');
  const [state, setState] = useState<'verifying' | 'confirmed' | 'invalid' | 'failed' | 'missingToken'>('verifying');
  const [result, setResult] = useState<Exclude<ConfirmEmailResult, 'confirmed'> | null>(null);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);

  const verify = useCallback(async () => {
    if (!token) { setState('missingToken'); return; }
    setState('verifying');
    try {
      const response = await fetch(getApiUrl(`/api/v1/auth/verify-email?token=${encodeURIComponent(token)}`));
      setState(response.ok ? 'confirmed' : response.status === 400 ? 'invalid' : 'failed');
    } catch { setState('failed'); }
  }, [token]);
  useEffect(() => { void verify(); }, [verify]);

  async function send() {
    if (busy.current) return;
    busy.current = true; setSending(true); setResult(null);
    try {
      const outcome = await requestLink(token);
      if (outcome === 'confirmed') setState('confirmed');
      else setResult(outcome);
    } catch { setResult('error'); }
    finally { busy.current = false; setSending(false); }
  }

  return (
    <>
      <LanguagePicker publishedOnly />
      <AuthBrandHeader title={copy.title} appearance="light" />
      {state === 'verifying' ? <p role="status" className="auth-entry-help">{copy.verifying}</p> : (
        <div className="auth-verify-actions">
          <Alert variant={state === 'confirmed' ? 'success' : state === 'missingToken' ? 'info' : 'destructive'}>{copy[state]}</Alert>
          {state === 'failed' && <Button type="button" onClick={() => void verify()}>{copy.tryAgain}</Button>}
          {(state === 'invalid' || state === 'missingToken') && <Button type="button" loading={sending} disabled={sending} onClick={() => void send()}>{sending ? copy.sending : copy.sendLink}</Button>}
          <p role="status" className="auth-verify-result">{state !== 'confirmed' && result && copy[result]}</p>
          <Button asChild variant={state === 'confirmed' ? 'default' : 'outline'}><Link href="/login">{state === 'confirmed' ? copy.continue : copy.signInButton}</Link></Button>
        </div>
      )}
    </>
  );
}

export default function VerifyEmailPage() {
  return (
    <main className="auth-entry auth-verify-email" data-theme="light">
      <Card className="auth-entry-card">
        <Suspense fallback={<p role="status" className="auth-entry-help">Confirming your email…</p>}>
          <VerifyEmailContent />
        </Suspense>
      </Card>
    </main>
  );
}
