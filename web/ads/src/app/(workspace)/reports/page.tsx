'use client';

import { ActionFeedback } from '@/components/ui/action-feedback';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useSessionSnapshot } from '@/components/SessionGate';
import { aggregateCampaigns, metric, money, ratio, readDailyReport, reportPreset, type DailyReport, type Metrics, type ReportRole } from '@/lib/daily-reports';
import { ecosystemOrigin } from '../../../../../../shared/ui/origins';
import styles from './reports.module.css';
import { DateTime } from '../../../../../../shared/ui/datetime/DateTime';
import { formatDay, formatDayRange } from '../../../../../../shared/ui/datetime/dates';
import { useLanguage } from '../../../../../../shared/ui/localization/LocalizationProvider';

const presets = [['7','Last 7 days'], ['30','Last 30 days'], ['today','Today'], ['yesterday','Yesterday'],
  ['month','This month'], ['last-month','Last month'], ['custom','Custom range']];
const typeNames: Record<string, string> = { image: 'Picture ads', text: 'Text ads', video: 'Video ads' };
const count = (value: string) => BigInt(value).toLocaleString('en-US');
const percent = (value: number | null) => value === null ? 'Unavailable' : value.toFixed(2) + '%';
const signed = (value: string, positive: boolean) => (positive ? '+' : '') + value.replace('-', '−');
const cost = (value: number | null) => value === null ? 'Unavailable' : '$' + value.toFixed(4);

export default function ReportsPage() {
  const params = useSearchParams();
  const { identityVersion } = useSessionSnapshot();
  const role = params.get('workspace') === 'promoter' ? 'promoter' : 'advertiser';
  return <ReportWorkspace key={identityVersion + ':' + role + ':' + params.toString()} role={role} params={params.toString()} />;
}

function ReportWorkspace({ role, params }: { role: ReportRole; params: string }) {
  const { locale } = useLanguage();
  const router = useRouter();
  const query = useMemo(() => new URLSearchParams(params), [params]);
  const [preset, setPreset] = useState(query.get('preset') ?? (query.has('from') ? 'custom' : '7'));
  const [from, setFrom] = useState(query.get('from') ?? reportPreset('7')[0]);
  const [to, setTo] = useState(query.get('to') ?? reportPreset('7')[1]);
  const [compare, setCompare] = useState(query.get('compare') === 'true');
  const [state, setState] = useState<{ report?: DailyReport; error?: string }>({});
  const [retry, setRetry] = useState(0);
  const [groupBy, setGroupBy] = useState<'campaign' | 'ad' | 'type'>('campaign');
  const viewParam = query.get('view');
  const view = viewParam === 'daily' || viewParam === 'breakdown' ? viewParam : 'overview';
  const views = [
    ['overview', 'Overview'],
    ['daily', role === 'promoter' ? 'Daily Activity' : 'Daily Performance'],
    ['breakdown', role === 'promoter' ? 'Breakdown' : 'Campaign & Ad Breakdown'],
  ] as const;
  const [page, setPage] = useState(0);
  const promoter = role === 'promoter';
  useEffect(() => {
    const controller = new AbortController();
    const filters = new URLSearchParams();
    for (const key of ['from', 'to', 'compare']) {
      const value = query.get(key);
      if (value !== null) filters.set(key, value);
    }
    readDailyReport(role, filters.toString(), controller.signal).then(
      report => { if (!controller.signal.aborted) setState({ report }); },
      error => { if (!controller.signal.aborted) setState({ error: error.message }); },
    );
    return () => controller.abort();
  }, [query, role, retry]);
  const report = state.report;
  const groups = report ? (groupBy === 'campaign' ? aggregateCampaigns(report.breakdown) : report.breakdown) : [];
  // Only worth showing once something other than pictures has run.
  const byType = report?.byType?.some(row => row.adType !== 'image') ? report.byType : null;
  const showTypes = groupBy === 'type' && byType;
  const pageSize = 20;
  return (
    <div className={styles.root}>
      <header>
        <h1 className={styles.title}>{promoter ? 'Earnings report' : 'Advertising report'}</h1>
        <p className={styles.secondary}>{promoter ? 'Daily publisher earnings by campaign and ad.' : 'Daily delivery, spend and billing by campaign and ad.'}</p>
      </header>
      <form className={styles.filters} onSubmit={event => {
        event.preventDefault();
        const next = new URLSearchParams({ from, to, preset, compare: String(compare) });
        if (promoter) next.set('workspace', 'promoter');
        if (view !== 'overview') next.set('view', view);
        router.push('/reports?' + next.toString());
      }}>
        <Field label="Period"><Select value={preset} onChange={event => {
          const next = event.target.value;
          setPreset(next);
          if (next !== 'custom') {
            const [start, end] = reportPreset(next);
            setFrom(start); setTo(end);
          }
        }}>{presets.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
        <Field label="From"><Input type="date" required value={from} max={to} onChange={event => { setFrom(event.target.value); setPreset('custom'); }} /></Field>
        <Field label="To"><Input type="date" required value={to} min={from} max={reportPreset('today')[1]} onChange={event => { setTo(event.target.value); setPreset('custom'); }} /></Field>
        <Checkbox label="Compare previous period" checked={compare} onChange={event => setCompare(event.target.checked)} />
        <Button type="submit">Apply</Button>
      </form>
      <nav className={styles.views} aria-label="Report views">
        {views.map(([id, label]) => {
          const next = new URLSearchParams(params);
          next.set('view', id);
          return <Link href={'/reports?' + next.toString()} key={id} aria-current={view === id ? 'page' : undefined}>{label}</Link>;
        })}
      </nav>
      {state.error && <ActionFeedback variant="destructive" title="Report could not be loaded" action={<Button variant="outline" onClick={() => { setState({}); setRetry(value => value + 1); }}>Try again</Button>}>{state.error}</ActionFeedback>}
      {!state.error && !report && <p role="status">Loading report…</p>}
      {retry > 0 && report && <ActionFeedback variant="success" title="Report updated" />}
      {report && <>
        <p className={styles.secondary}>{formatDayRange(report.from, report.to, locale)} · {report.timezone} · Updated <DateTime value={report.updatedAt} time /></p>
        {view === 'overview' && <>
          <Summary report={report} />
          {promoter ? <p className={styles.secondary}>Earnings and withdrawals are tracked separately.{' '}
            <a className={styles.link} href={new URL('/transactions', ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL)).href}>View wallet transactions</a>
          </p> : <p className={styles.secondary}><Link className={styles.link} href="/billing">View Billing &amp; Wallet</Link></p>}
          {report.comparison && <Comparison report={report} />}
          <section className={styles.surface}><h2>{promoter ? 'Earnings trend' : 'Spend trend'}</h2><Trend report={report} /></section>
        </>}
        {view === 'daily' && <section className={styles.surface} aria-labelledby="daily-report-title">
          <h2 id="daily-report-title">{promoter ? 'Daily activity' : 'Daily performance'}</h2>
          <p className={styles.secondary}>{promoter ? 'Earnings follow the qualifying event date. Recoveries appear on their posting date.' :
            'Event spend follows the qualifying event date. Debits and credits follow their posting date. A debit can include fractional spend carried from an earlier day.'}</p>
          <ReportTable role={role} label="Date" rows={report.daily.map(row => ({ key: row.date, label: formatDay(row.date, locale) + (row.incomplete ? ' · In progress' : ''), metrics: row }))} />
        </section>}
        {view === 'breakdown' && <section className={styles.surface} aria-labelledby="report-breakdown-title">
          <div className={styles.sectionHeading}><h2 id="report-breakdown-title">Breakdown</h2>
            <Field label="Group by"><Select value={groupBy} onChange={event => { setGroupBy(event.target.value as typeof groupBy); setPage(0); }}>
              <option value="campaign">Campaign</option><option value="ad">Ad</option>{byType && <option value="type">Ad type</option>}
            </Select></Field>
          </div>
          {showTypes ? <>
            <ReportTable role={role} label="Ad type" rows={showTypes.map(row => ({ key: row.adType, label: typeNames[row.adType] ?? row.adType, metrics: row }))} />
            <p className={styles.secondary}>Amounts that belong to no single ad are left out.</p>
          </> : groups.length === 0 ? <p>No recorded activity in this period.</p> : <>
            <ReportTable role={role} label={groupBy === 'campaign' ? 'Campaign' : 'Campaign / Ad'} rows={groups.slice(page * pageSize, (page + 1) * pageSize).map(row => ({
              key: (row.campaignId ?? '') + ':' + (row.creativeId ?? ''),
              label: (promoter && row.campaignId ? 'Campaign ' + row.campaignId.slice(0, 12) : row.campaign || 'Campaign unavailable') + (groupBy === 'ad' ? ' / ' + (promoter && row.creativeId ? 'Ad ' + row.creativeId.slice(0, 12) : row.creative || (row.creativeId ? 'Untitled ad' : 'Campaign-level posting')) : ''),
              metrics: row,
            }))} />
            {groups.length > pageSize && <div className={styles.pagination}>
              <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              <span>{page + 1} of {Math.ceil(groups.length / pageSize)}</span>
              <Button variant="outline" disabled={(page + 1) * pageSize >= groups.length} onClick={() => setPage(page + 1)}>Next</Button>
            </div>}
          </>}
        </section>}
      </>}
    </div>
  );
}

function Summary({ report }: { report: DailyReport }) {
  const t = report.totals;
  const cards: [string, string][] = report.role === 'promoter' ? [
    ['Confirmed earnings (cash)', money(metric(t, 'confirmed'))], ['Pending earnings (cash)', money(metric(t, 'pending'))],
    ['Promotional confirmed earnings', money(metric(t, 'promoConfirmed'))], ['Promotional pending earnings', money(metric(t, 'promoPending'))],
    ['Average confirmed per selected day', money(BigInt(metric(t, 'confirmed')) / BigInt(report.daily.length || 1), false)],
    ['Earnings adjustments', money(metric(t, 'adjustments'))],
  ] : [
    ['Event spend (cash)', money(metric(t, 'spend'))], ['Billable impressions', count(metric(t, 'billableImpressions'))],
    ['Billable clicks', count(metric(t, 'billableClicks'))], ['Observed CTR', percent(ratio(metric(t, 'clicks'), metric(t, 'impressions'), 100))],
  ];
  const more: [string, string][] = report.role === 'promoter' ? [] : [
    ['Bonus credit spend', money(metric(t, 'bonusSpend'))], ['Bonus impressions', count(metric(t, 'bonusImpressions'))],
    ['Posted debits', money(metric(t, 'posted'))], ['Posted credits', money(metric(t, 'credits'))],
    ['Observed clicks', count(metric(t, 'clicks'))], ['Valid clicks', count(metric(t, 'validClicks'))], ['Billed clicks', count(metric(t, 'billedClicks'))],
    ['Cost per billable click', cost(ratio(metric(t, 'cpcSpend'), metric(t, 'billableClicks'), 1e-9))],
    ['Cost per 1,000 billable impressions', cost(ratio(metric(t, 'cpmSpend'), metric(t, 'billableImpressions'), 1e-6))],
  ];
  return <>
    <Cards items={cards} />
    {more.length > 0 && <details className={styles.more}><summary>More numbers</summary><Cards items={more} /></details>}
  </>;
}

function Cards({ items }: { items: [string, string][] }) {
  return <dl className={styles.cards}>{items.map(([label, value]) => <div className={styles.surface} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function Comparison({ report }: { report: DailyReport }) {
  const { locale } = useLanguage();
  if (!report.comparison) return null;
  const key = report.role === 'promoter' ? 'confirmed' : 'spend';
  const previous = metric(report.comparison.totals, key);
  const delta = BigInt(metric(report.totals, key)) - BigInt(previous);
  const change = ratio(delta.toString(), previous, 100);
  return <section className={styles.surface}>
    <h2>Previous period</h2>
    <p>{formatDayRange(report.comparison.from, report.comparison.to, locale)} · {money(previous)}</p>
    <p>Change in {key === 'spend' ? 'event spend' : 'confirmed earnings'} {signed(money(delta), delta > 0n)} · {signed(percent(change), change !== null && change > 0)}</p>
  </section>;
}

function Trend({ report }: { report: DailyReport }) {
  const { locale } = useLanguage();
  const key = report.role === 'promoter' ? 'confirmed' : 'spend';
  const values = report.daily.map(row => Number(metric(row, key)));
  const max = Math.max(0, ...values);
  if (!max || values.length < 2) return <p className={styles.secondary}>No trend to display for this period.</p>;
  const highest = report.daily[values.indexOf(max)];
  return <>
    <p className={styles.secondary}>Highest day: {money(metric(highest, key))} on {formatDay(highest.date, locale)}</p>
    <div aria-hidden="true" className={styles.trend}>{values.map((value, index) =>
      <span key={report.daily[index].date} style={{ height: (Math.max(0, value) / max * 100) + '%' }}
        title={formatDay(report.daily[index].date, locale) + ' ' + money(metric(report.daily[index], key))} />)}</div>
    <div aria-hidden="true" className={styles.trendDates}><span>{formatDay(report.daily[0].date, locale)}</span><span>{formatDay(report.daily[values.length - 1].date, locale)}</span></div>
  </>;
}

function ReportTable({ role, label, rows }: { role: ReportRole; label: string; rows: { key: string; label: string; metrics: Metrics }[] }) {
  const promoter = role === 'promoter';
  type Column = { key: keyof Metrics; label: string; currency?: boolean };
  const amounts: Column[] = promoter ? [
    { key: 'confirmed', label: 'Confirmed', currency: true }, { key: 'pending', label: 'Pending', currency: true },
    { key: 'adjustments', label: 'Adjustments', currency: true },
  ] : [
    { key: 'spend', label: 'Event spend', currency: true }, { key: 'posted', label: 'Posted debits', currency: true },
    { key: 'credits', label: 'Posted credits', currency: true },
  ];
  const columns: Column[] = [...amounts, { key: 'billableImpressions', label: 'Billable impressions' }, { key: 'billableClicks', label: 'Billable clicks' }];
  return <div className={styles.tableRegion}>
    <Table phoneCards scrollLabel={label + ' report table'} aria-label={label + ' report'}>
      <TableHeader><TableRow><TableHead scope="col">{label}</TableHead>
        {columns.map(column => <TableHead key={column.key} scope="col">{column.label}</TableHead>)}
      </TableRow></TableHeader>
      <TableBody>{rows.map(row => <TableRow key={row.key}><th scope="row" className={styles.rowLabel}>{row.label}</th>
        {columns.map(column => <TableCell key={column.key} data-label={column.label}>{column.currency ? money(metric(row.metrics, column.key)) : count(metric(row.metrics, column.key))}</TableCell>)}
      </TableRow>)}</TableBody>
    </Table>
  </div>;
}
