'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Plug } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { apiData } from '@/lib/api-data';
import { Alert } from '@/components/ui/alert';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import styles from './WordPressConnection.module.css';

type PairingCode = { code: string; expiresAt: string };
type Connection = { connectedAt: string | null };
type Action = 'status' | 'generate' | 'revoke';

const pluginVersion = '0.1.2';
const failure = {
  status: 'Couldn’t check the WordPress connection.',
  generate: 'Couldn’t generate a pairing code.',
  revoke: 'Couldn’t revoke WordPress access.',
};

export function WordPressConnection({ websiteId }: { websiteId: string }) {
  const path = '/api/v1/promoters/wordpress/websites/' + encodeURIComponent(websiteId);
  const [connection, setConnection] = useState<Connection>();
  const [pairing, setPairing] = useState<PairingCode>();
  const [expired, setExpired] = useState(false);
  const [pending, setPending] = useState<Action>();
  const actionInFlight = useRef(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'info'; title: string }>();
  const [error, setError] = useState('');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const codeField = useRef<HTMLInputElement>(null);
  const disclosure = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!pairing) return;
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, Date.parse(pairing.expiresAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [pairing]);

  async function run(action: Action) {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setPending(action);
    setNotice(undefined);
    setError('');
    try {
      if (action === 'status') {
        const current = await apiData<Connection>(path);
        if (current?.connectedAt !== null && (typeof current?.connectedAt !== 'string' || !Number.isFinite(Date.parse(current.connectedAt)))) {
          throw new Error('Crimfig returned an invalid connection status. Try checking again.');
        }
        setConnection(current);
        if (current.connectedAt) {
          setPairing(undefined);
          setNotice({ variant: 'success', title: 'WordPress is connected. You can verify ownership in Settings → Crimfig Ads in WordPress.' });
        } else {
          setNotice({ variant: 'info', title: pairing && !expired
            ? 'Still waiting for WordPress. Enter the pairing code in the plugin, then check again.'
            : 'This site has no active WordPress connection.' });
        }
      } else if (action === 'generate') {
        const code = await apiData<PairingCode>(path + '/pairing-code', { method: 'POST' });
        if (typeof code?.code !== 'string' || !code.code.trim() || !(Date.parse(code.expiresAt) > Date.now())) {
          throw new Error('Crimfig returned an invalid or expired code. Try generating another.');
        }
        setExpired(false);
        setPairing(code);
        setNotice({ variant: 'success', title: 'Pairing code ready. Paste it into the WordPress plugin.' });
      } else {
        await apiData<null>(path, { method: 'DELETE' });
        setConnection({ connectedAt: null });
        setPairing(undefined);
        setConfirmDisconnect(false);
        disclosure.current?.focus();
        setNotice({ variant: 'success', title: 'WordPress access revoked. Purge cached pages if they still show plugin placements.' });
      }
    } catch (cause) {
      if (action === 'status') setConnection(undefined);
      const detail = cause instanceof Error ? cause.message : 'Try again in a moment.';
      setError(failure[action] + ' ' + detail);
    } finally {
      actionInFlight.current = false;
      setPending(undefined);
    }
  }

  async function copyCode() {
    if (!pairing || Date.parse(pairing.expiresAt) <= Date.now()) {
      setExpired(true);
      return;
    }
    setNotice(undefined);
    setError('');
    try {
      await navigator.clipboard.writeText(pairing.code);
      setNotice({ variant: 'success', title: 'Pairing code copied.' });
    } catch {
      codeField.current?.focus();
      codeField.current?.select();
      setError('Clipboard access was blocked. The code is selected so you can copy it manually.');
    }
  }

  const connected = Boolean(connection?.connectedAt);
  const waiting = Boolean(pairing && !expired);
  const mode = connected ? 'Connected' : waiting ? 'Awaiting pairing' : connection ? 'Not connected' : 'Status unknown';

  return (
    <details id="wordpress-setup" className={styles.panel} onToggle={(event) => {
      if (event.currentTarget.open) void run('status');
    }}>
      <summary className={styles.summary} ref={disclosure}>
        <Plug size={18} aria-hidden="true" />
        <span>WordPress setup</span>
        {(connection || pending === 'status') && (
          <Badge variant={connected ? 'success' : 'outline'}>{pending === 'status' ? 'Checking…' : mode}</Badge>
        )}
        <ChevronDown size={16} aria-hidden="true" className={styles.chevron} />
      </summary>
      <div className={styles.body}>
        {pending === 'status' && !connection && <p role="status">Checking WordPress connection…</p>}
        {error && !confirmDisconnect && <Alert variant="destructive">{error}</Alert>}
        {notice && <ActionFeedback {...notice} />}

        {!connection && !waiting && !pending && error && (
          <Button type="button" size="sm" variant="outline" onClick={() => void run('status')}>Retry connection check</Button>
        )}

        {connection && !connected && (
          <>
            <p>Install and activate the plugin. In WordPress, open <strong>Settings → Crimfig Ads</strong> and paste your pairing code.</p>
            <a className={styles.download} href={'/downloads/crimfig-ads-' + pluginVersion + '.zip'} download>
              <Download size={16} aria-hidden="true" /> Download Crimfig Ads {pluginVersion} (ZIP)
            </a>
            {!waiting && (
              <div className={styles.actions}>
                <Button type="button" size="sm" loading={pending === 'generate'} disabled={Boolean(pending)} onClick={() => void run('generate')}>
                  {pending === 'generate' ? 'Generating code…' : expired ? 'Generate a new code' : 'Generate pairing code'}
                </Button>
              </div>
            )}
            {expired && !waiting && <p role="status">The pairing code expired. Generate a new one to continue.</p>}
          </>
        )}

        {pairing && waiting && (
          <div className={styles.codeBox}>
            <Field label="Pairing code">
              <Input ref={codeField} className={styles.code} type="text" value={pairing.code} readOnly autoComplete="off" spellCheck={false} />
            </Field>
            <p>Expires at {new Date(pairing.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}.</p>
            <div className={styles.actions}>
              <Button type="button" size="sm" variant="outline" disabled={Boolean(pending)} onClick={() => void copyCode()}>Copy code</Button>
              <Button type="button" size="sm" disabled={Boolean(pending)} loading={pending === 'status'} onClick={() => void run('status')}>
                {pending === 'status' ? 'Checking connection…' : 'Check connection'}
              </Button>
            </div>
          </div>
        )}

        {connected && (
          <>
            <p>Manage ownership verification and placements in <strong>Settings → Crimfig Ads</strong> on your WordPress site.</p>
            <div className={styles.actions}>
              <Button type="button" size="sm" variant="outline" disabled={Boolean(pending)} loading={pending === 'status'} onClick={() => void run('status')}>
                {pending === 'status' ? 'Refreshing status…' : 'Refresh status'}
              </Button>
              <Dialog.Root open={confirmDisconnect} onOpenChange={(open) => {
                if (pending === 'revoke') return;
                setConfirmDisconnect(open);
                setError('');
              }}>
                <Dialog.Trigger asChild>
                  <Button type="button" size="sm" variant="ghost" disabled={Boolean(pending)}>Revoke access</Button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className={styles.overlay} />
                  <Dialog.Content className={styles.dialog}>
                    <Dialog.Title>Revoke WordPress access?</Dialog.Title>
                    <Dialog.Description>This disconnects the WordPress plugin for this site. Purge cached pages afterward to clear old plugin placements.</Dialog.Description>
                    {error && <Alert variant="destructive">{error}</Alert>}
                    <div className={styles.actions}>
                      <Dialog.Close asChild>
                        <Button type="button" size="sm" variant="outline" disabled={Boolean(pending)}>Cancel</Button>
                      </Dialog.Close>
                      <Button type="button" size="sm" variant="destructive" loading={pending === 'revoke'} onClick={() => void run('revoke')}>
                        {pending === 'revoke' ? 'Revoking…' : 'Revoke WordPress access'}
                      </Button>
                    </div>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            </div>
          </>
        )}
      </div>
    </details>
  );
}
