'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { loadSecurityStatus, type SecurityStatus } from '../../lib/admin-security';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { useAdminSecurity } from './BillingAdminShell';
import { SecurityLog } from './SecurityLog';
import { SecuritySetup } from './SecuritySetup';
import { SecurityStops } from './SecurityStops';
import { WithdrawalPauses } from './WithdrawalPauses';
import { ComputerRegistration } from './ComputerRegistration';
import css from './AdminPages.module.css';

export function SecurityCenter() {
  const watch = useAdminSecurity(), [status, setStatus] = useState<SecurityStatus | null>(null), [failed, setFailed] = useState(false), mounted = useRef(false);
  const load = useCallback(async () => { try { const next = await loadSecurityStatus(); if (mounted.current) { setStatus(next); setFailed(false); } } catch { if (mounted.current) { setStatus(null); setFailed(true); } } }, []);
  useEffect(() => {
    mounted.current = true; void load(); const timer = window.setInterval(() => void load(), 60_000);
    return () => { mounted.current = false; window.clearInterval(timer); };
  }, [load]);
  const retry = <Button type="button" variant="outline" size="sm" onClick={() => { void load(); watch.refresh(); }}>Try again</Button>;
  if (watch.state === 'none') return <><h1 className={css.heading}>Security</h1><p className={css.lead}>Security details are for Platform Admins with Billing access.</p><ComputerRegistration optional /></>;
  return <><h1 className={css.heading}>Security</h1>
    {failed && <Alert variant="destructive" className={css.section}><AlertDescription>Security status could not be loaded. {retry}</AlertDescription></Alert>}
    {!status && !failed && <p role="status">Loading security status…</p>}
    {status && !status.available && <Alert variant="warning" className={css.section}><AlertDescription>Withdrawal safety status could not be loaded. Withdrawals may be stopped. {retry}</AlertDescription></Alert>}
    {status?.available && <SecurityStops status={status} onChanged={async () => { await load(); watch.refresh(); }} />}
    <WithdrawalPauses canDecide={status?.you.canReview === true} />
    <SecurityLog onRead={watch.refresh} />
    {status && <SecuritySetup people={status.setup} />}
    <ComputerRegistration />
  </>;
}
