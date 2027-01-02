'use client';
import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Field } from '../ui/field';
import { Input } from '../ui/input';
import { Select } from '../ui/select';
import { ActionFeedback } from '../ui/action-feedback';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { sessionFetch } from '@/lib/session';
import { adKind, auctionReason } from '@/lib/auction-reasons';
import { clientInstructions, slotSize, slotStatus, slotTypeLabel, type SlotSubject, type WebsiteSubject } from '@/lib/slot-status';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { formatDay } from '../../../../../shared/ui/datetime/dates';
import { DeliveryReadinessPanel, type Readiness } from './DeliveryReadinessPanel';
import { SlotInstallation, useSlotEmbed, wordPressShortcode } from './SlotInstallation';
import { SlotLifecycleManagement, SlotSponsorReview } from './SlotLifecycleManagement';
import styles from './AdminSlotPage.module.css';

type Counts = { serves: number; renders: number; impressions: number; viewable: number; clicks: number; ctr: number | null };
type AdRow = Counts & { id?: string | null; label?: string | null; inventoryClass: string; campaignId?: string | null; campaignTitle?: string | null };
type Report = {
  subject: { slotId: SlotSubject; websiteId?: WebsiteSubject; promoterId?: { id: string; name?: string | null; email?: string | null } };
  readiness: Readiness | null;
  summary: Counts;
  items: AdRow[];
  series: (Counts & { day: string })[];
  page: number; total: number; limit: number; asOf: string;
};

const count = (value: number) => value.toLocaleString();
const rate = (value: number | null) => value === null ? '—' : `${value.toFixed(2)}%`;

export function AdminSlotPage({ slotId }: { slotId: string }) {
  const [query, setQuery] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    // Only the filters on this page. An old link must not hide ads with a filter nobody can see.
    const read = () => {
      const given = new URLSearchParams(window.location.search), used = new URLSearchParams();
      for (const name of ['range', 'from', 'to', 'inventory', 'page']) if (given.get(name)) used.set(name, given.get(name)!);
      setQuery(used.toString());
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);

  useEffect(() => {
    if (query === null) return;
    let current = true;
    setLoading(true);
    setError('');
    void (async () => {
      try {
        const response = await sessionFetch(`/api/v1/admin/ads/slots/${encodeURIComponent(slotId)}/analytics?${query}`, { cache: 'no-store' });
        if (!response.ok) throw new Error(response.status === 404 ? 'This ad slot was not found.'
          : `This ad slot could not be loaded (HTTP ${response.status}). Request: ${response.headers.get('x-request-id') || 'unavailable'}`);
        const { data } = await response.json();
        if (!data?.subject?.slotId || !data.summary || !Array.isArray(data.items)) throw new Error('This ad slot could not be read. Try again.');
        if (current) setReport(data);
      } catch (reason) {
        if (current) setError(reason instanceof Error ? reason.message : 'This ad slot could not be loaded.');
      } finally {
        if (current) setLoading(false);
      }
    })();
    return () => { current = false; };
  }, [slotId, query, refresh]);

  function filter(changes: Record<string, string>) {
    const next = new URLSearchParams(query ?? '');
    next.delete('page');
    for (const [name, value] of Object.entries(changes)) if (value) next.set(name, value); else next.delete(name);
    window.history.pushState({}, '', `?${next}`);
    setQuery(next.toString());
  }

  const reload = () => setRefresh(value => value + 1);
  const shown = report?.subject.slotId.id === slotId ? report : null;
  const slot = shown?.subject.slotId;
  const website = shown?.subject.websiteId;
  const owner = shown?.subject.promoterId;

  return <div className={styles.page}>
    <nav aria-label="Breadcrumb" className={`cf-muted ${styles.breadcrumb}`}><Link href="/admin/ad-slots">Ad slots</Link> / <span aria-current="page">{slot?.label ?? 'Ad slot'}</span></nav>
    <header className={styles.header}>
      <div className={styles.heading}>
        <h1 className="cf-page-title">{slot?.label ?? 'Ad slot'}</h1>
        {slot && <Badge variant={slot.lifecycleStatus === 'active' && !slot.retiredAt ? 'success' : 'secondary'}>{slotStatus(slot)}</Badge>}
      </div>
      <Button type="button" variant="outline" disabled={loading} onClick={reload}>{loading && shown ? 'Refreshing…' : 'Refresh'}</Button>
    </header>
    {error && <ActionFeedback variant={shown ? 'warning' : 'destructive'} title={error}
      action={<Button type="button" variant="outline" onClick={reload}>Try again</Button>}>{shown && 'The details below may be out of date.'}</ActionFeedback>}
    {!shown && !error && <p role="status" className="cf-muted">Loading ad slot…</p>}
    {shown && slot && <>
      <dl className={styles.facts}>
        <div><dt>Website</dt><dd>{website ? <Link href={`/admin/websites/review/${website.id}`}>{website.label}</Link> : 'Unavailable'}</dd></div>
        <div><dt>Owner</dt><dd>{owner ? <Link href={`/admin/promoters/${owner.id}/performance`}>{owner.name || owner.email || 'View owner'}</Link> : 'Unavailable'}</dd></div>
        <div><dt>Shows</dt><dd>{slotTypeLabel(slot.slotType)}</dd></div>
        <div><dt>Size</dt><dd>{slotSize(slot)}</dd></div>
        <div><dt>Slot tag</dt><dd><code>{slot.slotTagId}</code></dd></div>
      </dl>
      <AdCode key={slot.id} slot={slot} website={website} />
      <SlotLifecycleManagement slot={slot} website={website} onUpdated={reload} />
      <SlotSponsorReview slot={slot} onUpdated={reload} />
      {shown.readiness && !slot.retiredAt && <DeliveryReadinessPanel report={shown.readiness} canAct={false} title="Can this slot show paid ads?"
        reviewHref={website && `/admin/websites/review/${website.id}`} />}
      <Results report={shown} query={new URLSearchParams(query ?? '')} onFilter={filter} />
      <AuctionDecisions key={slot.slotTagId} slotTagId={slot.slotTagId} />
    </>}
  </div>;
}

function AdCode({ slot, website }: { slot: SlotSubject; website?: WebsiteSubject }) {
  const id = useId();
  const { embed, error, retry } = useSlotEmbed(`/api/v1/admin/ads/slots/${slot.id}/embed`);
  const [copied, setCopied] = useState<{ variant: 'success' | 'destructive'; title: string }>();
  const [message, setMessage] = useState('');

  async function copyInstructions() {
    if (!embed?.slotSnippet || !embed.sdkSnippet) return;
    const text = clientInstructions({ slotName: slot.label ?? 'Ad slot', domain: embed.domain, slotSnippet: embed.slotSnippet,
      sdkSnippet: embed.sdkSnippet, shortcode: wordPressShortcode(slot.slotTagId) });
    try {
      await navigator.clipboard.writeText(text);
      setMessage('');
      setCopied({ variant: 'success', title: 'Copied. Paste it into your message to the client.' });
    } catch {
      setMessage(text);
      setCopied({ variant: 'destructive', title: 'Could not copy. Select the message below and copy it.' });
    }
  }

  return <section className={`cf-surface ${styles.card}`} aria-labelledby={`${id}-title`}>
    <div className={styles.header}>
      <h2 id={`${id}-title`} className="cf-section-title">Ad code</h2>
      {embed && !embed.retired && <Button type="button" disabled={!embed.slotSnippet || !embed.sdkSnippet} onClick={() => void copyInstructions()}>Copy instructions for client</Button>}
    </div>
    {embed?.retired && <ActionFeedback variant="warning" title="This slot is retired.">Its code no longer shows ads. Do not send it to a client.</ActionFeedback>}
    {embed && !embed.retired && embed.ownershipVerified === false && <ActionFeedback variant="warning" title="Website ownership is not verified.">
      The code will not show ads until the owner verifies the website.{website && <> <Link href={`/admin/websites/review/${website.id}`}>View website</Link></>}
    </ActionFeedback>}
    {copied && <ActionFeedback variant={copied.variant} title={copied.title} />}
    {message && <textarea className={styles.message} readOnly rows={10} value={message} aria-label="Instructions for client" onFocus={event => event.target.select()} />}
    <SlotInstallation embed={embed} error={error} onRetry={retry} slotTagId={slot.slotTagId}
      wordPressSetup="The website owner connects the CRIMFIG Ads plugin from their website page in CRIMFIG." />
  </section>;
}

function Results({ report, query, onFilter }: { report: Report; query: URLSearchParams; onFilter: (changes: Record<string, string>) => void }) {
  const id = useId();
  const { locale } = useLanguage();
  const { summary } = report;
  const from = query.get('from')?.slice(0, 10) ?? '', to = query.get('to')?.slice(0, 10) ?? '';
  const custom = !!(from || to);
  return <section className={`cf-surface ${styles.card}`} aria-labelledby={`${id}-title`}>
    <div className={styles.header}>
      <h2 id={`${id}-title`} className="cf-section-title">Results</h2>
      <Select aria-label="Time range" className={styles.range} value={custom ? 'custom' : query.get('range') || '7d'} onChange={event => onFilter({ range: event.target.value, from: '', to: '' })}>
        <option value="24h">Last 24 hours</option>
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
        {custom && <option value="custom" disabled>Chosen dates</option>}
      </Select>
    </div>
    <dl className={styles.totals}>
      {[['Ads sent', count(summary.serves)], ['Views', count(summary.impressions)], ['Viewable', count(summary.viewable)], ['Clicks', count(summary.clicks)], ['Click rate', rate(summary.ctr)]]
        .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <details className={styles.details} open={custom || !!query.get('inventory') || undefined}>
      <summary>More filters</summary>
      <div className={styles.filters}>
        <Field label="From"><Input type="date" value={from} max={to || undefined} onChange={event => onFilter({ from: event.target.value && `${event.target.value}T00:00:00.000Z` })} /></Field>
        <Field label="To"><Input type="date" value={to} min={from || undefined} onChange={event => onFilter({ to: event.target.value && `${event.target.value}T23:59:59.999Z` })} /></Field>
        <Field label="Kind of ad"><Select value={query.get('inventory') ?? ''} onChange={event => onFilter({ inventory: event.target.value })}>
          <option value="">All ads</option>
          {['house', 'paid', 'direct'].map(value => <option key={value} value={value}>{adKind(value)}</option>)}
        </Select></Field>
        <Button type="button" variant="outline" onClick={() => onFilter({ range: '', from: '', to: '', inventory: '' })}>Reset</Button>
      </div>
    </details>
    {report.items.length === 0 ? <p className="cf-muted">No ads were shown on this slot in this period.</p>
      : <Table phoneCards scrollLabel="Ads shown on this slot">
        <TableHeader><TableRow><TableHead>Ad</TableHead><TableHead>Kind</TableHead><TableHead>Sent</TableHead><TableHead>Views</TableHead><TableHead>Viewable</TableHead><TableHead>Clicks</TableHead><TableHead>Click rate</TableHead></TableRow></TableHeader>
        <TableBody>{report.items.map((row, index) => <TableRow key={`${row.inventoryClass}:${row.id ?? index}`}>
          <TableCell className={styles.adName}><AdName row={row} /></TableCell>
          <TableCell data-label="Kind">{adKind(row.inventoryClass)}</TableCell>
          <TableCell data-label="Sent">{row.inventoryClass === 'direct' ? 'Not counted' : count(row.serves)}</TableCell>
          <TableCell data-label="Views">{count(row.impressions)}</TableCell>
          <TableCell data-label="Viewable">{count(row.viewable)}</TableCell>
          <TableCell data-label="Clicks">{count(row.clicks)}</TableCell>
          <TableCell data-label="Click rate">{rate(row.ctr)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>}
    {report.total > report.limit && <div className={styles.actions}>
      <Button type="button" variant="outline" disabled={report.page <= 1} onClick={() => onFilter({ page: String(report.page - 1) })}>Previous</Button>
      <Button type="button" variant="outline" disabled={report.page * report.limit >= report.total} onClick={() => onFilter({ page: String(report.page + 1) })}>Next</Button>
      <span className="cf-muted">Page {report.page} of {Math.ceil(report.total / report.limit)}</span>
    </div>}
    {report.series.length > 0 && <details className={styles.details}>
      <summary>Day by day</summary>
      <Table phoneCards scrollLabel="Results for each day">
        <TableHeader><TableRow><TableHead>Day</TableHead><TableHead>Sent</TableHead><TableHead>Views</TableHead><TableHead>Clicks</TableHead></TableRow></TableHeader>
        <TableBody>{report.series.map(row => <TableRow key={row.day}>
          <TableCell>{formatDay(row.day.slice(0, 10), locale)}</TableCell>
          <TableCell data-label="Sent">{count(row.serves)}</TableCell>
          <TableCell data-label="Views">{count(row.impressions)}</TableCell>
          <TableCell data-label="Clicks">{count(row.clicks)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
    </details>}
    <p className="cf-muted">Viewable means enough of the ad was on screen to count. {report.items.some(row => row.inventoryClass === 'direct') && 'Sponsor ads count views and clicks, but not ads sent. '}Days use UTC. Updated <DateTime value={report.asOf} time />.</p>
  </section>;
}

function AdName({ row }: { row: AdRow }) {
  const name = row.label || (row.inventoryClass === 'house' || row.inventoryClass === 'shadow' ? 'Built-in house ad' : 'Untitled ad');
  if (row.campaignId) return <><Link href={`/admin/campaigns/readiness/${row.campaignId}`}>{name}</Link>{row.campaignTitle && row.campaignTitle !== name && <p className="cf-muted">{row.campaignTitle}</p>}</>;
  if (row.id && row.inventoryClass !== 'direct') return <Link href={`/admin/house-ads/${row.id}/performance`}>{name}</Link>;
  return <>{name}</>;
}

type Decision = { requestId: string; createdAt: string; inventoryClass: string; excludedCandidates?: { reasonCode?: string }[] | null };

function AuctionDecisions({ slotTagId }: { slotTagId: string }) {
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [rows, setRows] = useState<Decision[]>();
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    if (!open) return;
    let current = true;
    setState('loading');
    void (async () => {
      try {
        const response = await sessionFetch(`/api/v1/admin/ads/auction-decisions?limit=10&slotTagId=${encodeURIComponent(slotTagId)}`, { cache: 'no-store' });
        const json = await response.json();
        if (!response.ok || !Array.isArray(json.data?.items)) throw new Error('Unavailable');
        if (current) { setRows(json.data.items); setState('ready'); }
      } catch { if (current) setState('failed'); }
    })();
    return () => { current = false; };
  }, [open, attempt, slotTagId]);

  return <details className={`cf-surface ${styles.card} ${styles.details}`} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Why ads did or did not show</summary>
    <p className="cf-muted">The last 10 times this slot asked for an ad.</p>
    {state === 'loading' && <p role="status" className="cf-muted">Loading…</p>}
    {state === 'failed' && <ActionFeedback variant="destructive" title="The last requests could not be loaded."
      action={<Button type="button" variant="outline" onClick={() => setAttempt(value => value + 1)}>Try again</Button>} />}
    {state === 'ready' && rows?.length === 0 && <p className="cf-muted">This slot has not asked for an ad yet.</p>}
    {state === 'ready' && !!rows?.length && <ul className={styles.decisions}>
      {rows.map(row => <li key={row.requestId}>
        <div><strong>{adKind(row.inventoryClass)}</strong> <span className="cf-muted"><DateTime value={row.createdAt} time /></span></div>
        <p>{row.inventoryClass === 'paid' || row.inventoryClass === 'bonus_promo' ? 'A paid ad was chosen.'
          : auctionReason(Array.isArray(row.excludedCandidates) ? row.excludedCandidates[0]?.reasonCode : undefined) ?? 'No reason was recorded.'}</p>
        <Link href={`/admin/auction-logs/${encodeURIComponent(row.requestId)}`}>View details</Link>
      </li>)}
    </ul>}
  </details>;
}
