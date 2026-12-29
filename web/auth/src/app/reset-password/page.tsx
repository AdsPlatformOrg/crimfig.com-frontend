'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getApiUrl } from '@/lib/config';
import { getAuthEntryCopy, getResetPasswordCopy } from '@/lib/auth-copy';
import { missingPasswordRequirements } from '@/lib/auth-entry';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { AuthBrandHeader } from '@/components/AuthBrandHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

function ResetPasswordContent() {
  const { locale } = useLanguage();
  const copy = getResetPasswordCopy(locale);
  const rules = getAuthEntryCopy(locale);
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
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

    if (!token) {
      setError(copy.missingTokenError);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(getApiUrl('/api/v1/auth/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || copy.failedError);

      setSuccess(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-centered-container">
      <Card className="glass-card" style={{ width: '100%', maxWidth: '420px', padding: '36px' }}>
      <LanguagePicker publishedOnly />
      <AuthBrandHeader
        title={copy.title}
        subtitle={copy.subtitle}
      />

      {error && (
        <Alert variant="destructive" style={{ marginBottom: '20px' }}>
          <span>{error}</span>
        </Alert>
      )}

      {success ? (
        <div>
          <Alert variant="success" style={{ marginBottom: '24px', lineHeight: '1.5' }}>
            <span>{copy.successMessage}</span>
          </Alert>
          <Button asChild className="cf-auth-full-button">
            <Link href="/login">{copy.signInNow}</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div>
            <label htmlFor="new-password" style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: 'var(--color-gray-400)', marginBottom: '6px', letterSpacing: '0.5px' }}>
              {copy.newPasswordLabel}
            </label>
            <Input
              id="new-password"
              type="password"
              className="input-field"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              autoComplete="new-password"
              aria-describedby="new-password-help"
            />
            <p id="new-password-help" className="auth-entry-help">{rules.passwordGuidance}</p>
          </div>

          <div>
            <label htmlFor="confirm-new-password" style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: 'var(--color-gray-400)', marginBottom: '6px', letterSpacing: '0.5px' }}>
              CONFIRM NEW PASSWORD
            </label>
            <Input
              id="confirm-new-password"
              type="password"
              className="input-field"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
          </div>

          <Button type="submit" loading={loading} style={{ marginTop: '8px', width: '100%' }}>
            {loading ? 'Resetting Password...' : 'Reset Password'}
          </Button>
        </form>
      )}
      </Card>
  </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div style={{ color: 'var(--color-gray-400)' }}>Loading reset form...</div>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
