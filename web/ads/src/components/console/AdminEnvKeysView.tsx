'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { apiData, arrayData } from '@/lib/api-data';
import { Badge, Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, type BadgeProps } from '../ui';

interface AdminEnvKey {
  key: string;
  service: string;
  purpose: string;
  minimum: number;
  available: boolean;
  admins: { email: string; active: boolean }[];
  unknown: number;
}

const count = (total: number, one: string) => `${total} ${one}${total === 1 ? '' : 's'}`;

function keyStatus(item: AdminEnvKey): { variant: BadgeProps['variant']; label: string } {
  const active = item.admins.filter(admin => admin.active).length;
  if (!item.available) return { variant: 'warning', label: 'Not known' };
  if (!item.admins.length && !item.unknown) {
    return item.minimum ? { variant: 'destructive', label: `Empty, needs ${count(item.minimum, 'admin')}` } : { variant: 'secondary', label: 'Empty, optional' };
  }
  if (active < item.minimum) return { variant: 'destructive', label: `Needs ${count(item.minimum, 'active admin')}, has ${active}` };
  if (item.unknown || active < item.admins.length) return { variant: 'warning', label: 'Has an entry to fix' };
  return { variant: 'success', label: item.minimum ? 'Has enough admins' : 'Set' };
}

export function AdminEnvKeysView() {
  const [keys, setKeys] = useState<AdminEnvKey[]>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [refreshed, setRefreshed] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async (asked: boolean) => {
    const ticket = ++latest.current;
    setBusy(true);
    setError('');
    setRefreshed(false);
    try {
      const data = arrayData<AdminEnvKey>(await apiData('/api/v1/admin/env-keys', { cache: 'no-store' }));
      if (ticket !== latest.current) return;
      setKeys(data);
      setRefreshed(asked);
    } catch (cause) {
      if (ticket === latest.current) setError(cause instanceof Error ? cause.message : 'The list could not be loaded.');
    } finally {
      if (ticket === latest.current) setBusy(false);
    }
  }, []);
  useEffect(() => {
    const tickets = latest;
    void load(false);
    return () => { tickets.current++; };
  }, [load]);

  return (
    <section aria-labelledby="admin-env-keys-heading" className="tw:grid tw:min-w-0 tw:gap-6">
      <header>
        <h1 id="admin-env-keys-heading" className="cf-page-title">Admins on env keys</h1>
        <p>The admins each running service is using now. To change them, edit the env key in the service&apos;s settings.</p>
      </header>
      <div className="tw:grid tw:justify-items-start tw:gap-4">
        <Button variant="outline" disabled={busy} onClick={() => void load(true)}>{busy && keys ? 'Refreshing…' : 'Refresh'}</Button>
        {error && <ActionFeedback variant="destructive" title="The list could not be loaded">{error}{keys && ' The list below is from the last successful load.'}</ActionFeedback>}
        {refreshed && (keys?.every(item => item.available)
          ? <ActionFeedback variant="success" title="List refreshed" />
          : <ActionFeedback variant="warning" title="List refreshed, but not every service could be reached" />)}
      </div>
      {!keys && busy && <p role="status">Loading env keys…</p>}
      {keys && (
        <Table phoneCards aria-label="Admins on env keys" style={{ fontSize: 14 }}>
          <TableHeader><TableRow>
            <TableHead scope="col" style={{ width: '42%' }}>Env key</TableHead>
            <TableHead scope="col" style={{ width: '38%' }}>Admins</TableHead>
            <TableHead scope="col">Status</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {keys.map(item => {
              const status = keyStatus(item);
              return (
                <TableRow key={item.key}>
                  <TableCell className="tw:wrap-anywhere">
                    <strong>{item.key}</strong>
                    <div>{item.service}. {item.purpose}</div>
                  </TableCell>
                  <TableCell>
                    <div className="tw:grid tw:gap-2">
                      {!item.available && <span>{item.service} could not be reached, so its admins are not known.</span>}
                      {item.available && !item.admins.length && !item.unknown && <span>No admins</span>}
                      {item.admins.map(admin => (
                        <div key={admin.email} className="tw:wrap-anywhere">
                          {admin.email.split('@')[0]}<wbr />@{admin.email.split('@')[1]}{!admin.active && <strong> (not an active admin for this key)</strong>}
                        </div>
                      ))}
                      {item.unknown > 0 && <div><strong>{item.unknown === 1 ? '1 entry matches' : `${item.unknown} entries match`} no account</strong></div>}
                    </div>
                  </TableCell>
                  <TableCell><Badge variant={status.variant}>{status.label}</Badge></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
