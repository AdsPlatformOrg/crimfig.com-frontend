'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError } from '@crimfig/api-client';
import { adsApi } from '../../lib/ads-api-client';
import { amount, fieldValue } from '../../lib/admin-format';
import { resolvedSchedule, scheduleText } from '../../lib/daily-schedule';
import { TextAdPreview } from './TextAdPreview';
import { MediaPreview } from '../MediaPreview';
import { ActionFeedback } from '../ui/action-feedback';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { emptyReason, ReasonFields, reasonText, type ReasonValue } from './ReasonFields';
import styles from './SubmissionReview.module.css';

type Api = ReturnType<typeof adsApi>;
type Detail = Awaited<ReturnType<Api['submissionReview']>>;
type Body = Parameters<Api['reviewSubmission']>[1];
type Ad = NonNullable<Detail['ads'][number]['replaces']>;

function safeLink(value: string) {
  try { const url = new URL(value); return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : null; } catch { return null; }
}
function devices(value: unknown) {
  let list = value;
  if (typeof value === 'string') try { list = JSON.parse(value); } catch { list = value.split(','); }
  return Array.isArray(list) && list.length ? fieldValue('targetDevices', list) : 'All devices';
}
function hours(campaign: unknown, legacyHours?: unknown, group?: unknown) {
  try { const schedule = resolvedSchedule(campaign, group, legacyHours); return `${scheduleText(schedule)}${schedule.mode === 'custom' ? ' (Lagos time)' : ''}`; } catch { return 'could not be read'; }
}

function AdContent({ ad }: { ad: Ad }) {
  const link = safeLink(ad.destinationUrl);
  const text = ad.adType === 'text';
  return <div className={styles.ad} data-text={text || undefined}>
    {text && <TextAdPreview ad={ad} allSizes />}
    {ad.imageUrl && <div className={styles.media}><MediaPreview source={ad.imageUrl} mode="review" /></div>}
    {ad.videoUrl && <div className={styles.media}><MediaPreview source={ad.videoUrl} mode="review" /></div>}
    <div className={styles.words}>
      {ad.headline && <strong>{ad.headline}</strong>}
      {ad.bodyText && <p>{ad.bodyText}</p>}
      {ad.ctaText && <p>Button: {ad.ctaText}</p>}
      <p>Link: {link ? <a href={link} target="_blank" rel="noopener noreferrer">{ad.destinationUrl}</a> : <>{ad.destinationUrl || 'none'} <strong>(this link cannot be opened)</strong></>}</p>
      {text && <p>Open the link. Check that the last page that loads matches the words and the website name on the ad.</p>}
    </div>
  </div>;
}

/** One campaign, its links and every waiting ad. One press saves every decision, or none. */
export function SubmissionReview({ submissionId }: { submissionId: string }) {
  const router = useRouter();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [rejected, setRejected] = useState<Record<string, ReasonValue>>({});
  const [whole, setWhole] = useState<ReasonValue | null>(null);
  const [saving, setSaving] = useState(false);
  /** A request whose result is not known. The same request is sent again, so nothing is decided twice. */
  const [unknown, setUnknown] = useState<Body | null>(null);
  const busy = useRef(false), latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    setDetail(null); setError(''); setRejected({}); setWhole(null); setUnknown(null);
    try {
      const result = await adsApi().submissionReview(submissionId);
      if (request === latest.current) setDetail(result);
    } catch (e) {
      if (request === latest.current) setError(e instanceof ApiError && e.status === 409 ? 'This campaign is no longer waiting for review.'
        : e instanceof ApiError && e.status === 403 ? 'Your account cannot review campaigns.' : 'This campaign could not be loaded.');
    }
  }, [submissionId]);
  useEffect(() => { void load(); return () => { latest.current++; }; }, [load]);

  const back = <p><Link href="/admin/moderation">Back to campaigns waiting for review</Link></p>;
  if (!detail) return <section className={`cf-moderation cf-admin-ui ${styles.page}`} aria-label="Campaign review">
    {back}
    {error ? <ActionFeedback variant="destructive" title={error} action={<Button type="button" variant="outline" onClick={() => void load()}>Try again</Button>} /> : <p role="status">Loading the campaign…</p>}
  </section>;

  const { campaign, ads, reasons } = detail;
  const labels = reasons.map(reason => reason.label);
  const send = (value: ReasonValue) => {
    const code = reasons.find(reason => reason.label === value.choice)?.code, note = value.note.trim();
    return { ...(code ? { reasonCode: code } : {}), ...(note ? { advertiserNote: note } : {}) };
  };
  const refused = ads.filter(ad => rejected[ad.id]), approved = ads.length - refused.length;
  const complete = whole ? !!reasonText(whole) : refused.every(ad => reasonText(rejected[ad.id]));
  const locked = saving || !!unknown || !detail.canReview;
  const plural = (n: number) => `${n} ${n === 1 ? 'ad' : 'ads'}`;
  const thing = detail.kind === 'campaign' ? 'campaign' : plural(ads.length);
  const action = whole ? 'Reject the whole campaign'
    : !refused.length ? `Approve ${thing}`
    : !approved ? `Reject ${thing}`
    : `Approve ${plural(approved)} and reject ${refused.length}`;

  async function save(body: Body) {
    if (busy.current) return;
    busy.current = true; setSaving(true); setError('');
    const request = latest.current;
    try {
      const result = await adsApi().reviewSubmission(campaign.id, body);
      if (request !== latest.current) return;
      if (result.requestId !== body.requestId || result.submissionId !== submissionId) throw new Error('unconfirmed');
      router.push(`/admin/moderation?done=${result.outcome}`);
    } catch (e) {
      if (request !== latest.current) return;
      if (e instanceof ApiError && e.outcome !== 'unknown' && e.status && e.status < 500) {
        setUnknown(null);
        setError(e.status === 409 ? 'This campaign changed or was already reviewed, so nothing was saved. Load it again to see what is waiting.'
          : e.status === 403 ? 'Your account cannot do this review. Nothing was saved.' : `Nothing was saved. ${e.message}`);
      } else setUnknown(body);
    } finally { busy.current = false; if (request === latest.current) setSaving(false); }
  }
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (locked || !complete || !detail) return;
    void save({
      requestId: crypto.randomUUID(), expectedRevision: detail.contentRevision, submissionId,
      approvedAdIds: whole ? [] : ads.filter(ad => !rejected[ad.id]).map(ad => ad.id),
      rejectedAds: whole ? [] : refused.map(ad => ({ id: ad.id, ...send(rejected[ad.id]) })),
      ...(whole ? { rejectCampaign: send(whole) } : {}),
    });
  }
  function mark(id: string, reject: boolean) {
    setRejected(current => { const next = { ...current }; if (reject) next[id] = emptyReason; else delete next[id]; return next; });
  }
  const places = (group: string | null) => detail.locations.filter(place => place.adGroupId === group).map(place => place.name).join(', ');
  const name = (ad: Ad, index: number) => ad.headline || `Ad ${index + 1}`;

  return <section className={`cf-moderation cf-admin-ui ${styles.page}`} aria-label="Campaign review">
    {back}
    <header>
      <h1 className="cf-page-title" style={{ overflowWrap: 'anywhere' }}>{campaign.title}</h1>
      <p className="cf-muted">{detail.kind === 'new_ads' ? 'New ads for a running campaign' : 'New campaign'}{detail.submittedAt && <>, sent <DateTime value={detail.submittedAt} time /></>}</p>
      <Badge variant="outline">{detail.stage === 'reviewer' ? 'Needs first review' : 'Needs second review'}</Badge>
    </header>
    {detail.blocker && <ActionFeedback variant="info" title={detail.blocker} />}
    <div className={`cf-surface ${styles.panel}`}>
      <h2 className="cf-section-title">Campaign</h2>
      <dl className="cf-mod-fields">
        {campaign.description && <div><dt>Description</dt><dd>{campaign.description}</dd></div>}
        {campaign.category && <div><dt>Category</dt><dd>{campaign.category}</dd></div>}
        <div><dt>Budget</dt><dd>{amount(campaign.budgetUsdCents, 'USD')}{campaign.dailyBudgetUsdCents ? `, up to ${amount(campaign.dailyBudgetUsdCents, 'USD')} a day` : ''}</dd></div>
        <div><dt>Dates</dt><dd>{campaign.startsAt ? <DateTime value={campaign.startsAt} /> : 'Starts when approved'}{campaign.endsAt ? <> to <DateTime value={campaign.endsAt} /></> : ', no end date'}</dd></div>
        <div><dt>Places</dt><dd>{places(null) || 'Everywhere'}</dd></div>
        <div><dt>Devices</dt><dd>{devices(campaign.targetDevices)}</dd></div>
        <div><dt>Hours</dt><dd>{hours(campaign.schedule, campaign.targetHours)}</dd></div>
      </dl>
    </div>
    <form className="cf-section" onSubmit={submit}>
      <h2 className="cf-section-title">{plural(ads.length)} to check</h2>
      {ads.map((ad, index) => {
        const group = detail.adGroups.find(item => item.id === ad.adStackId), reason = rejected[ad.id];
        const own = group ? [places(group.id), group.targetDevices && devices(group.targetDevices), group.schedule && group.schedule.mode !== 'inherit' && hours(campaign.schedule, campaign.targetHours, group.schedule)].filter(Boolean).join('; ') : '';
        return <fieldset key={ad.id} disabled={locked || !!whole} className={`cf-surface ${styles.card}`} data-rejected={!!reason || undefined}>
          <legend className={styles.legend}>Ad {index + 1} of {ads.length}</legend>
          {group && <p className="cf-muted">Ad group: {group.name}{own ? `. Only: ${own}` : ''}</p>}
          <AdContent ad={ad} />
          {ad.replaces && <details><summary>See the ad it replaces</summary><AdContent ad={ad.replaces} /></details>}
          <div className={styles.choice}>
            <Badge variant={reason ? 'destructive' : 'success'}>{reason ? 'Will be rejected' : 'Will be approved'}</Badge>
            {detail.canReview && <Button type="button" variant="outline" aria-label={reason ? `Approve ${name(ad, index)} instead` : `Reject ${name(ad, index)}`} onClick={() => mark(ad.id, !reason)}>{reason ? 'Approve instead' : 'Reject this ad'}</Button>}
          </div>
          {reason && <div className="cf-section">
            <p className="cf-muted">The advertiser sees this reason.</p>
            <ReasonFields options={labels} value={reason} onChange={value => setRejected(current => ({ ...current, [ad.id]: value }))} />
          </div>}
        </fieldset>;
      })}
      {detail.canReview && <div className={`cf-surface ${styles.card}`}>
        {whole && <fieldset disabled={locked} className="cf-section" style={{ border: 0, margin: 0, padding: 0 }}>
          <legend className={styles.legend}>Reject the whole campaign</legend>
          <p className="cf-muted">No ad will show. The advertiser sees this reason and can fix the campaign and send it again.</p>
          <ReasonFields options={labels} value={whole} onChange={setWhole} />
        </fieldset>}
        {!whole && <p>{!detail.finishes ? 'After this, a different manager does the second review.' : approved ? 'This finishes the review. Approved ads can show from the start date.' : 'This finishes the review. No ad here will show.'}</p>}
        {error && <ActionFeedback variant="destructive" title={error} action={<Button type="button" variant="outline" onClick={() => void load()}>Load it again</Button>} />}
        {unknown && <ActionFeedback variant="warning" title="We could not confirm that this was saved"
          action={<Button type="button" loading={saving} disabled={saving} onClick={() => void save(unknown)}>Check again</Button>}>Checking again never saves a decision twice.</ActionFeedback>}
        <div className="cf-report-actions">
          <Button type="submit" variant={whole || !approved ? 'destructive' : 'default'} loading={saving && !unknown} disabled={locked || !complete}>{saving ? 'Saving…' : action}</Button>
          {detail.kind === 'campaign' && <Button type="button" variant="outline" disabled={locked} onClick={() => setWhole(whole ? null : emptyReason)}>{whole ? 'Cancel' : 'Reject the whole campaign'}</Button>}
        </div>
        {!complete && <p className="cf-muted">Choose a reason for each rejection first.</p>}
      </div>}
    </form>
    <p><Link href={`/admin/moderation/items?itemType=campaign&itemId=${campaign.id}`}>History, claims and staff notes</Link></p>
  </section>;
}
