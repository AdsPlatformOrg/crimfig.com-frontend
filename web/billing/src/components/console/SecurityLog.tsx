'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { emailText, loadSecurityLog, type LogFilter, markSecurityRead, noticeCopy, noticeLink, type SecurityNotice } from '../../lib/admin-security';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

const filters: [LogFilter, string][] = [['all', 'All'], ['action', 'Needs action'], ['failed', 'Failed emails']];
const levels = { urgent: ['Urgent', 'destructive'], important: ['Important', 'outline'], info: ['Information', 'outline'] } as const;
const empty: Record<LogFilter, string> = { all: 'No security notifications yet.', action: 'Nothing needs action.', failed: 'No emails failed.' };

/** Opening the list marks its entries as read, for this admin only. New ones stay labelled until the next visit. */
export function SecurityLog({ onRead }: { onRead: () => void }) {
  const [filter, setFilter] = useState<LogFilter>('all'), [entries, setEntries] = useState<SecurityNotice[] | null>(null), [next, setNext] = useState<string | null>(null);
  const [complete, setComplete] = useState(true), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false);
  const turn = useRef(0), seenBefore = useRef<string | null | undefined>(undefined), read = useRef(onRead); read.current = onRead;
  const load = useCallback(async (wanted: LogFilter, before: string | null) => {
    const mine = ++turn.current; setBusy(true); setFailed(false); if (!before) setEntries(null);
    try {
      const page = await loadSecurityLog(wanted, before); if (mine !== turn.current) return;
      if (seenBefore.current === undefined) seenBefore.current = page.readAt;
      setEntries(old => before ? [...old ?? [], ...page.entries] : page.entries); setNext(page.next); setComplete(page.complete);
      // An incomplete list never marks what it could not show.
      if (wanted === 'all' && !before && page.complete && page.entries.length) { await markSecurityRead(page.entries[0].at); read.current(); }
    } catch { if (mine === turn.current) setFailed(true); } finally { if (mine === turn.current) setBusy(false); }
  }, []);
  useEffect(() => { void load(filter, null); return () => { turn.current++; }; }, [filter, load]);
  return <Card style={{ marginBottom: 24 }}><CardHeader><CardTitle>Notifications</CardTitle></CardHeader><CardContent style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <div role="group" aria-label="Show" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{filters.map(([id, label]) => <Button key={id} type="button" variant={filter === id ? 'default' : 'outline'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</Button>)}</div>
    {failed && <Alert variant="destructive"><AlertDescription>Notifications could not be loaded. <Button type="button" variant="outline" size="sm" onClick={() => void load(filter, null)}>Try again</Button></AlertDescription></Alert>}
    {!complete && entries && <Alert variant="warning"><AlertDescription>Withdrawal events could not be loaded, so this list is not complete.</AlertDescription></Alert>}
    {busy && !entries && <p role="status" style={{ margin: 0 }}>Loading notifications…</p>}
    {entries && !entries.length && complete && <p style={{ margin: 0 }}>{empty[filter]}</p>}
    {entries && entries.length > 0 && <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{entries.map(entry => {
      const [title, text] = noticeCopy(entry), link = entry.open && noticeLink(entry.kind), [level, variant] = levels[entry.severity] ?? levels.info, fresh = !seenBefore.current || Date.parse(entry.at) > Date.parse(seenBefore.current);
      return <li key={`${entry.kind}:${entry.id}`} style={{ padding: '14px 0', borderBottom: '1px solid var(--border-subtle)', display: 'grid', gap: 4 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><strong>{title}</strong><Badge variant={variant}>{level}</Badge>{entry.open && <Badge variant="secondary">Needs action</Badge>}{fresh && <Badge variant="secondary">New</Badge>}</div>
        <p style={{ margin: 0 }}>{text}</p>
        <p style={{ margin: 0, fontSize: 13, color: entry.failed ? 'var(--color-error-text, var(--color-crimson))' : 'var(--text-secondary)', overflowWrap: 'anywhere' }}><DateTime value={entry.at} time />. {emailText(entry)}</p>
        {link && <div><Button asChild variant="outline" size="sm"><Link href={link}>Open</Link></Button></div>}
      </li>; })}</ul>}
    {next && <div><Button type="button" variant="outline" loading={busy} disabled={busy} onClick={() => void load(filter, next)}>Show older</Button></div>}
  </CardContent></Card>;
}
