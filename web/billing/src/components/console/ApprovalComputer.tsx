'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ReviewerDevice } from '../../lib/reviewer-device';
import type { ApprovalComputers } from '../../lib/withdrawal-requests';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

const stack = { display: 'flex', flexDirection: 'column', gap: 12 } as const, row = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' } as const;
const quiet = { margin: 0, fontSize: 13, color: 'var(--text-secondary)' } as const, plain = { margin: 0 } as const;
const steps = { margin: 0, paddingInlineStart: 20, display: 'grid', gap: 8 } as const;

function Value({ label, value }: { label: string; value: string }) {
  return <div style={{ display: 'grid', gap: 2 }}><span style={quiet}>{label}</span>
    <code style={{ overflowWrap: 'anywhere', fontSize: 14, color: 'var(--text-primary)', userSelect: 'all' }}>{value}</code></div>;
}

function Details({ device }: { device: ReviewerDevice }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const copy = async () => {
    let result: 'yes' | 'no' = 'yes';
    try { await navigator.clipboard.writeText(`Key ID: ${device.keyId}\nPublic key: ${device.publicKey}`); } catch { result = 'no'; }
    if (mounted.current) setCopied(result);
  };
  return <div style={{ ...stack, padding: 16, border: '1px solid var(--border-subtle)', borderRadius: 12, background: 'var(--bg-surface)' }}>
    <Value label="Key ID" value={device.keyId} /><Value label="Public key" value={device.publicKey} />
    <div style={row}><Button type="button" size="sm" variant="outline" onClick={() => void copy()}>Copy both</Button>
      <span role="status" style={quiet}>{copied === 'yes' ? 'Copied.' : copied === 'no' ? 'Copying did not work. Select the text and copy it.' : ''}</span></div>
  </div>;
}

/** Shows an admin what is left before they can approve from this computer. The gateway makes the real check on every approval. */
export function ApprovalComputer({ device, computers, busy, onSetUp }: {
  device: ReviewerDevice | null;
  /** null while the registration status is not known. */
  computers: ApprovalComputers | null;
  busy: boolean;
  onSetUp: () => void;
}) {
  const registered = !!device && !!computers?.keyIds.includes(device.keyId);
  if (device && registered && computers?.canReview) return <details>
    <summary style={{ minHeight: 44, cursor: 'pointer', ...row }}><strong>This computer</strong> <Badge variant="secondary">Ready to approve</Badge></summary>
    <Details device={device} />
  </details>;

  const status = !device ? 'Not set up' : !computers ? 'Status not available' : registered ? 'Registered' : 'Not registered yet';
  return <section aria-labelledby="approval-computer" style={{ ...stack, paddingBottom: 16, borderBottom: '1px solid var(--border-subtle)' }}>
    <div style={row}><h3 id="approval-computer" style={{ margin: 0, fontSize: 16 }}>This computer</h3><Badge variant="outline">{status}</Badge></div>
    {!device && <>
      <p style={plain}>You can approve withdrawals only from a computer registered to you. You do this once.</p>
      <ol style={steps}><li>Set up this computer. It makes a key that stays in this browser.</li>
        <li>Send the key ID and public key to the person who registers computers.</li>
        <li>Read the key ID to them on a call, so they know it is really yours.</li></ol>
      <p style={quiet}>Use your own computer and your normal browser, not a private window. Clearing this site’s data removes the key.</p>
      <div><Button type="button" loading={busy} disabled={busy} onClick={onSetUp}>Set up this computer</Button></div>
    </>}
    {device && !registered && <>
      <p style={plain}>{computers ? 'Next: send these details to the person who registers computers. Then read them the key ID on a call.' : 'We could not check whether this computer is registered. Refresh to try again.'}</p>
      <Details device={device} />
      <p style={quiet}>Both are safe to share. The secret part never leaves this browser.</p>
    </>}
    {device && registered && <>
      <p style={plain}>This computer is registered, but your account cannot approve yet. Check that:</p>
      <ul style={steps}><li>your authenticator app was set up at least 48 hours ago</li><li>you were registered as an approver at least 48 hours ago</li>
        <li>you have Platform Admin access for Independent financial review</li></ul>
    </>}
  </section>;
}
