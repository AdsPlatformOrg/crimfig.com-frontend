'use client';

import { ActionFeedback } from '@/components/ui/action-feedback';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { sessionFetch } from '../../../lib/session';
import { dealSlotIds, dealStatusLabel, imageFitsSlot } from '../../../lib/sponsor-ads';
import { Button } from '../../ui/button';
import { Checkbox } from '../../ui/checkbox';
import { Field } from '../../ui/field';
import { Input } from '../../ui/input';
import { RadioGroup } from '../../ui/radio-group';
import { Select } from '../../ui/select';
import { Badge } from '../../ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../ui/tabs';
import { ImagePreparation, type PreparedImageAsset } from '../ImagePreparation';
import { directTermsVersion } from './direct-terms';
import styles from './AdStationWorkspace.module.css';
import { DateTime } from '../../../../../../shared/ui/datetime/DateTime';
import { formatDay } from '../../../../../../shared/ui/datetime/dates';
import { useLanguage } from '../../../../../../shared/ui/localization/LocalizationProvider';

const deliveryModes = [
  ['off', 'Off'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['full', 'Full'],
] as const;
export type AdStationDeliveryMode = typeof deliveryModes[number][0];
interface Slot {
  id: string; name: string; slotType: string; format: string; slotTagId: string;
  slotDeliveryPreference?: AdStationDeliveryMode | null;
  allowedPresetIds?: string | null; width?: number | null; height?: number | null;
  retiredAt?: string | null;
  lifecycleStatus?: string; isConsiderationSlot?: boolean; isConsiderationVerified?: boolean;
  adstationReadiness?: {
    networkActiveOnWebsite: boolean; manualReviewApprovedOnCurrentRevision: boolean;
    liveEligible: boolean; displayStatus: string; blockerReasons: string[]; networkMode?: AdStationDeliveryMode;
  };
}
interface WebsiteStatus { policyStatus: string; verificationStatus: string; isSuspended?: boolean }
interface Deal {
  id: string; clientName: string; campaignTitle: string; destinationUrl: string;
  targetImpressions: number; deliveredImpressions: number; deliveredClicks: number; status: string;
  slotId?: string | null; slotIds?: string[] | null; imageUrl?: string | null; mediaAssetId?: string | null;
  width?: number | null; height?: number | null; startsAt?: string; endsAt?: string | null;
  eligibleSizes?: Array<{ id: string; width: number; height: number }>;
}
interface PerformanceRow { source: 'direct' | 'network'; slotId: string | null; dealId: string | null; day: string; views: number; clicks: number }
interface SlotEarnings { slotId: string | null; pendingCents: number; clearedCents: number }
interface Props {
  websiteId?: string; websiteDomain?: string; initialPreference?: AdStationDeliveryMode; onClose?: () => void;
  /** Opens this deal for editing once it has loaded. */
  initialDealId?: string;
}

interface TermsReceipt {
  version: string;
  acceptedAt: string | null;
}

const termsEndpoint = '/api/v1/adstation/direct-terms';
const termsPage = '/adstation/terms';

async function uploadDirectImage(body: FormData, signal: AbortSignal): Promise<PreparedImageAsset> {
  const response = await request('/api/v1/adstation/direct-creatives/prepared', {
    method: 'POST', body, signal,
  });
  return response.data;
}

/** The server refused the change and said why. */
class RefusedError extends Error {}

async function request(path: string, init?: RequestInit) {
  const response = await sessionFetch(path, init);
  if (!response.ok) {
    const message = response.status >= 400 && response.status < 500 ? (await response.json().catch(() => null))?.message : undefined;
    throw typeof message === 'string' ? new RefusedError(message) : new Error('The request could not be completed. Please try again.');
  }
  return response.json();
}

const canSell = (slot: Slot) => slot.slotType === 'direct' || slot.slotType === 'hybrid';

export function AdStationWorkspace(props: Props) {
  return <PropertyWorkspace key={props.websiteId ?? 'none'} {...props} />;
}

function useAdStationPerformance(websiteId?: string) {
  const [days, setDays] = useState(30);
  const [attempt, setAttempt] = useState(0);
  const [rows, setRows] = useState<PerformanceRow[]>();
  const [earnings, setEarnings] = useState<SlotEarnings[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!websiteId) return;
    const controller = new AbortController();
    setRows(undefined);
    setEarnings(undefined);
    setFailed(false);
    const to = new Date();
    const from = new Date(to.getTime() - days * 86400000);
    const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
    void request('/api/v1/adstation/websites/' + websiteId + '/analytics?' + query, { signal: controller.signal })
      .then(response => {
        if (controller.signal.aborted) return;
        if (Array.isArray(response.data?.rows)) setRows(response.data.rows);
        else setFailed(true);
        if (Array.isArray(response.data?.earnings)) setEarnings(response.data.earnings);
      }, () => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [websiteId, days, attempt]);
  function changePeriod(nextDays: number) {
    if (nextDays === days) return;
    setRows(undefined);
    setEarnings(undefined);
    setFailed(false);
    setDays(nextDays);
  }

  return { days, changePeriod, rows, earnings, failed, retry: () => setAttempt(value => value + 1) };
}

function totals(items: PerformanceRow[]) {
  return items.reduce((sum, row) => ({
    views: sum.views + row.views, clicks: sum.clicks + row.clicks,
  }), { views: 0, clicks: 0 });
}

function AdStationPerformance({ report, slots, deals }: {
  report: ReturnType<typeof useAdStationPerformance>; slots: Slot[]; deals: Deal[];
}) {
  const { locale } = useLanguage();
  const [dealId, setDealId] = useState('');
  const { rows, earnings, failed } = report;
  const slotName = (id: string | null) => slots.find(slot => slot.id === id)?.name ?? 'Slot unavailable';
  const rate = (views: number, clicks: number) => views ? (clicks / views).toLocaleString(undefined, {
    style: 'percent', maximumFractionDigits: 2,
  }) : 'Unavailable';
  const currency = (cents: number) => (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });
  return <section className={styles.form}>
    <div><h2>AdStation performance</h2><p>Click rate (CTR) is valid clicks divided by viewable impressions. For ads billed per click, impressions show how often ads were displayed.</p></div>
    <div className={styles.actions}>
      <Field label="Direct deal details" className={styles.filter}><Select value={dealId} onChange={event => setDealId(event.target.value)}>
        <option value="">All Direct deals</option>{deals.map(deal => <option key={deal.id} value={deal.id}>{deal.campaignTitle}</option>)}
      </Select></Field>
    </div>
    {failed ? <ActionFeedback variant="destructive" title="Performance data could not be loaded." /> : !rows ? <p role="status">Loading performance…</p> :
      <div className={styles.performanceGrid}>
        {(['direct', 'network'] as const).map(source => {
          const items = rows.filter(row => row.source === source && (source === 'network' || !dealId || row.dealId === dealId));
          const grouped = new Map<string, PerformanceRow>();
          for (const row of items) {
            const key = row.day + '/' + row.slotId;
            const prior = grouped.get(key);
            grouped.set(key, prior ? { ...row, views: prior.views + row.views, clicks: prior.clicks + row.clicks } : row);
          }
          const sum = totals(items);
          return <section key={source} className={styles.panel}>
            <h3>{source === 'direct' ? 'Direct Deals · 0% CrimFig fee' : 'CrimFig Network Ads'}</h3>
            <dl><dt>Viewable impressions</dt><dd>{sum.views.toLocaleString()}</dd><dt>Valid clicks</dt><dd>{sum.clicks.toLocaleString()}</dd><dt>CTR</dt><dd>{rate(sum.views, sum.clicks)}</dd></dl>
            {source === 'network' && <details>
              <summary>Pending and cleared Network earnings</summary>
              <p>Confirmed earnings from paid ad activity in this period, before any wallet recovery deductions.</p>
              {!earnings ? <p>Earnings unavailable.</p> : earnings.length === 0 ? <p>No settled earnings in this period.</p> :
                <div className={styles.table}><Table>
                  <TableHeader><TableRow><TableHead>Slot</TableHead><TableHead>Pending</TableHead><TableHead>Cleared</TableHead></TableRow></TableHeader>
                  <TableBody>{earnings.map(row => <TableRow key={row.slotId ?? 'unassigned'}>
                    <TableCell>{slotName(row.slotId)}</TableCell><TableCell>{currency(row.pendingCents)}</TableCell><TableCell>{currency(row.clearedCents)}</TableCell>
                  </TableRow>)}</TableBody>
                </Table></div>}
            </details>}
            {grouped.size === 0 ? <p>No activity in this period.</p> : <div className={styles.table}><Table>
              <TableHeader><TableRow><TableHead>Day (UTC)</TableHead><TableHead>Slot</TableHead><TableHead>Viewable impressions</TableHead><TableHead>Clicks</TableHead><TableHead>CTR</TableHead></TableRow></TableHeader>
              <TableBody>{[...grouped.values()].map(row => <TableRow key={row.day + '/' + row.slotId}>
                <TableCell>{formatDay(row.day, locale)}</TableCell><TableCell>{slotName(row.slotId)}</TableCell><TableCell>{row.views.toLocaleString()}</TableCell>
                <TableCell>{row.clicks.toLocaleString()}</TableCell><TableCell>{rate(row.views, row.clicks)}</TableCell>
              </TableRow>)}</TableBody>
            </Table></div>}
          </section>;
        })}
      </div>}
  </section>;
}

function PropertyWorkspace({ websiteId, websiteDomain, initialPreference, onClose, initialDealId }: Props) {
  const report = useAdStationPerformance(websiteId);
  const directTotals = report.rows && totals(report.rows.filter(row => row.source === 'direct'));
  const [slots, setSlots] = useState<Slot[]>();
  const [website, setWebsite] = useState<WebsiteStatus>();
  const [deals, setDeals] = useState<Deal[]>();
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [preference, setPreference] = useState<AdStationDeliveryMode>(initialPreference ?? 'low');
  const [notification, setNotification] = useState<{ error: boolean; text: string }>();
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const alive = useRef(true);
  const requestedDeal = useRef(initialDealId);
  const [copied, setCopied] = useState<string>();
  const [showDeal, setShowDeal] = useState(false);
  const [terms, setTerms] = useState<TermsReceipt>();
  const [termsError, setTermsError] = useState(false);
  const [termsAttempt, setTermsAttempt] = useState(0);
  const [image, setImage] = useState<PreparedImageAsset>();
  const [imageBusy, setImageBusy] = useState(false);
  const [everySlot, setEverySlot] = useState(true);
  const [chosenIds, setChosenIds] = useState<string[]>([]);
  const newDealButton = useRef<HTMLButtonElement>(null);
  const dealHeading = useRef<HTMLHeadingElement>(null);
  const [clientName, setClientName] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [target, setTarget] = useState('10000');
  const [editing, setEditing] = useState<Deal>();
  const [starts, setStarts] = useState('');
  const [ends, setEnds] = useState('');
  const [archiveDeal, setArchiveDeal] = useState<Deal>();
  const setupUrl = '/publisher/adstation/setup?websiteId=' + encodeURIComponent(websiteId ?? '');

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    if (!websiteId) { setLoading(false); return () => controller.abort(); }
    setLoading(true);
    void Promise.allSettled([
      request('/api/v1/publisher/websites/' + websiteId + '/slots', { signal: controller.signal }),
      request('/api/v1/adstation/websites/' + websiteId + '/direct-campaigns', { signal: controller.signal }),
    ]).then(([slotResult, dealResult]) => {
      if (controller.signal.aborted) return;
      setSlots(slotResult.status === 'fulfilled' && Array.isArray(slotResult.value.data) ? slotResult.value.data : undefined);
      setWebsite(slotResult.status === 'fulfilled' ? slotResult.value.websiteStatus : undefined);
      setDeals(dealResult.status === 'fulfilled' && Array.isArray(dealResult.value.data) ? dealResult.value.data : undefined);
      setLoading(false);
    });
    return () => controller.abort();
  }, [websiteId, revision]);

  useEffect(() => {
    if (!showDeal) return;
    const controller = new AbortController();
    setTerms(undefined);
    setTermsError(false);
    void request(termsEndpoint, { signal: controller.signal }).then(
      response => {
        if (controller.signal.aborted) return;
        if (typeof response.data?.version === 'string') setTerms(response.data);
        else setTermsError(true);
      },
      () => { if (!controller.signal.aborted) setTermsError(true); },
    );
    return () => controller.abort();
  }, [showDeal, termsAttempt]);

  useEffect(() => {
    if (showDeal) dealHeading.current?.focus();
  }, [showDeal]);

  async function mutate(path: string, body: object | undefined, method: string, text: string, confirmed?: () => void) {
    if (!websiteId || lock.current) return;
    lock.current = true;
    setPending(true);
    setNotification(undefined);
    try {
      await request(path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      if (!alive.current) return;
      confirmed?.();
      setNotification({ error: false, text });
      setRevision(value => value + 1);
    } catch (reason) {
      if (alive.current) setNotification({ error: true, text: reason instanceof RefusedError ? reason.message : 'The change could not be confirmed. Check the current status before trying again.' });
    } finally {
      lock.current = false;
      if (alive.current) setPending(false);
    }
  }

  async function copy(slot: Slot) {
    try {
      await navigator.clipboard.writeText(slot.slotTagId);
      if (alive.current) { setCopied(slot.id); setNotification({ error: false, text: 'Tag ID copied.' }); }
    } catch {
      if (alive.current) setNotification({ error: true, text: 'Copy failed. Open the slot to select its tag ID.' });
    }
  }

  function createDeal(event: FormEvent) {
    event.preventDefault();
    const mediaAssetId = image?.assetId ?? editing?.mediaAssetId;
    if (!mediaAssetId || !canUpload || imageBusy || !canPlace) return;
    if (starts && ends && starts >= ends) {
      setNotification({ error: true, text: 'The end time must be after the start time.' });
      return;
    }
    void mutate('/api/v1/adstation/direct-campaigns' + (editing ? '/' + editing.id : ''), {
      websiteId, clientName: clientName.trim(), campaignTitle: title.trim(),
      destinationUrl: url.trim(), targetImpressions: Number(target),
      slotIds: everySlot ? undefined : chosenSlots.map(slot => slot.id), mediaAssetId,
      startsAt: starts ? starts + 'Z' : undefined, endsAt: ends ? ends + 'Z' : undefined,
      status: editing?.status === 'paused' ? 'paused' : undefined,
    }, editing ? 'PATCH' : 'POST', editing ? 'Direct deal saved.' : 'Direct deal created.', () => {
      setShowDeal(false); setClientName(''); setTitle(''); setUrl(''); setTarget('10000');
      setImage(undefined); setEverySlot(true); setChosenIds([]);
      setEditing(undefined); setStarts(''); setEnds('');
      newDealButton.current?.focus();
    });
  }

  function editDeal(deal: Deal) {
    setEditing(deal); setImage(undefined); setTerms(undefined);
    setClientName(deal.clientName); setTitle(deal.campaignTitle); setUrl(deal.destinationUrl);
    setTarget(String(deal.targetImpressions));
    const ids = dealSlotIds(deal);
    setEverySlot(!ids); setChosenIds(ids ?? []);
    setStarts(deal.startsAt?.slice(0, 16) ?? ''); setEnds(deal.endsAt?.slice(0, 16) ?? '');
    setShowDeal(true);
  }

  useEffect(() => {
    const deal = deals?.find(item => item.id === requestedDeal.current && item.status !== 'archived');
    if (!deals) return;
    requestedDeal.current = undefined;
    if (deal) editDeal(deal);
  }, [deals]);

  function setDealStatus(deal: Deal, status: 'active' | 'paused' | 'archived') {
    const { clientName, campaignTitle, destinationUrl, startsAt, endsAt, targetImpressions, mediaAssetId } = deal;
    const ids = dealSlotIds(deal);
    const usable = ids?.filter(id => direct.some(slot => slot.id === id));
    const slotIds = usable?.length ? usable : ids ?? undefined;
    void mutate('/api/v1/adstation/direct-campaigns/' + deal.id, {
      websiteId, status, clientName, campaignTitle, destinationUrl,
      ...(status === 'active' ? { slotIds, startsAt, endsAt, targetImpressions, mediaAssetId } : {}),
    },
      'PATCH', 'Direct deal status saved.', () => setArchiveDeal(undefined));
  }

  const direct = slots?.filter(slot => canSell(slot) && !slot.retiredAt) ?? [];
  const liveSlots = direct.filter(slot => slot.adstationReadiness?.displayStatus === 'Live');
  const chosenSlots = direct.filter(slot => chosenIds.includes(slot.id));
  const lostSlots = chosenIds.filter(id => !direct.some(slot => slot.id === id));
  const imageSizes = image ? image.eligibleSizes : editing?.eligibleSizes;
  const targetSlots = everySlot ? liveSlots : chosenSlots;
  const unfitSlots = imageSizes ? targetSlots.filter(slot => !imageFitsSlot(imageSizes, slot)) : [];
  const placementProblem = !liveSlots.length ? undefined
    : !targetSlots.length ? 'Choose at least one slot.'
    : !targetSlots.some(slot => liveSlots.includes(slot)) ? 'None of the chosen slots is live, so this deal cannot be saved. Choose a live slot, or make one live first.'
    : unfitSlots.length === targetSlots.length ? 'This image does not fit any ' + (everySlot ? 'live AdStation' : 'chosen') + ' slot, so this deal cannot be saved. Use another image' + (everySlot ? '.' : ' or slot.')
    : undefined;
  const canPlace = liveSlots.length > 0 && !placementProblem;
  const slotHint = (slot: Slot) => [
    !liveSlots.includes(slot) && 'Not live. The ad will not show here until the slot is live.',
    imageSizes && (imageFitsSlot(imageSizes, slot) ? 'The image fits.' : 'The image does not fit, so the ad will not show here.'),
  ].filter(Boolean).join(' ') || undefined;
  const canUpload = terms?.version === directTermsVersion && Boolean(terms.acceptedAt);

  function acceptTerms() {
    if (terms?.version !== directTermsVersion || terms.acceptedAt || lock.current) return;
    lock.current = true;
    setPending(true);
    setTermsError(false);
    void request(termsEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: terms.version }),
    }).then(response => {
      if (!alive.current) return;
      if (response.data?.version === terms.version && response.data?.acceptedAt) setTerms(response.data);
      else setTermsError(true);
    }, () => {
      if (alive.current) setTermsError(true);
    }).finally(() => {
      lock.current = false;
      if (alive.current) setPending(false);
    });
  }
  const websiteApproved = website ? website.verificationStatus === 'verified' && website.policyStatus === 'approved' && !website.isSuspended : null;

  function saveSlotMode(event: FormEvent<HTMLFormElement>, slot: Slot) {
    event.preventDefault();
    const select = event.currentTarget.elements.namedItem('mode') as HTMLSelectElement;
    const mode = deliveryModes.find(([value]) => value === select.value)?.[0] ?? null;
    if (mode === (slot.slotDeliveryPreference ?? null)) return;
    void mutate('/api/v1/publisher/slots/' + slot.id, { slotDeliveryPreference: mode }, 'PATCH',
      'Network delivery setting saved for ' + slot.name + '.', () => {
        setSlots(current => current?.map(item => item.id === slot.id ? { ...item, slotDeliveryPreference: mode } : item));
      });
  }

  return <div className={styles.workspace}>
    {websiteId && <section className={styles.panel} aria-labelledby="direct-performance">
      <h2 id="direct-performance">Direct ad performance</h2>
      <div className={styles.actions}>
        <Field label="Reporting period" className={styles.filter}><Select value={report.days} onChange={event => report.changePeriod(Number(event.target.value))}>
          <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
        </Select></Field>
      </div>
      {report.failed ? <ActionFeedback variant="warning" title="Performance data could not be loaded."
        action={<Button variant="outline" size="sm" onClick={report.retry}>Try again</Button>} />
        : !directTotals && <p role="status">Loading performance…</p>}
      <dl className={styles.summaryMetrics}>
        <div><dt>Direct earnings</dt><dd>Not tracked</dd><p>Payments are collected directly from sponsors.</p></div>
        <div><dt>Viewable impressions</dt><dd>{directTotals?.views.toLocaleString() ?? '—'}</dd></div>
        <div><dt>Clicks</dt><dd>{directTotals?.clicks.toLocaleString() ?? '—'}</dd></div>
      </dl>
    </section>}
    <section className={styles.panel} aria-labelledby="direct-readiness">
      <h2 id="direct-readiness">AdStation status</h2>
      <p>{websiteDomain}</p>
      <div className={styles.gates}>
        <div><h3>Website approval</h3>
          <Badge variant="outline" className={websiteApproved ? styles.success : websiteApproved === false ? styles.warning : undefined}>{loading ? 'Checking' : websiteApproved === null ? 'Unavailable' : websiteApproved ? 'Approved' : 'Action needed'}</Badge>
          {websiteApproved === false && <Link className={styles.link} href={'/publisher/websites/' + websiteId}>View website status</Link>}
        </div>
        <div><h3>Slots with AdStation on</h3>
          <Badge variant="outline" className={liveSlots.length ? styles.success : undefined}>{loading ? 'Checking' : !slots ? 'Unavailable' : direct.length ? liveSlots.length + ' of ' + direct.length + ' live' : 'None yet'}</Badge>
          {!loading && slots && !direct.length && <Link className={styles.link} href={setupUrl}>Choose a slot</Link>}
        </div>
      </div>
    </section>
    {notification && <ActionFeedback variant={notification.error ? 'warning' : 'success'}
      title={notification.text}
      action={<Button variant="ghost" size="sm" onClick={() => setNotification(undefined)}>Dismiss</Button>} />}
    <Tabs defaultValue={initialDealId ? 'deals' : 'slots'} className={styles.panel}>
      <TabsList aria-label="AdStation views" className={styles.tabs}>
        <TabsTrigger value="slots" disabled={imageBusy}>Ad Slots</TabsTrigger>
        <TabsTrigger value="deals">Direct Deals</TabsTrigger>
        <TabsTrigger value="ratio" disabled={imageBusy}>Delivery Ratio</TabsTrigger>
        <TabsTrigger value="performance" disabled={imageBusy}>Performance</TabsTrigger>
      </TabsList>
      <TabsContent value="slots">
        <div className={styles.actions}><Link className={styles.link} href={setupUrl}>Choose a slot</Link><Link className={styles.link} href="/publisher/websites">Websites &amp; Ad Slots</Link></div>
        {loading ? <p role="status">Loading slots…</p> : !slots ? <ActionFeedback variant="destructive" title="Slots could not be loaded."
          action={<Button variant="outline" size="sm" onClick={() => setRevision(value => value + 1)}>Try again</Button>} /> : slots.length === 0 ? <p>This website has no ad slots yet. Choose or create one to begin.</p> :
          <div className={styles.table}><Table><TableHeader><TableRow>
            <TableHead>Name</TableHead><TableHead>AdStation</TableHead><TableHead>Format</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead>
          </TableRow></TableHeader><TableBody>{slots.map(slot => <TableRow key={slot.id}>
            <TableCell>{slot.name}</TableCell><TableCell>{canSell(slot) ? 'On' : 'Off'}</TableCell>
            <TableCell>{slot.format}</TableCell><TableCell>
              <Badge variant="outline">{slot.adstationReadiness?.displayStatus ?? slot.lifecycleStatus ?? 'Unavailable'}</Badge>
              {slot.adstationReadiness && <div className={styles.details}>
                {slot.adstationReadiness.blockerReasons.map(reason => <p key={reason}>{reason}</p>)}
                <p>Network share {deliveryModes.find(([mode]) => mode === (slot.adstationReadiness?.networkMode ?? slot.slotDeliveryPreference ?? preference))?.[1] ?? 'Unavailable'}</p>
              </div>}
            </TableCell><TableCell><div className={styles.actions}>
              <Button asChild variant="outline" size="sm"><Link href={'/publisher/websites/' + websiteId + '/slots/' + slot.id}>Manage</Link></Button>
              <Button variant="outline" size="sm" onClick={() => void copy(slot)}>{copied === slot.id ? 'Copied' : 'Copy tag ID'}</Button>
              {slot.slotType === 'direct' && slot.adstationReadiness && <>
                {slot.adstationReadiness.displayStatus !== 'Live' && <Button size="sm" disabled={pending || !slot.adstationReadiness.liveEligible} onClick={() => void mutate('/api/v1/publisher/slots/' + slot.id, { lifecycleStatus: 'active' }, 'PATCH', 'Slot is live.')}>Go Live</Button>}
              </>}
              {slot.isConsiderationSlot && !slot.isConsiderationVerified && <Button variant="outline" size="sm" disabled={pending} onClick={() => void mutate('/api/v1/adstation/websites/' + websiteId + '/slots/' + slot.id + '/verify-consideration', undefined, 'POST', 'Placement verification confirmed.')}>Verify placement</Button>}
            </div></TableCell>
          </TableRow>)}</TableBody></Table></div>}
      </TabsContent>
      <TabsContent value="deals">
        <div className={styles.actions}><h2>Direct deals</h2><Button ref={newDealButton} disabled={!websiteId || pending} onClick={() => { if (!showDeal) { setTerms(undefined); setShowDeal(true); } else dealHeading.current?.focus(); }}>New Direct Deal</Button><Link className={styles.link} href={termsPage} target="_blank" rel="noopener">AdStation Terms of Use (opens in a new tab)</Link></div>
        {showDeal && <section className={styles.dealEditor} aria-labelledby="direct-deal-heading">
          <div><h2 id="direct-deal-heading" ref={dealHeading} tabIndex={-1}>{editing ? 'Edit Direct Deal' : 'New Direct Deal'}</h2><p>Sponsor campaign for {websiteDomain}.</p></div>
          <form className={styles.form} onSubmit={createDeal}>
            <Field label="Client or sponsor"><Input required maxLength={255} value={clientName} onChange={event => setClientName(event.target.value)} /></Field>
            <Field label="Campaign title"><Input required maxLength={255} value={title} onChange={event => setTitle(event.target.value)} /></Field>
            <Field label="Destination URL"><Input required type="url" value={url} onChange={event => setUrl(event.target.value)} /></Field>
            <Field label="Target impressions (0 for no target)"><Input required type="number" min={0} step={1} value={target} onChange={event => setTarget(event.target.value)} /></Field>
            <Field label="Start time (UTC)"><Input type="datetime-local" value={starts} onChange={event => setStarts(event.target.value)} /></Field>
            <Field label="End time (UTC)"><Input type="datetime-local" value={ends} onChange={event => setEnds(event.target.value)} /></Field>
            <RadioGroup legend="Where should this ad run?" name="deal-slots" value={everySlot ? 'all' : 'chosen'}
              onValueChange={value => setEverySlot(value === 'all')}
              options={[{ value: 'all', label: 'All AdStation slots, including new ones' }, { value: 'chosen', label: 'Only the slots I choose' }]} />
            {!everySlot && direct.length > 0 && <fieldset className={'cf-field ' + styles.slotPicker}>
              <legend className="cf-field-label">Ad slots</legend>
              {direct.map(slot => <Checkbox key={slot.id} label={slot.name} hint={slotHint(slot)} checked={chosenIds.includes(slot.id)}
                onChange={event => { const { checked } = event.target; setChosenIds(ids => checked ? [...ids, slot.id] : ids.filter(id => id !== slot.id)); }} />)}
            </fieldset>}
            {!loading && !everySlot && lostSlots.length > 0 && direct.length > 0 && <p>{lostSlots.map(id => slots?.find(slot => slot.id === id)?.name ?? 'A chosen slot').join(', ')} no longer has AdStation on and will be removed from this deal when you save.</p>}
            {!loading && (placementProblem ? <p role="status">{placementProblem}</p>
              : everySlot && imageSizes && liveSlots.length > 0 && <p role="status">{unfitSlots.length === 0 ? 'This image fits every live AdStation slot.'
                : 'This image does not fit ' + unfitSlots.map(slot => slot.name).join(', ') + ', so the ad will not show there.'}</p>)}
            {!loading && !liveSlots.length && <p>Turn on AdStation for a live slot before creating a deal. <Link className={styles.link} href={setupUrl}>Choose a slot</Link></p>}
            <div className={styles.creative}>
              <h3>Ad image</h3>
              {canUpload ? <ImagePreparation key={editing?.id ?? 'new'} uploadPrepared={uploadDirectImage} onUploaded={setImage} onBusyChange={setImageBusy} currentUrl={image?.cdnUrl ?? editing?.imageUrl ?? undefined} currentSpecs={image} /> : <>
                {termsError && <ActionFeedback variant="warning" title="Terms acceptance could not be confirmed">Check your terms status and try again.</ActionFeedback>}
                {!terms && !termsError && <p role="status">Loading the AdStation Terms of Use…</p>}
                {terms?.version === directTermsVersion && <><p>Review the AdStation Terms of Use before your first upload. They cover creative rights, destination rules, and your responsibilities to sponsors.</p>
                  <div className={styles.actions}><Link className={styles.link} href={termsPage} target="_blank" rel="noopener">Read the terms (opens in a new tab)</Link>
                    <Button type="button" loading={pending} onClick={acceptTerms}>Agree to the terms</Button></div></>}
                {terms && terms.version !== directTermsVersion && <ActionFeedback variant="warning" title="The current terms are unavailable.">Uploads will resume when the terms are available.</ActionFeedback>}
                {termsError && <Button type="button" variant="outline" onClick={() => setTermsAttempt(value => value + 1)}>Check again</Button>}
              </>}
            </div>
            <div className={styles.actions}>
              <Button type="button" variant="outline" disabled={pending || imageBusy} onClick={() => { setShowDeal(false); newDealButton.current?.focus(); }}>Close draft</Button>
              <Button type="submit" loading={pending} disabled={pending || imageBusy || !(image || editing?.mediaAssetId) || !canUpload || !canPlace}>{pending ? 'Saving…' : editing ? 'Save deal' : 'Create deal'}</Button>
            </div>
          </form>
        </section>}
        {loading ? <p role="status">Loading deals…</p> : !deals ? <ActionFeedback variant="destructive" title="Direct deals could not be loaded."
          action={<Button variant="outline" size="sm" onClick={() => setRevision(value => value + 1)}>Try again</Button>} /> : !deals.length ? <p>Your direct client campaigns will appear here.</p> :
          <div className={styles.table}><Table><TableHeader><TableRow>
            <TableHead>Campaign</TableHead><TableHead>Client</TableHead><TableHead>Impressions</TableHead><TableHead>Clicks</TableHead><TableHead>Status</TableHead>
          </TableRow></TableHeader><TableBody>{deals.map(deal => <TableRow key={deal.id}>
            <TableCell>{deal.imageUrl && <img className={styles.dealThumbnail} src={deal.imageUrl} alt="" loading="lazy" />}<strong>{deal.campaignTitle}</strong>
              <p>{dealSlotIds(deal)?.map(id => slots?.find(slot => slot.id === id)?.name ?? 'Unavailable slot').join(', ') ?? 'All AdStation slots'}</p>
              <details><summary>Creative and flight</summary><p>{deal.width && deal.height ? `Image · ${deal.width} × ${deal.height} px` : 'Image dimensions unavailable'}</p>
                {deal.eligibleSizes?.length ? <p>Eligible creative sizes {deal.eligibleSizes.map(size => `${size.width} × ${size.height}`).join(', ')}</p> : null}
                <p>{deal.destinationUrl}</p><p><DateTime value={deal.startsAt} time /> – {deal.endsAt? <DateTime value={deal.endsAt} time /> : 'No end date'}</p></details>
            </TableCell><TableCell>{deal.clientName}</TableCell>
            <TableCell>{deal.deliveredImpressions.toLocaleString()}{deal.targetImpressions > 0 && ' / ' + deal.targetImpressions.toLocaleString()}</TableCell>
            <TableCell>{deal.deliveredClicks.toLocaleString()}</TableCell><TableCell>{dealStatusLabel(deal)}
              {deal.status !== 'archived' && <div className={styles.actions}>
                <Button size="sm" variant="outline" disabled={pending || showDeal} onClick={() => editDeal(deal)}>Edit</Button>
                {['active', 'paused'].includes(deal.status) && <Button size="sm" variant="outline" disabled={pending} onClick={() => setDealStatus(deal, deal.status === 'active' ? 'paused' : 'active')}>{deal.status === 'active' ? 'Pause' : 'Resume'}</Button>}
                <Button size="sm" variant="outline" disabled={pending} onClick={() => setArchiveDeal(deal)}>Archive</Button>
              </div>}
              {archiveDeal?.id === deal.id && <div><p>Archive {deal.campaignTitle}? Delivery stops and this deal cannot be restored.</p>
                <Button size="sm" variant="outline" disabled={pending} onClick={() => setArchiveDeal(undefined)}>Cancel</Button>
                <Button size="sm" disabled={pending} onClick={() => setDealStatus(deal, 'archived')}>Confirm archive</Button>
              </div>}
            </TableCell>
          </TableRow>)}</TableBody></Table></div>}
      </TabsContent>
      <TabsContent value="performance">
        {websiteId && <AdStationPerformance report={report} slots={slots ?? []} deals={deals ?? []} />}
      </TabsContent>
      <TabsContent value="ratio">
        <h2>Share for Network ads</h2>
        <p>Choose a website default, or set a different share for one slot.</p>
        <p>While a sponsor ad is running, Low, Medium and High give about 15%, 40% and 75% of views to Network ads. Full shows only Network ads. Off shows only sponsor ads, and needs another active slot on this website that shows Network ads.</p>
        <h3>Website default</h3>
        <p>Saved mode: {deliveryModes.find(([value]) => value === preference)?.[1] ?? 'Unavailable'}</p>
        <div className={styles.actions} role="group" aria-label="Website default Network mode">{deliveryModes.map(([value, label]) =>
          <Button key={value} aria-pressed={preference === value} variant={preference === value ? 'default' : 'outline'} disabled={!websiteId || pending}
            onClick={() => void mutate('/api/v1/adstation/websites/' + websiteId + '/delivery-preference', { preference: value }, 'PUT', 'Delivery preference saved.', () => setPreference(value))}>{label}</Button>)}</div>
        <div className={styles.slotModes}>
          <h3>Share for each slot</h3>
          {loading && !slots ? <p role="status">Loading slots…</p> : !slots ? <ActionFeedback variant="destructive" title="Slot settings could not be loaded." /> : !direct.length ? <p>Turn on AdStation for a slot to set its share.</p> : direct.map(slot => {
            const savedMode = deliveryModes.find(([value]) => value === slot.slotDeliveryPreference);
            const websiteMode = deliveryModes.find(([value]) => value === preference);
            return <form key={slot.id} className={styles.slotMode} onSubmit={event => saveSlotMode(event, slot)}>
              <div>
                <label htmlFor={'network-mode-' + slot.id}>{slot.name}</label>
                <p>Saved mode: {savedMode?.[1] ?? 'Inherit website default (' + (websiteMode?.[1] ?? 'Unavailable') + ')'}</p>
              </div>
              <Select id={'network-mode-' + slot.id} name="mode" defaultValue={savedMode?.[0] ?? ''} disabled={pending || Boolean(slot.retiredAt) || slot.lifecycleStatus === 'suspended'}>
                <option value="">Inherit website default</option>
                {deliveryModes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
              <Button type="submit" variant="outline" disabled={pending || Boolean(slot.retiredAt) || slot.lifecycleStatus === 'suspended'} aria-label={'Save mode for ' + slot.name}>Save</Button>
            </form>;
          })}
        </div>
      </TabsContent>
    </Tabs>
    {onClose && <Button variant="outline" onClick={onClose}>Close</Button>}
  </div>;
}
