'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getApiUrl } from '@/lib/config';
import { getAuthEntryCopy, getForgotPasswordCopy, getResetPasswordCopy } from '@/lib/auth-copy';
import { missingPasswordRequirements } from '@/lib/auth-entry';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { AuthBrandHeader } from '@/components/AuthBrandHeader';
import { AuthHelpLink } from '@/components/AuthHelpLink';
import { PasswordField } from '@/components/PasswordField';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

function ResetPasswordContent() {
  const { locale } = useLanguage();
  const copy = getResetPasswordCopy(locale);
  const linkCopy = getForgotPasswordCopy(locale);
  const rules = getAuthEntryCopy(locale);
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [visible, setVisible] = useState(false);
  const [badLink, setBadLink] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const missing = missingPasswordRequirements(newPassword);
    if (missing.length) {
      setError(rules.passwordNeeds.replace('{list}', missing.map(item => rules.passwordRequirements[item]).join('; ')));
      setLoading(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(copy.mismatchError);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(getApiUrl('/api/v1/auth/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });

      if (res.ok) {
        setNewPassword('');
        setConfirmPassword('');
        setSuccess(true);
      } else if (res.status === 400) {
        // The password already met every rule here, so the link is what the service refused.
        setBadLink(true);
      } else {
        setError(res.status === 429 ? rules.problems.limited : copy.failedError);
      }
    } catch {
      setError(copy.failedError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <LanguagePicker publishedOnly />
      <AuthBrandHeader appearance="light" title={copy.title} subtitle={success ? undefined : copy.subtitle} />
      {success ? (
        <div className="auth-entry-actions">
          <Alert variant="success">{copy.successMessage}</Alert>
          <Button asChild><Link href="/login">{copy.signInNow}</Link></Button>
        </div>
      ) : !token || badLink ? (
        <div className="auth-entry-actions">
          <Alert variant="destructive">{copy.missingTokenError}</Alert>
          <Button asChild><Link href="/forgot-password">{linkCopy.sendAgain}</Link></Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} aria-busy={loading}>
          <div>
            <label htmlFor="new-password">{copy.newPasswordLabel}</label>
            <PasswordField
              id="new-password"
              visible={visible}
              onToggle={() => setVisible(!visible)}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              autoComplete="new-password"
              aria-describedby="new-password-help"
            />
            <p id="new-password-help" className="auth-entry-help">{rules.passwordGuidance}</p>
          </div>
          <div>
            <label htmlFor="confirm-new-password">{copy.confirmPasswordLabel}</label>
            <PasswordField
              id="confirm-new-password"
              visible={visible}
              onToggle={() => setVisible(!visible)}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              autoComplete="new-password"
            />
          </div>
          {error && <Alert variant="destructive">{error}</Alert>}
          <Button type="submit" loading={loading} disabled={loading}>{loading ? copy.saving : copy.save}</Button>
        </form>
      )}
      {!success && <p className="auth-entry-footer"><Link href="/login">{linkCopy.backToSignIn}</Link></p>}
      <AuthHelpLink />
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="auth-entry" data-theme="light">
      <Card className="auth-entry-card">
        <Suspense fallback={<p role="status" className="auth-entry-help">Loading…</p>}>
          <ResetPasswordContent />
        </Suspense>
      </Card>
    </main>
  );
}
