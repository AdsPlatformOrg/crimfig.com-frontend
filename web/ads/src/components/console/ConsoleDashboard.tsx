'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, DollarSign, Eye, MousePointer, Plus, type LucideIcon } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { formatDay } from '../../../../../shared/ui/datetime/dates';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { getAdsDashboardCopy } from '../../lib/ads-copy';
import { dashboardData } from '../../lib/analytics-api';
import { advertiserSteps, nothingAdvertisedYet } from '../../lib/start-steps';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '../ui/chart';
import { Skeleton } from '../ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { StartHere } from './StartHere';
import { UnfinishedCampaign } from './UnfinishedCampaign';
import styles from './ConsoleDashboard.module.css';

interface DashboardSummary {
  campaignCounts?: { active: number; paused: number; underReview: number };
  financials: {
    totalBudgetUsd: number;
    totalSpentUsd: number;
    netSettledSpendUsd?: number;
    remainingBudgetUsd: number;
  };
  performance: {
    impressions: number;
    validClicks?: number;
    billedClicks?: number;
    ctr: number;
  };
}

interface DashboardData {
  summary: DashboardSummary;
  timeseries: { date: string; impressions: number; spendUsd: number }[];
  channels: { channel: string; impressions: number; validClicks?: number; percentage: number }[];
  alerts: { id: string; type: 'warning' | 'error' | 'info'; title: string; message: string; actionLabel?: string; actionUrl?: string }[];
}

const periods = [
  { value: '7d', label: '7 Days', range: 'last 7 days' },
  { value: '30d', label: '30 Days', range: 'last 30 days' },
  { value: '90d', label: '3 Months', range: 'last 3 months' },
] as const;

const alertLimit = 3;

/** The service sends `/ads/campaigns/<id>`; only the campaign part is a page here. */
const alertHref = (url?: string) => url?.match(/^\/ads(\/campaigns\/[\w-]+)/)?.[1] ?? '/campaigns';

function Metric({ label, value, note, icon: Icon }: { label: string; value: string; note?: string; icon?: LucideIcon }) {
  return (
    <Card className={styles.metric}>
      <div className={styles.metricLabel}>
        <span>{label}</span>
        {Icon && <Icon size={16} aria-hidden="true" />}
      </div>
      <strong>{value}</strong>
      {note && <p>{note}</p>}
    </Card>
  );
}

export function ConsoleDashboard() {
  const { locale } = useLanguage();
  const copy = getAdsDashboardCopy(locale);
  const [period, setPeriod] = useState<(typeof periods)[number]['value']>('30d');
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showAllAlerts, setShowAllAlerts] = useState(false);

  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    dashboardData(period).then(
      result => { if (active) setData(result); },
      reason => { if (active) setError(reason instanceof Error ? reason.message : 'Analytics unavailable.'); },
    );
    return () => { active = false; };
  }, [period, attempt]);

  const usd = (amount: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' }).format(amount);
  const count = (value: number) => value.toLocaleString(locale);
  const range = periods.find(({ value }) => value === period)?.range;
  const hasViews = data?.timeseries.some(({ impressions }) => impressions > 0);
  const hasActivity = hasViews || data?.timeseries.some(({ spendUsd }) => spendUsd > 0);

  const reports = (
    <div className={styles.dashboard}>
      <header className={styles.header}>
        <div>
          <h1>{copy.title}</h1>
          <p>Recorded account activity, including events pending verification. Use Billing for confirmed charges.</p>
        </div>
        <div className={styles.controls}>
          <div className={styles.periods} role="group" aria-label="Period">
            {periods.map(({ value, label }) => (
              <Button
                key={value}
                type="button"
                onClick={() => setPeriod(value)}
                variant={period === value ? 'default' : 'ghost'}
                size="sm"
                aria-pressed={period === value}
              >
                {label}
              </Button>
            ))}
          </div>
          <Button asChild size="sm" className={styles.create}>
            <Link href="/campaigns/new"><Plus size={16} aria-hidden="true" />New Campaign</Link>
          </Button>
        </div>
      </header>

      <UnfinishedCampaign />

      {error && (
        <ActionFeedback
          variant="destructive"
          title="Could not load your dashboard"
          action={<Button type="button" variant="outline" size="sm" onClick={() => setAttempt(value => value + 1)}>Retry analytics</Button>}
        >
          {error}
        </ActionFeedback>
      )}
      {!data && !error && (
        <div role="status">
          <span className="tw:sr-only">Loading account analytics…</span>
          <div className={styles.metrics}>
            {[0, 1, 2].map(item => <Skeleton key={item} style={{ height: 112 }} />)}
          </div>
        </div>
      )}

      {data && (
        <>
          {data.alerts.length > 0 && (
            <div className={styles.alerts}>
              {data.alerts.slice(0, showAllAlerts ? undefined : alertLimit).map(alert => (
                <ActionFeedback
                  key={alert.id}
                  variant={alert.type === 'error' ? 'destructive' : alert.type}
                  title={alert.title}
                  action={alert.actionLabel && (
                    <Button asChild variant="outline" size="sm"><Link href={alertHref(alert.actionUrl)}>{alert.actionLabel}</Link></Button>
                  )}
                >
                  {alert.message}
                </ActionFeedback>
              ))}
              {data.alerts.length > alertLimit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={styles.showAll}
                  aria-expanded={showAllAlerts}
                  onClick={() => setShowAllAlerts(value => !value)}
                >
                  {showAllAlerts ? 'Show fewer alerts' : `Show all ${data.alerts.length} alerts`}
                </Button>
              )}
            </div>
          )}

          <div className={styles.metrics}>
            <Metric label={copy.adSpend} value={usd(data.summary.financials.netSettledSpendUsd ?? data.summary.financials.totalSpentUsd)} icon={DollarSign} />
            <Metric label={copy.impressions} value={count(data.summary.performance.impressions)} icon={Eye} />
            <Metric label={copy.clicks} value={count(data.summary.performance.validClicks ?? 0)} icon={MousePointer} />
          </div>

          <section aria-labelledby="dashboard-details" className={styles.details}>
            <h2 id="dashboard-details">{copy.additionalDetails}</h2>
            <div className={styles.metrics}>
              <Metric
                label={copy.remainingBudget}
                value={usd(data.summary.financials.remainingBudgetUsd)}
                note={`of ${usd(data.summary.financials.totalBudgetUsd)} allocated`}
              />
              <Metric
                label={copy.billedCtr}
                value={data.summary.performance.impressions > 0 ? `${data.summary.performance.ctr.toFixed(2)}%` : copy.unavailable}
                note={`${count(data.summary.performance.billedClicks ?? 0)} ${copy.billedClicks}`}
              />
            </div>

            <div className={styles.charts}>
              <Card>
                <CardHeader>
                  <CardTitle>{copy.engagementTimeseries}</CardTitle>
                  <CardDescription>{copy.impressions} per day, {range}</CardDescription>
                </CardHeader>
                <CardContent>
                  {hasViews ? (
                    <ChartContainer
                      config={{ impressions: { label: copy.impressions, color: 'var(--color-crimson)' } }}
                      style={{ width: '100%', height: 220, aspectRatio: 'auto' }}
                    >
                      <AreaChart data={data.timeseries} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                        <CartesianGrid stroke="var(--border-subtle)" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={value => formatDay(String(value), locale, 'short')}
                          tickLine={false}
                          axisLine={false}
                          minTickGap={32}
                          tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                        />
                        <YAxis
                          allowDecimals={false}
                          tickFormatter={value => new Intl.NumberFormat(locale, { notation: 'compact' }).format(value)}
                          tickLine={false}
                          axisLine={false}
                          width={44}
                          tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                        />
                        <ChartTooltip content={<ChartTooltipContent labelFormatter={value => formatDay(String(value), locale)} />} />
                        <Area
                          type="linear"
                          dataKey="impressions"
                          stroke="var(--color-crimson)"
                          fill="var(--color-crimson)"
                          fillOpacity={0.12}
                          strokeWidth={2}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ChartContainer>
                  ) : (
                    <CardDescription>No ad views in this period.</CardDescription>
                  )}
                  {hasActivity && (
                    <details className={styles.daily}>
                      <summary><ChevronRight size={16} aria-hidden="true" />Daily numbers</summary>
                      <div className={styles.days} role="region" aria-label="Daily numbers" tabIndex={0}>
                        <Table density="compact">
                          <TableHeader>
                            <TableRow>
                              <TableHead>Day</TableHead>
                              <TableHead>{copy.impressions}</TableHead>
                              <TableHead>{copy.adSpend}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {[...data.timeseries].reverse().map(point => (
                              <TableRow key={point.date}>
                                <TableCell>{formatDay(point.date, locale)}</TableCell>
                                <TableCell>{count(point.impressions)}</TableCell>
                                <TableCell>{usd(point.spendUsd)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </details>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{copy.channelAttribution}</CardTitle>
                  <CardDescription>Share of {copy.impressions.toLowerCase()} by channel</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className={styles.channels} role="list">
                    {data.channels.map(({ channel, impressions, validClicks, percentage }) => (
                      <li key={channel}>
                        <div className={styles.channelRow}><strong>{channel}</strong><strong>{percentage}%</strong></div>
                        <div className={styles.track} aria-hidden="true"><span style={{ width: `${percentage}%` }} /></div>
                        <div className={styles.channelRow}>
                          <span>{count(impressions)} {copy.views}</span>
                          <span>{count(validClicks ?? 0)} {copy.clicks.toLowerCase()}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          </section>
        </>
      )}

      <Link href="/campaigns" className={`cf-card cf-card--interactive ${styles.shortcut}`}>
        <span><strong>Manage Campaigns</strong><span>View performance tables, pause, or update creatives</span></span>
        <ChevronRight size={18} aria-hidden="true" />
      </Link>
    </div>
  );

  return data && nothingAdvertisedYet(data)
    ? <StartHere title={copy.title} load={advertiserSteps} help="/how-to-use">{reports}</StartHere>
    : reports;
}
