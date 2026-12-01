'use client';

import { useState } from 'react';
import { apiData } from '@/lib/api-data';
import { Button } from '@/components/ui/button';

type PairingCode = { code: string; expiresAt: string };
type Connection = { connectedAt: string | null };

export function WordPressConnection({ websiteId }: { websiteId: string }) {
  const path = '/api/v1/promoters/wordpress/websites/' + encodeURIComponent(websiteId);
  const [connection, setConnection] = useState<Connection>();
  const [pairing, setPairing] = useState<PairingCode>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'WordPress setup could not be confirmed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details>
      <summary>WordPress setup</summary>
      <p>For pilot participants with the Crimfig Ads plugin ZIP, install and activate it, then enter a pairing code in Settings → Crimfig Ads.</p>
      <p role="status">{notice || (connection ? connection.connectedAt ? 'WordPress connected.' : 'No WordPress installation connected.' : '')}</p>
      {error && <p role="alert">{error}</p>}
      <div className="tw:flex tw:flex-wrap tw:gap-2">
        <Button type="button" size="sm" disabled={busy || confirmDisconnect} onClick={() => void run(async () => {
          setPairing(await apiData<PairingCode>(path + '/pairing-code', { method: 'POST' }));
        })}>{connection?.connectedAt ? 'Generate replacement code' : 'Generate pairing code'}</Button>
        <Button type="button" size="sm" variant="outline" disabled={busy || confirmDisconnect} onClick={() => void run(async () => {
          setConnection(await apiData<Connection>(path));
        })}>Check connection</Button>
        <Button type="button" size="sm" variant="outline" disabled={busy || confirmDisconnect} onClick={() => setConfirmDisconnect(true)}>Revoke connection</Button>
      </div>
      {pairing && (
        <div>
          <p>Pairing code <code className="tw:break-all">{pairing.code}</code></p>
          <p>Expires at {new Date(pairing.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}. Using this code replaces any current WordPress connection for this site.</p>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void run(async () => {
            await navigator.clipboard.writeText(pairing.code);
            setNotice('Pairing code copied.');
          })}>Copy pairing code</Button>
        </div>
      )}
      {confirmDisconnect && (
        <div role="group" aria-label="Confirm revoking the WordPress connection">
          <p>Revoke this site’s WordPress access and any unused pairing code. Remove the connection in WordPress and purge cached pages to clear existing placements.</p>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setConfirmDisconnect(false)}>Cancel</Button>{' '}
          <Button type="button" size="sm" disabled={busy} onClick={() => void run(async () => {
            await apiData<null>(path, { method: 'DELETE' });
            setConnection({ connectedAt: null });
            setPairing(undefined);
            setConfirmDisconnect(false);
            setNotice('WordPress access revoked.');
          })}>Revoke WordPress access</Button>
        </div>
      )}
    </details>
  );
}
