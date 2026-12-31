'use client';

import { useEffect, useRef, useState } from 'react';
import { getMfaChallengeCopy, getMfaProblemCopy, getMfaSettingsCopy } from '../lib/auth-copy';
import { confirmMfaSetup, loadMfaStatus, MfaError, type MfaStatus, normaliseSignInCode, startMfaSetup, turnOffMfa, validBackupCode } from '../lib/mfa';
import { CodeInput } from '../../../../shared/ui/code-input/CodeInput';
import { DateTime } from '../../../../shared/ui/datetime/DateTime';
import { useLanguage } from '../../../../shared/ui/localization/LocalizationProvider';
import { PasswordField } from './PasswordField';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';

type Step = 'status' | 'password' | 'scan' | 'codes' | 'off';
const field = { display: 'flex', flexDirection: 'column', gap: 6 } as const, stack = { display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 480 } as const;
const help = { fontSize: 13, color: 'var(--text-secondary)', margin: 0 } as const, label = { fontSize: 14, fontWeight: 500 } as const;

export function MfaSettings() {
  const { locale } = useLanguage();
  const copy = getMfaSettingsCopy(locale), problems = getMfaProblemCopy(locale), backup = getMfaChallengeCopy(locale);
  const [status, setStatus] = useState<MfaStatus | null>(null), [failed, setFailed] = useState(false), [step, setStep] = useState<Step>('status');
  const [password, setPassword] = useState(''), [visible, setVisible] = useState(false), [code, setCode] = useState(''), [byBackup, setByBackup] = useState(false);
  const [setup, setSetup] = useState<{ secret: string; qrCodeDataUrl: string } | null>(null), [codes, setCodes] = useState<string[]>([]);
  const [saved, setSaved] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const flight = useRef(false), alive = useRef(true);

  const load = async () => {
    setFailed(false);
    try { const next = await loadMfaStatus(); if (alive.current) setStatus(next); } catch { if (alive.current) setFailed(true); }
  };
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, []);
  // The fields are off while a request runs, which drops the focus. The code boxes take it back by themselves after a wrong code.
  useEffect(() => { if (!busy && error === problems.password) document.getElementById('mfa-password')?.focus(); }, [busy, error, problems.password]);
  const reset = (next: Step) => { setPassword(''); setVisible(false); setCode(''); setByBackup(false); setError(''); setSetup(null); setCodes([]); setSaved(false); setStep(next); };
  const submit = (work: () => Promise<void>) => async (event: React.FormEvent) => {
    event.preventDefault();
    if (flight.current) return;
    flight.current = true; setBusy(true); setError('');
    try { await work(); }
    catch (problem) {
      if (!alive.current) return;
      const kind = problem instanceof MfaError ? problem.problem : 'unavailable';
      if (kind === 'restart') reset('password');
      setCode(''); setError(problems[kind]);
    } finally { flight.current = false; if (alive.current) setBusy(false); }
  };
  const start = submit(async () => { const next = await startMfaSetup(password); if (alive.current) { setSetup(next); setPassword(''); setVisible(false); setStep('scan'); } });
  const confirm = submit(async () => {
    if (!/^\d{6}$/.test(code)) throw new MfaError('code');
    const next = await confirmMfaSetup(code); if (alive.current) { setSetup(null); setCode(''); setCodes(next); setStep('codes'); }
  });
  const turnOff = submit(async () => {
    if (byBackup ? !validBackupCode(code) : !/^\d{6}$/.test(code)) throw new MfaError('code');
    await turnOffMfa(password, code); if (alive.current) { reset('status'); setStatus(null); await load(); }
  });

  const passwordInput = <div style={field}><label htmlFor="mfa-password" style={label}>{copy.password}</label>
    <PasswordField id="mfa-password" autoComplete="current-password" required maxLength={128} visible={visible} onToggle={() => setVisible(v => !v)}
      value={password} onChange={event => setPassword(event.target.value)} disabled={busy} /></div>;
  const wrong = error && error !== problems.password ? true : undefined, described = error ? 'mfa-setup-help mfa-setup-error' : 'mfa-setup-help';
  const codeInput = <div style={field}><label htmlFor="mfa-setup-code" style={label}>{byBackup ? backup.backupLabel : copy.code}</label>
    {byBackup ? <Input id="mfa-setup-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} required value={code} aria-describedby={described} aria-invalid={wrong}
      onChange={event => setCode(normaliseSignInCode(event.target.value))} disabled={busy} />
      : <CodeInput id="mfa-setup-code" autoSubmit required value={code} aria-describedby={described} aria-invalid={wrong} onChange={setCode} disabled={busy} />}
    <p id="mfa-setup-help" style={help}>{byBackup ? backup.backupHelp : copy.codeHelp}</p></div>;
  const actions = (text: string, destructive = false) => <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
    <Button type="submit" variant={destructive ? 'destructive' : 'default'} loading={busy} disabled={busy}>{busy ? copy.working : text}</Button>
    <Button type="button" variant="outline" disabled={busy} onClick={() => reset('status')}>{copy.cancel}</Button></div>;

  if (failed) return <div style={stack}><Alert variant="destructive">{problems.unavailable}</Alert><div><Button type="button" variant="outline" onClick={() => void load()}>{copy.retry}</Button></div></div>;
  if (!status) return <p role="status" style={help}>{copy.loading}</p>;
  return <div style={stack}>
    {error && <Alert variant="destructive" id="mfa-setup-error">{error}</Alert>}
    {step === 'status' && (status.mfaEnabled ? <>
      <p style={{ margin: 0 }}><strong>{copy.on}</strong></p>
      <p style={help}>{copy.codesLeft.replace('{count}', String(status.backupCodesRemaining))}</p>
      {status.approvalsFrom && Date.parse(status.approvalsFrom) > Date.now() && <p style={help}>{copy.approvalsFrom} <DateTime value={status.approvalsFrom} time /></p>}
      <div><Button type="button" variant="outline" onClick={() => reset('off')}>{copy.turnOff}</Button></div>
    </> : status.enrollmentAvailable ? <><p style={{ margin: 0 }}><strong>{copy.off}</strong></p><div><Button type="button" onClick={() => reset('password')}>{copy.setUp}</Button></div></>
      : <p style={help}>{copy.notAvailable}</p>)}
    {step === 'password' && <form onSubmit={start} style={stack} aria-busy={busy}>{passwordInput}{actions(copy.next)}</form>}
    {step === 'scan' && setup && <form onSubmit={confirm} style={stack} aria-busy={busy}>
      <p style={{ margin: 0 }}>{copy.scan}</p>
      {/* A generated data image; it is never requested from a server. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qrCodeDataUrl} alt={copy.qrAlt} width={200} height={200} style={{ background: '#fff', padding: 8, maxWidth: '100%' }} />
      <p style={help}>{copy.manual} <code style={{ overflowWrap: 'anywhere', color: 'var(--text-primary)' }}>{setup.secret}</code></p>
      {codeInput}{actions(copy.confirm)}
    </form>}
    {step === 'codes' && <>
      <Alert variant="success">{copy.turnedOn}</Alert><p style={{ margin: 0 }}>{copy.saveCodes}</p>
      <ul aria-label={copy.backupCodes} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
        {codes.map(value => <li key={value}><code>{value}</code></li>)}</ul>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}><input type="checkbox" checked={saved} onChange={event => setSaved(event.target.checked)} />{copy.savedCheck}</label>
      <div><Button type="button" disabled={!saved} onClick={() => { reset('status'); setStatus(null); void load(); }}>{copy.done}</Button></div>
    </>}
    {step === 'off' && <form onSubmit={turnOff} style={stack} aria-busy={busy}><p style={{ margin: 0 }}>{copy.offWarning}</p>{passwordInput}{codeInput}
      <div><Button type="button" variant="ghost" disabled={busy} onClick={() => { setByBackup(use => !use); setCode(''); setError(''); }}>{byBackup ? backup.useApp : backup.useBackup}</Button></div>{actions(copy.turnOff, true)}</form>}
  </div>;
}
