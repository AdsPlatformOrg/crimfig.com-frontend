'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { sessionFetch } from '../../../../../lib/session';
import { ActionFeedback } from '../../../../../components/ui/action-feedback';
import { Button } from '../../../../../components/ui/button';
import { Field } from '../../../../../components/ui/field';
import { Select } from '../../../../../components/ui/select';
import { AdStationSlotSwitch, type AdStationSlot } from '../../../../../components/console/adstation/AdStationSlotSwitch';
import styles from '../../../../../components/console/adstation/AdStationWorkspace.module.css';

interface Website { id: string; domain: string; verificationStatus: string; policyStatus: string }
interface Slot extends AdStationSlot { lifecycleStatus: string; retiredAt?: string | null }

async function rows<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const response = await sessionFetch(path, { cache: 'no-store', signal });
  const json = await response.json();
  if (!response.ok || !Array.isArray(json.data)) throw new Error('Unavailable');
  return json.data;
}

export default function AdStationChooseSlotPage() {
  const requestedWebsite = useSearchParams().get('websiteId');
  const [websites, setWebsites] = useState<Website[]>();
  const [websiteId, setWebsiteId] = useState('');
  const [slots, setSlots] = useState<Slot[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [slotRevision, setSlotRevision] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    rows<Website>('/api/v1/promoters/websites', controller.signal).then(data => {
      if (controller.signal.aborted) return;
      const verified = data.filter(site => site.verificationStatus === 'verified' && site.policyStatus !== 'suspended');
      setWebsites(verified);
      setWebsiteId(current => [current, requestedWebsite].find(id => verified.some(site => site.id === id)) ?? verified[0]?.id ?? '');
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [requestedWebsite, attempt]);

  useEffect(() => {
    if (!websiteId) return;
    const controller = new AbortController();
    setFailed(false);
    rows<Slot>('/api/v1/publisher/websites/' + websiteId + '/slots', controller.signal).then(data => {
      if (!controller.signal.aborted) setSlots(data.filter(slot => !slot.retiredAt && ['network', 'hybrid', 'direct'].includes(slot.slotType)));
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [websiteId, attempt, slotRevision]);

  const website = websites?.find(site => site.id === websiteId);
  const slotsUrl = '/publisher/websites/' + encodeURIComponent(websiteId) + '/slots';

  return <div className={styles.workspace}>
    <header className={styles.header}>
      <div>
        <h1 className="cf-page-title">Choose a slot</h1>
        <p className="cf-muted">Turn on AdStation for an ad slot you already use. It can show your sponsor ads and CrimFig Network ads with the same code.</p>
      </div>
      <Button asChild variant="outline"><Link href={'/publisher/adstation' + (websiteId ? '?websiteId=' + encodeURIComponent(websiteId) : '')}>Back to AdStation</Link></Button>
    </header>
    {failed && <ActionFeedback variant="destructive" title="Your websites or ad slots could not be loaded."
      action={<Button variant="outline" size="sm" onClick={() => setAttempt(value => value + 1)}>Try again</Button>} />}
    {!failed && !websites && <p role="status">Loading your websites…</p>}
    {websites?.length === 0 && <section className={styles.panel}><h2>Verify a website first</h2>
      <p>AdStation works on websites you have verified.</p><Link className={styles.link} href="/publisher/websites">Open Websites &amp; Ad Slots</Link></section>}
    {website && <section className={styles.panel} aria-labelledby="choose-slot">
      <h2 id="choose-slot">Ad slots</h2>
      <Field label="Website" className={styles.property}>
        <Select value={websiteId} onChange={event => { setSlots(undefined); setNotice(''); setWebsiteId(event.target.value); }}>
          {websites!.map(site => <option key={site.id} value={site.id}>{site.domain}</option>)}
        </Select>
      </Field>
      {website.policyStatus !== 'approved' && <p>Sponsor ads can show after this website is approved.</p>}
      {notice && <ActionFeedback variant="success" title={notice}
        action={<Link className={styles.link} href={'/publisher/adstation?websiteId=' + encodeURIComponent(websiteId)}>Open AdStation</Link>} />}
      {!failed && !slots && <p role="status">Loading ad slots…</p>}
      {slots?.length === 0 && <p>This website has no ad slots yet. Create one, add its code to your website, then turn on AdStation.</p>}
      {!!slots?.length && <ul className={styles.slotChoices}>{slots.map(slot => <li key={slot.id}>
        <div><Link className={styles.link} href={slotsUrl + '/' + encodeURIComponent(slot.id)}>{slot.name}</Link>
          <p>{slot.slotType === 'network' ? 'AdStation is off.' : 'AdStation is on.'}</p></div>
        <AdStationSlotSwitch key={slot.updatedAt} slot={slot} disabled={slot.lifecycleStatus === 'suspended'} onSaved={enabled => {
          setNotice(enabled ? 'AdStation is on for ' + slot.name + '. You can now add a sponsor ad.' : 'AdStation is off for ' + slot.name + '.');
          setSlotRevision(value => value + 1);
        }} />
      </li>)}</ul>}
      <div className={styles.actions}><Button asChild variant="outline"><Link href={slotsUrl + '/new'}>Create ad slot</Link></Button></div>
    </section>}
  </div>;
}
