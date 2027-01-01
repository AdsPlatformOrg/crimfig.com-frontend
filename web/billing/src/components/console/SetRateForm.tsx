'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { type Authenticator, confirmRate, enterRate, loadAuthenticator, needsSecondLook, type NewRate, type RateStatus, SPREAD } from '../../lib/withdrawal-pauses';
import { CodeInput } from '../../../../../shared/ui/code-input/CodeInput';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import css from './AdminPages.module.css';

const naira = (rate: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(rate);
/** Why this admin cannot use a code now. */
export function AuthenticatorNote({ access }: { access: Authenticator | null }) {
  return access && access.authenticator !== 'ready' ? <Alert variant="warning"><AlertDescription>{access.authenticator === 'waiting' ? <>Your authenticator app is too new. You can do this from <DateTime value={access.readyFrom!} time />.</> : blocked[access.authenticator]}</AlertDescription></Alert> : null;
}
const blocked: Record<string, string> = {
  missing: 'Set up your authenticator app under Security in your CrimFig account first. You can do this 48 hours after that.',
  not_allowed: 'Your account cannot use an authenticator app yet. Ask another Platform Admin to do this.',
};

/** One Platform Admin enters the market rate, with an authenticator code for exactly that rate. Another one must approve it. */
export function SetRateForm({ last, official, onCancel, onSet }: { last: NonNullable<RateStatus['last']> | null; official: number | null; onCancel: () => void; onSet: (done: string) => Promise<void> }) {
  const id = useId(), [value, setValue] = useState(''), [sure, setSure] = useState(false), [code, setCode] = useState('');
  const [access, setAccess] = useState<Authenticator | null>(null), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false), [flagged, setFlagged] = useState(false);
  // The request stays the same while nothing in it changes, so a lost answer can be tried again safely.
  const request = useRef<NewRate | null>(null), [confirmed, setConfirmed] = useState(false), flight = useRef(false);
  const check = () => { setError(null); loadAuthenticator().then(setAccess, () => setError('Your authenticator could not be checked. Cancel and try again.')); };
  useEffect(check, []);
  const typed = /^[1-9]\d{1,5}(\.\d{1,2})?$/.test(value) ? Number(value) : null, base = last?.rate ?? null;
  const far = typed !== null && (flagged || needsSecondLook(typed, base, official)), change = typed !== null && base !== null ? (typed - base) / base * 100 : null;
  const edit = (next: () => void) => { next(); setConfirmed(false); request.current = null; };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (flight.current || typed === null || (far && !sure) || (!confirmed && code.length !== 6)) return;
    flight.current = true; setBusy(true); setError(null);
    const input = request.current ??= { requestId: crypto.randomUUID(), rate: value, replaces: last?.rateId ?? null, largeChange: far };
    let ok = confirmed;
    try {
      if (!ok) { await confirmRate(input, code); ok = true; setConfirmed(true); }
      await enterRate(input);
      await onSet('Sent for approval. The rate is used when another Platform Admin approves it.');
    } catch (problem) {
      // A refused answer ends this request. Without an answer, the same request is sent again.
      const status = (problem as { status?: number }).status;
      if (ok && status && status < 500) { setConfirmed(false); request.current = null; if (!input.largeChange && /far from/.test((problem as Error).message)) setFlagged(true); }
      setError(problem instanceof Error ? problem.message : 'This could not be confirmed. Try again.');
    } finally { setCode(''); flight.current = false; setBusy(false); }
  };
  return <form className={`${css.stack} ${css.narrow}`} aria-label="Set rate by hand" onSubmit={submit}>
    <AuthenticatorNote access={access} />
    {error && <Alert variant="destructive" id={`${id}-error`}><AlertDescription>{error}</AlertDescription></Alert>}
    <label htmlFor={`${id}-rate`}>Market rate for $1, in naira</label>
    <Input id={`${id}-rate`} inputMode="decimal" autoComplete="off" required value={value} disabled={busy} aria-describedby={`${id}-help`} onChange={event => edit(() => { setValue(event.target.value.replace(/[,\s₦]/g, '')); setSure(false); setFlagged(false); })} />
    <p id={`${id}-help`} className={css.quiet}>{last ? `Last rate: ${naira(last.rate)}. ` : ''}We add 1.5% for payments and take off 1.5% for withdrawals. Another Platform Admin must approve it.</p>
    {typed !== null && <p role="status" className={css.text}>Payments: <strong>{naira(typed * (1 + SPREAD))}</strong>. Withdrawals: <strong>{naira(typed * (1 - SPREAD))}</strong>.{change !== null && <> {Math.abs(change) < 0.05 ? 'Same as the last rate.' : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change).toFixed(1)}% from the last rate.`}</>}</p>}
    {far && <><Alert variant="warning"><AlertDescription>{base === null ? 'There is no last rate to compare this with.' : Math.abs(typed! - base) > base * 0.05 ? 'This is more than 5% away from the last rate.' : official === null ? 'The official rate could not be loaded to compare this with.' : typed! < official || typed! > official * 1.15 ? `This is far from the official rate of ${naira(official)}.` : 'This is far from the last rate or the official rate.'} Check every digit.</AlertDescription></Alert>
      <label className={css.row}><input type="checkbox" checked={sure} disabled={busy} onChange={event => edit(() => setSure(event.target.checked))} />I checked this rate and it is right</label></>}
    {access?.authenticator === 'ready' && !confirmed && <><label htmlFor={`${id}-code`}>Code from your authenticator app</label>
      <CodeInput id={`${id}-code`} required value={code} disabled={busy} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} onChange={setCode} /></>}
    <div className={css.row}><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>
      <Button type="submit" loading={busy} disabled={busy || access?.authenticator !== 'ready' || typed === null || (far && !sure) || (!confirmed && code.length !== 6)}>{confirmed ? 'Try again' : 'Ask for approval'}</Button></div>
  </form>;
}
