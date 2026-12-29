'use client';

import { useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { apiData, arrayData } from '@/lib/api-data';
import { reasonLabel, reasonLabels, type Account, type AccountAudit } from '@/lib/traffic-quality';
import { DateTime } from '../../../../../../../shared/ui/datetime/DateTime';
import styles from './traffic-quality.module.css';

const outcome = { pending_review: 'Waiting for review', approved: 'Approved', rejected: 'Rejected' } as const;

/** Answers a Help & Support ticket: find the account, then see how its clicks are doing. */
export function AccountAuditPanel() {
  const [search, setSearch] = useState('');
  const [matches, setMatches] = useState<Account[] | null>(null);
  const [audit, setAudit] = useState<AccountAudit | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await work(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'The account could not be loaded.'); }
    finally { setBusy(false); }
  }
  const open = (id: string) => run(async () => setAudit(await apiData<AccountAudit>(`/api/v1/admin/ads/traffic-quality/publishers/${id}`)));
  const find = () => run(async () => {
    setAudit(null);
    setMatches(null);
    setMatches(arrayData<Account>(await apiData(`/api/v1/admin/ads/traffic-quality/accounts?search=${encodeURIComponent(search.trim())}`)));
  });

  return <Card className={styles.panel}>
    <h2 className="cf-section-title">Check an account</h2>
    <p className={styles.muted}>Use this to answer a Help &amp; Support ticket. Publishers cannot see any of it.</p>
    <form className={styles.search} onSubmit={event => { event.preventDefault(); void find(); }}>
      <Field label="Email, website or account ID"><Input value={search} maxLength={200} onChange={event => setSearch(event.target.value)} /></Field>
      <Button type="submit" disabled={busy || search.trim().length < 3}>{busy ? 'Loading…' : 'Find account'}</Button>
    </form>
    {error && <ActionFeedback variant="destructive" title="Account not loaded">{error}</ActionFeedback>}
    {matches && !audit && (matches.length === 0 ? <p role="status">No publisher account matches.</p> : <ul className={styles.panel} style={{ padding: 0, listStyle: 'none' }}>
      {matches.map(account => <li className={styles.row} key={account.id}>
        <strong>{account.display_name || account.email}</strong>
        <p>{account.email}{account.domains.length > 0 && ` · ${account.domains.join(', ')}`}</p>
        <div className={styles.actions}><Button type="button" variant="outline" disabled={busy} onClick={() => void open(account.id)} aria-label={`Open audit for ${account.email}`}>Open audit</Button></div>
      </li>)}
    </ul>)}
    {audit && <Details audit={audit} />}
  </Card>;
}

function Details({ audit }: { audit: AccountAudit }) {
  const { account, clicksLast30Days: clicks } = audit;
  return <div className={styles.panel} style={{ padding: 0 }}>
    <div className={styles.actions}>
      <strong>{account.display_name || account.email}</strong>
      <Badge variant={account.is_suspended ? 'destructive' : 'success'}>{account.is_suspended ? 'Suspended' : 'Active'}</Badge>
    </div>
    <p className={styles.muted}>{account.email}{account.suspension_reason && ` · ${account.suspension_reason}`}</p>
    <dl className={styles.facts}>
      <div><dt>Account trust score</dt><dd>{account.trust_score}</dd></div>
      <div><dt>Clicks, last 30 days</dt><dd>{clicks.total.toLocaleString()}</dd></div>
      <div><dt>Accepted</dt><dd>{clicks.accepted.toLocaleString()}</dd></div>
      <div><dt>Not paid</dt><dd>{clicks.rejected.toLocaleString()}</dd></div>
    </dl>
    <p className={styles.muted}>Accepted clicks can still be waiting for review below. New sites start at 70. Below 40, paid ads stop.</p>
    <List title="Websites" empty="No websites." items={audit.websites.map(site => [site.id, <>{site.domain} · trust score {site.trust_score}</>])} />
    <List title="Why clicks were not paid" empty="No unpaid clicks in the last 30 days." items={audit.rejectedByReason.map(row => [`${row.reason}-${row.domain}`,
      <>{reasonLabel(row.reason)} · {row.clicks}{row.domain && ` · ${row.domain}`} · last <DateTime value={row.last_at} time /></>])} />
    <List title="Click reviews" empty="No clicks have been held." items={audit.cohorts.map(row => [row.id, <>
      <strong>{outcome[row.status]} · {row.event_count} clicks</strong><br />{row.domain && `${row.domain} · `}<DateTime value={row.created_at} time /> · {reasonLabels(row).join(' · ')}
      {row.resolved_at && <><br />Decided by {row.reviewer_email ?? 'a removed account'}{row.resolution_note && `: ${row.resolution_note}`}</>}</>])} />
    <List title="Trust score changes" empty="The score has never changed." items={audit.scoreHistory.map((row, index) => [String(index), <>
      {row.entity_type === 'website' ? row.domain : 'Account'}: {row.from_state} to {row.to_state} · <DateTime value={row.created_at} time />{row.reason && ` · ${row.reason}`}{row.actor_email && ` · ${row.actor_email}`}</>])} />
  </div>;
}

function List({ title, empty, items }: { title: string; empty: string; items: [string, React.ReactNode][] }) {
  return <section className={styles.panel} style={{ padding: 0 }}>
    <h3 className="cf-card-title">{title}</h3>
    {items.length === 0 ? <p className={styles.muted}>{empty}</p> : items.map(([key, content]) => <div className={styles.row} key={key}><p>{content}</p></div>)}
  </section>;
}
