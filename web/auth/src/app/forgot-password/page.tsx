'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getApiUrl } from '@/lib/config';
import { authEntryLink } from '@/lib/auth-entry';
import { getAuthEntryCopy, getForgotPasswordCopy } from '@/lib/auth-copy';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { AuthBrandHeader } from '@/components/AuthBrandHeader';
import { AuthHelpLink } from '@/components/AuthHelpLink';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function ForgotPasswordPage() {
  const { locale } = useLanguage();
  const copy = getForgotPasswordCopy(locale);
  const problems = getAuthEntryCopy(locale).problems;
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  // Keeps the page someone was opening when they go back to sign in from here.
  const [search, setSearch] = useState('');
  useEffect(() => { setSearch(window.location.search); }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(getApiUrl('/api/v1/auth/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (response.ok) setSubmitted(true);
      else setError(response.status === 429 ? problems.limited : copy.failedError);
    } catch {
      setError(copy.failedError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-entry" data-theme="light">
      <Card className="auth-entry-card">
        <LanguagePicker publishedOnly />
        <AuthBrandHeader appearance="light" title={copy.title} subtitle={submitted ? undefined : copy.subtitle} />
        {submitted ? (
          <div className="auth-entry-actions">
            <Alert variant="success">{copy.sentMessage}</Alert>
            <Button type="button" variant="outline" onClick={() => setSubmitted(false)}>{copy.sendAgain}</Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} aria-busy={loading}>
            <div>
              <label htmlFor="reset-email">{copy.emailLabel}</label>
              <Input id="reset-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </div>
            {error && <Alert variant="destructive">{error}</Alert>}
            <Button type="submit" loading={loading} disabled={loading}>{loading ? copy.sending : copy.sendLink}</Button>
          </form>
        )}
        <p className="auth-entry-footer">{!submitted && `${copy.rememberPassword} `}<Link href={authEntryLink('/login', search)}>{copy.backToSignIn}</Link></p>
        <AuthHelpLink />
      </Card>
    </main>
  );
}
