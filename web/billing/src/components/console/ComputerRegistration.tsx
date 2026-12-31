'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { cancelComputer, type ComputerOverview, loadComputers, removeComputer, requestComputer } from '../../lib/approval-computers';
import { createReviewerDevice, replaceReviewerDevice, reviewerDevice, type ReviewerDevice } from '../../lib/reviewer-device';
import { type ApprovalComputers, loadApprovalComputers } from '../../lib/withdrawal-requests';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { ApprovalComputer } from './ApprovalComputer';
import { ComputerApprovals } from './ComputerApprovals';
import css from './AdminPages.module.css';

/** Links to this part of the Security page. */
export const COMPUTERS_ID = 'computers';

/** Every Platform Admin registers a computer here. `ownOnly` is for an admin without Billing access, who sees nothing else. `optional` hides it from staff who are not Platform Admins. */
export function ComputerRegistration({ ownOnly = false, optional = false }: { ownOnly?: boolean; optional?: boolean }) {
  const [device, setDevice] = useState<ReviewerDevice | null>(null), [computers, setComputers] = useState<ApprovalComputers | null>(null), [overview, setOverview] = useState<ComputerOverview | null>(null);
  const [checked, setChecked] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const flight = useRef(false), mounted = useRef(false), section = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const [next, status] = await Promise.all([loadComputers().catch(() => null), ownOnly ? null : loadApprovalComputers().catch(() => null)]);
    if (mounted.current) { setOverview(next); setComputers(status); }
  }, [ownOnly]);
  const run = useCallback(async (work: () => Promise<void>) => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(null);
    try { await work(); } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : 'This could not be confirmed. Refresh to check.'); }
    finally { flight.current = false; if (mounted.current) setBusy(false); }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void run(async () => {
      // A private window can block saved keys. The rest must still load.
      let blocked: unknown;
      try { const found = await reviewerDevice(); if (mounted.current) setDevice(found); } catch (reason) { blocked = reason; }
      await load(); if (mounted.current) setChecked(true);
      if (blocked) throw blocked;
    });
    return () => { mounted.current = false; };
  }, [load, run]);
  // The parts above load later than the page, so the browser's own jump to this link lands in the wrong place.
  useEffect(() => { if (checked && window.location.hash === `#${COMPUTERS_ID}`) section.current?.scrollIntoView?.(); }, [checked]);

  const askFor = (make: () => Promise<ReviewerDevice>) => void run(async () => {
    if (!overview) return;
    const made = await make(); if (mounted.current) setDevice(made);
    try { await requestComputer(made, overview.actorId); } finally { await load(); }
  });
  const change = (work: Promise<void>) => work.finally(load);
  if (optional && !overview) return null;
  return <div id={COMPUTERS_ID} ref={section} className={css.anchor}>
    <Card className={css.section}>
      <CardHeader><div className={`${css.row} ${css.spread}`}><CardTitle>This computer</CardTitle>
        <Button type="button" size="sm" variant="outline" disabled={busy} aria-label="Refresh this computer" onClick={() => void run(load)}>Refresh</Button></div></CardHeader>
      <CardContent className={css.loose}>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        {!checked ? <p role="status" className={css.quiet}>Checking this computer…</p> : <ApprovalComputer device={device} computers={computers} overview={overview} busy={busy}
          onSetUp={() => askFor(() => createReviewerDevice())} onRequest={() => askFor(async () => device!)} onReplace={() => askFor(() => replaceReviewerDevice())}
          onCancel={id => void run(() => change(cancelComputer(id)))} onRemove={id => void run(() => change(removeComputer(id)))} />}
      </CardContent>
    </Card>
    {overview && !ownOnly && <ComputerApprovals overview={overview} onChanged={load} />}
  </div>;
}
