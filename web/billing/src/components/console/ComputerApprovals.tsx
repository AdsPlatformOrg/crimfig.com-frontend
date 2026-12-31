'use client';

import React, { useEffect, useRef, useState } from 'react';
import { approveComputer, type ComputerOverview, KEY_ENDING, refuseComputer, removeComputer } from '../../lib/approval-computers';
import { useDialog } from '../../lib/use-dialog';
import { CodeInput } from '../../../../../shared/ui/code-input/CodeInput';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';

type Choice = { kind: 'approve' | 'refuse' | 'remove'; id: string; email: string; own?: boolean };
const stack = { display: 'flex', flexDirection: 'column', gap: 12 } as const, row = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' } as const;
const quiet = { margin: 0, fontSize: 13, color: 'var(--text-secondary)' } as const, item = { ...stack, gap: 8, padding: '16px 0', borderBottom: '1px solid var(--border-subtle)' } as const;
const list = { listStyle: 'none', margin: 0, padding: 0 } as const, wrap = { margin: 0, overflowWrap: 'anywhere' } as const;
const words = { approve: ['Approve this computer', 'Approve'], refuse: ['Refuse this computer', 'Refuse'], remove: ['Remove this computer', 'Remove'] } as const;

/** A wrong key ID does not use up the code, so only the key ID has to be entered again. */
const keyRejected = (message: string) => /key ID does not match/.test(message);

/** Another admin's computers: waiting for a decision, and registered. The key ID is never sent here, so the approver has to ask for it. */
export function ComputerApprovals({ overview, onChanged }: { overview: ComputerOverview; onChanged: () => Promise<void> }) {
  const [choice, setChoice] = useState<Choice | null>(null), [code, setCode] = useState(''), [ending, setEnding] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null), flight = useRef(false);
  const close = () => { if (flight.current) return; setChoice(null); setCode(''); setEnding(''); setError(null); };
  const panel = useDialog(!!choice, close);
  // The fields are off while a request runs, which drops the focus. Put it back where the next try starts.
  useEffect(() => { if (error && !busy) panel.current?.querySelector<HTMLInputElement>(keyRejected(error) ? '#computer-ending' : '#computer-code')?.focus(); }, [error, busy, panel]);
  const needsCode = !!choice && (choice.kind === 'approve' || (choice.kind === 'remove' && !choice.own));
  if (!overview.waiting.length && !overview.registered.length && !done) return null;

  const open = (next: Choice) => { setDone(null); setError(null); setCode(''); setEnding(''); setChoice(next); };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!choice || flight.current) return;
    flight.current = true; setBusy(true); setError(null);
    try {
      if (choice.kind === 'approve') await approveComputer(choice.id, code, ending); else if (choice.kind === 'refuse') await refuseComputer(choice.id); else await removeComputer(choice.id, needsCode ? code : undefined);
      setDone(choice.kind === 'approve' ? `Approved the computer for ${choice.email}. It can be used 48 hours after it is registered, by someone with Withdrawal approvals access.` : choice.kind === 'refuse' ? `Refused the computer for ${choice.email}.` : `Removing the computer for ${choice.email}. This usually takes under a minute.`);
      setChoice(null); setEnding(''); setCode('');
    } catch (problem) {
      const message = problem instanceof Error ? problem.message : 'This could not be confirmed. Refresh to check.';
      setError(message); if (!keyRejected(message)) setCode('');
    } finally { flight.current = false; setBusy(false); }
    // The list also shows when a request was closed by too many wrong tries.
    await onChanged();
  };
  const ready = overview.authenticator === 'ready', name = (who: { name: string | null; email: string }) => <strong>{who.name ? `${who.name}, ` : ''}{who.email}</strong>;
  return <Card style={{ marginBottom: 24 }}>
    <CardHeader><CardTitle>Approval computers</CardTitle></CardHeader>
    <CardContent style={stack}>
      {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}
      {!ready && <Alert variant="warning"><AlertDescription>{overview.authenticator === 'missing' ? 'Set up your authenticator app under Security in your CrimFig account. You can approve 48 hours after that.' : <>Your authenticator app is too new. You can approve from <DateTime value={overview.authenticatorReadyFrom} time />.</>}</AlertDescription></Alert>}
      {!overview.registrationRunning && <Alert variant="warning"><AlertDescription>Computers cannot be registered or removed right now. You can still refuse a request. A removal is saved and happens when this works again.</AlertDescription></Alert>}
      {overview.waiting.length > 0 && <section aria-labelledby="computers-waiting"><h3 id="computers-waiting" style={{ margin: 0, fontSize: 16 }}>Waiting for approval</h3>
        <ul style={list}>{overview.waiting.map(who => <li key={who.id} style={item}>
          <p style={wrap}>{name(who)}</p><p style={quiet}>Asked <DateTime value={who.requestedAt} time />. Ends <DateTime value={who.expiresAt} time />.</p>
          {who.samePerson ? <p style={wrap}>This is your own other account. A different person must decide.</p> : <div style={row}>
            <Button type="button" size="sm" disabled={busy || !ready || !overview.registrationRunning} aria-label={`Approve the computer for ${who.email}`} onClick={() => open({ kind: 'approve', id: who.id, email: who.email })}>Approve</Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} aria-label={`Refuse the computer for ${who.email}`} onClick={() => open({ kind: 'refuse', id: who.id, email: who.email })}>Refuse</Button></div>}
        </li>)}</ul></section>}
      {overview.registered.length > 0 && <section aria-labelledby="computers-registered"><h3 id="computers-registered" style={{ margin: 0, fontSize: 16 }}>Registered</h3>
        <ul style={list}>{overview.registered.map(who => <li key={who.id} style={item}>
          <div style={row}><p style={wrap}>{name(who)}</p>{who.own && <Badge variant="outline">You</Badge>}{who.state === 'removing' && <Badge variant="outline">Being removed</Badge>}</div>
          {who.usableFrom && Date.parse(who.usableFrom) > Date.now() && <p style={quiet}>Can be used from <DateTime value={who.usableFrom} time />.</p>}
          <div><Button type="button" size="sm" variant="outline" disabled={busy || (!ready && !who.own)} aria-label={`${who.state === 'removing' ? 'Remove again' : 'Remove'} the computer for ${who.email}`} onClick={() => open({ kind: 'remove', id: who.id, email: who.email, own: who.own })}>{who.state === 'removing' ? 'Remove again' : 'Remove'}</Button></div>
        </li>)}</ul></section>}
    </CardContent>
    {choice && <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(0, 0, 0, 0.5)' }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="computer-dialog" tabIndex={-1} className="theme-card" style={{ width: '100%', maxWidth: 480, padding: 24, boxSizing: 'border-box', maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', backgroundColor: 'var(--bg-page)' }}>
        <form onSubmit={submit} style={stack}>
          <h2 id="computer-dialog" style={{ margin: 0, fontSize: 20 }}>{words[choice.kind][0]}</h2>
          <p style={wrap}>For <strong>{choice.email}</strong>.</p>
          {error && <Alert variant="destructive" id="computer-error"><AlertDescription>{error}</AlertDescription></Alert>}
          {choice.kind === 'approve' && <><p style={wrap}>Call them, or use a chat you trust. Do not use contact details from an email about this request.</p>
            <label htmlFor="computer-ending">Last {KEY_ENDING} characters of their key ID</label>
            <Input id="computer-ending" required autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={KEY_ENDING} value={ending} disabled={busy} aria-describedby="computer-ending-help" onChange={e => setEnding(e.target.value.toLowerCase().replace(/[^a-f0-9]/g, '').slice(0, KEY_ENDING))} />
            <p id="computer-ending-help" style={quiet}>Numbers and the letters a to f. Five wrong tries close the request.</p></>}
          {choice.kind === 'remove' && <p style={wrap}>It can no longer approve withdrawals, and its key cannot be used again. To use this computer later, its owner has to ask again and wait 48 hours.</p>}
          {needsCode && <><label htmlFor="computer-code">Code from your authenticator app</label>
          <CodeInput id="computer-code" required value={code} disabled={busy} aria-invalid={error && !keyRejected(error) ? true : undefined} aria-describedby={error ? 'computer-error' : undefined} onChange={setCode} /></>}
          <div style={row}><Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
            <Button type="submit" variant={choice.kind === 'approve' ? 'default' : 'destructive'} loading={busy} disabled={busy || (needsCode && code.length !== 6) || (choice.kind === 'approve' && ending.length !== KEY_ENDING)}>{busy ? 'Please wait…' : words[choice.kind][1]}</Button></div>
        </form>
      </div>
    </div>}
  </Card>;
}
