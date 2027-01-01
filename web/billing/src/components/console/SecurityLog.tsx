'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { emailText, loadSecurityLog, type LogFilter, markSecurityRead, noticeCopy, noticeLink, type SecurityNotice } from '../../lib/admin-security';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import css from './AdminPages.module.css';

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
  return <Card className={css.section}><CardHeader><CardTitle>Notifications</CardTitle></CardHeader><CardContent className={css.stack}>
    <div role="group" aria-label="Show" className={css.row}>{filters.map(([id, label]) => <Button key={id} type="button" variant={filter === id ? 'default' : 'outline'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</Button>)}</div>
    {failed && <Alert variant="destructive"><AlertDescription>Notifications could not be loaded. <Button type="button" variant="outline" size="sm" onClick={() => void load(filter, null)}>Try again</Button></AlertDescription></Alert>}
    {!complete && entries && <Alert variant="warning"><AlertDescription>Withdrawal events could not be loaded, so this list is not complete.</AlertDescription></Alert>}
    {busy && !entries && <p role="status" className={css.text}>Loading notifications…</p>}
    {entries && !entries.length && complete && <p className={css.text}>{empty[filter]}</p>}
    {entries && entries.length > 0 && <ul className={css.list}>{entries.map(entry => {
      const [title, text] = noticeCopy(entry), link = entry.open && noticeLink(entry.kind), [level, variant] = levels[entry.severity] ?? levels.info, fresh = !seenBefore.current || Date.parse(entry.at) > Date.parse(seenBefore.current);
      return <li key={`${entry.kind}:${entry.id}`} className={css.entry}>
        <div className={css.row}><strong>{title}</strong><Badge variant={variant}>{level}</Badge>{entry.open && <Badge variant="secondary">Needs action</Badge>}{fresh && <Badge variant="secondary">New</Badge>}</div>
        <p className={css.text}>{text}</p>
        {typeof entry.detail.stack === 'string' && <details><summary className={css.quiet}>Stack trace</summary><pre className="tw:m-0 tw:whitespace-pre-wrap tw:text-xs tw:[overflow-wrap:anywhere]">{entry.detail.stack}</pre></details>}
        <p className={entry.failed ? `${css.quiet} ${css.failed}` : css.quiet}><DateTime value={entry.at} time />. {emailText(entry)}</p>
        {link && <div><Button asChild variant="outline" size="sm"><Link href={link}>Open</Link></Button></div>}
      </li>; })}</ul>}
    {next && <div><Button type="button" variant="outline" loading={busy} disabled={busy} onClick={() => void load(filter, next)}>Show older</Button></div>}
  </CardContent></Card>;
}
