'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdStationWorkspace, type AdStationDeliveryMode } from '../../../../components/console/adstation/AdStationWorkspace';
import { sessionFetch } from '../../../../lib/session';
import { ActionFeedback } from '../../../../components/ui/action-feedback';
import { Button } from '../../../../components/ui/button';
import { Field } from '../../../../components/ui/field';
import { Select } from '../../../../components/ui/select';
import styles from '../../../../components/console/adstation/AdStationWorkspace.module.css';

interface Website {
  id: string; domain: string; verificationStatus: string;
  deliveryPreference?: AdStationDeliveryMode;
}

export default function PromoterAdStationPage() {
  const [websites, setWebsites] = useState<Website[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [requested, setRequested] = useState<{ websiteId: string | null; dealId?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    void sessionFetch('/api/v1/promoters/websites', { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('Websites unavailable');
      const body = await response.json();
      if (!Array.isArray(body.data)) throw new Error('Websites unavailable');
      if (controller.signal.aborted) return;
      setWebsites(body.data);
      const params = new URLSearchParams(window.location.search);
      const requestedId = params.get('websiteId');
      setRequested({ websiteId: requestedId, dealId: params.get('dealId') ?? undefined });
      setSelectedId(current => [current, requestedId].find(id => body.data.some((site: Website) => site.id === id)) ?? body.data[0]?.id ?? '');
      setStatus('ready');
    }).catch(() => { if (!controller.signal.aborted) setStatus('failed'); });
    return () => controller.abort();
  }, [attempt]);
  const selected = websites.find(site => site.id === selectedId);
  const setup = '/publisher/adstation/setup?websiteId=' + encodeURIComponent(selected?.id ?? '');
  return <div className={styles.workspace}>
    <header className={styles.header}>
      <h1 className="cf-page-title">AdStation Control Center</h1>
      {selected && <Field label="Website" className={styles.property}>
        <Select value={selectedId} onChange={event => setSelectedId(event.target.value)}>
          {websites.map(site => <option value={site.id} key={site.id}>{site.domain}</option>)}
        </Select>
      </Field>}
      {selected && <Button asChild><Link href={setup}>Choose a slot</Link></Button>}
    </header>
    {status === 'loading' && <p role="status">Loading your websites…</p>}
    {status === 'failed' && <ActionFeedback variant="destructive" title="Your websites could not be loaded."
      action={<Button variant="outline" size="sm" onClick={() => setAttempt(value => value + 1)}>Try again</Button>} />}
    {status === 'ready' && !selected && <section className={styles.panel}><h2>Add your first website</h2><p>You need a website before you can sell ad space to your own sponsors.</p><Button asChild><Link href="/publisher/websites?action=new">Add website</Link></Button></section>}
    {status === 'ready' && selected && <AdStationWorkspace key={selected.id} websiteId={selected.id} websiteDomain={selected.domain} initialPreference={selected.deliveryPreference} initialDealId={requested?.websiteId === selected.id ? requested.dealId : undefined} />}
  </div>;
}
