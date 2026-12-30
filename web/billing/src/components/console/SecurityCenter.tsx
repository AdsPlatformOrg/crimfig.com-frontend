'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { loadSecurityStatus, type SecurityStatus } from '../../lib/admin-security';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { useAdminSecurity } from './BillingAdminShell';
import { SecurityLog } from './SecurityLog';
import { SecuritySetup } from './SecuritySetup';
import { SecurityStops } from './SecurityStops';

export function SecurityCenter() {
  const watch = useAdminSecurity(), [status, setStatus] = useState<SecurityStatus | null>(null), [failed, setFailed] = useState(false), mounted = useRef(false);
  const load = useCallback(async () => { try { const next = await loadSecurityStatus(); if (mounted.current) { setStatus(next); setFailed(false); } } catch { if (mounted.current) { setStatus(null); setFailed(true); } } }, []);
  useEffect(() => {
    mounted.current = true; void load(); const timer = window.setInterval(() => void load(), 60_000);
    return () => { mounted.current = false; window.clearInterval(timer); };
  }, [load]);
  const retry = <Button type="button" variant="outline" size="sm" onClick={() => { void load(); watch.refresh(); }}>Try again</Button>;
  if (watch.state === 'none') return <><h1 style={{ margin: '0 0 16px', fontSize: 20, fontWeight: 700 }}>Security</h1><p>This page is for Platform Admins with Billing access.</p></>;
  return <><h1 style={{ margin: '0 0 16px', fontSize: 20, fontWeight: 700 }}>Security</h1>
    {failed && <Alert variant="destructive" style={{ marginBottom: 24 }}><AlertDescription>Security status could not be loaded. {retry}</AlertDescription></Alert>}
    {!status && !failed && <p role="status">Loading security status…</p>}
    {status && !status.available && <Alert variant="warning" style={{ marginBottom: 24 }}><AlertDescription>Withdrawal safety status could not be loaded. Withdrawals may be stopped. {retry}</AlertDescription></Alert>}
    {status?.available && <SecurityStops status={status} onChanged={async () => { await load(); watch.refresh(); }} />}
    <SecurityLog onRead={watch.refresh} />
    {status && <SecuritySetup people={status.setup} />}
  </>;
}
