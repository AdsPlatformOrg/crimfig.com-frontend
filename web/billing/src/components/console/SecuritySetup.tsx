import React from 'react';
import Link from 'next/link';
import { Check, Circle } from 'lucide-react';
import type { SetupPerson } from '../../lib/admin-security';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

function Step({ done, children }: { done: boolean; children: React.ReactNode }) {
  const Icon = done ? Check : Circle;
  return <li style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><Icon size={18} role="img" aria-label={done ? 'Done' : 'Missing'} style={{ flexShrink: 0, marginTop: 3, color: done ? 'var(--color-success, #16A34A)' : 'var(--text-muted)' }} /><span>{children}</span></li>;
}
/** What each approver still needs. Large withdrawals and lifting a stop need two ready people. */
export function SecuritySetup({ people }: { people: SetupPerson[] }) {
  const auth = ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL), ads = ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL, auth);
  const ready = people.filter(p => p.readyAt && Date.parse(p.readyAt) <= Date.now()).length;
  return <Card style={{ marginBottom: 24 }}><CardHeader><CardTitle>Setup</CardTitle></CardHeader><CardContent style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    <p style={{ margin: 0 }}>{ready === 1 ? '1 approver is' : `${ready} approvers are`} ready. {ready < 2 ? 'Two are needed for larger withdrawals and to end a stop.' : ''}</p>
    {people.map((p, index) => <div key={index}><h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700, overflowWrap: 'anywhere' }}>{p.name}{p.you ? ' (you)' : ''}</h3>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
        <Step done={p.permission}>Withdrawal approvals permission{!p.permission && <>. A Platform Admin gives it in <a href={`${ads}/admin/access`}>Platform access</a></>}</Step>
        <Step done={p.twoStep}>Two-step sign-in with an authenticator app{!p.twoStep && p.you && <>. Turn it on in <a href={`${auth}/security`}>Account security</a></>}</Step>
        <Step done={p.computer === true}>Registered computer{p.computer === null ? ' (could not be checked)' : !p.computer && p.you && <>. Set it up in <Link href="/admin/review">Money to review</Link></>}</Step>
        {p.onHold && <Step done={false}>This account is on hold and cannot approve</Step>}
        {p.readyAt && <Step done={Date.parse(p.readyAt) <= Date.now()}>{Date.parse(p.readyAt) <= Date.now() ? 'Ready to approve' : <>Ready from <DateTime value={p.readyAt} time /></>}</Step>}
      </ul></div>)}
  </CardContent></Card>;
}
