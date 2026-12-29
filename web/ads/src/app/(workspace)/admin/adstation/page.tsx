'use client';

import { useEffect, useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { ReasonFields, emptyReason, reasonText } from '../../../../components/console/ReasonFields';
import { sessionFetch } from '../../../../lib/session';
import styles from '../../../../components/console/adstation/AdStationWorkspace.module.css';

interface Entry {
  domain: string;
  deal: { id: string; campaignTitle: string; clientName: string; status: string; destinationUrl: string; imageUrl?: string };
}
const REMOVAL_REASONS = ['The ad breaks our ad policies', 'The ad or its link is misleading or unsafe', 'The owner asked for this'] as const;
const endpoint = '/api/v1/admin/adstation/direct-campaigns';

export default function AdminAdStationPage() {
  const [entries, setEntries] = useState<Entry[]>();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<Entry>();
  const [reason, setReason] = useState(emptyReason);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ variant: 'success' | 'warning' | 'destructive'; title: string }>();

  useEffect(() => {
    const controller = new AbortController();
    setEntries(undefined);
    void sessionFetch(endpoint + '?' + new URLSearchParams({ search: filter }), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const body = await response.json();
        if (!controller.signal.aborted) setEntries(body.data);
      }).catch(() => {
        if (!controller.signal.aborted) setMessage({ variant: 'destructive', title: 'Direct deals could not be loaded.' });
      });
    return () => controller.abort();
  }, [filter]);

  async function remove() {
    if (!selected || busy) return;
    setBusy(true);
    setMessage(undefined);
    try {
      const response = await sessionFetch(endpoint + '/' + selected.deal.id + '/remove', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: reasonText(reason) }),
      });
      if (!response.ok) throw new Error();
      setEntries(current => current?.map(entry => entry.deal.id === selected.deal.id ?
        { ...entry, deal: { ...entry.deal, status: 'archived' } } : entry));
      setSelected(undefined);
      setMessage({ variant: 'success', title: 'Direct deal removed from delivery.' });
    } catch {
      setMessage({ variant: 'warning', title: 'Removal could not be confirmed. Check the deal status before trying again.' });
    } finally { setBusy(false); }
  }

  return <section className={styles.workspace}>
    <h1>AdStation Direct Deals</h1>
    <form className={styles.actions} onSubmit={event => { event.preventDefault(); if (filter !== search.trim()) setMessage(undefined); setFilter(search.trim()); }}>
      <label>Campaign title<Input value={search} maxLength={150} onChange={event => setSearch(event.target.value)} /></label>
      <Button type="submit">Search</Button>
    </form>
    {message && <ActionFeedback {...message} />}
    {!entries ? !message && <p role="status">Loading Direct deals…</p> : entries.length === 0 ? <p>No Direct deals found.</p> :
      entries.map(entry => <article key={entry.deal.id} className={styles.panel}>
        <h2>{entry.deal.campaignTitle}</h2>
        <p>{entry.domain} · {entry.deal.clientName} · {entry.deal.status}</p>
        {entry.deal.imageUrl && <img className={styles.dealThumbnail} src={entry.deal.imageUrl} alt="" loading="lazy" />}
        <p>{entry.deal.destinationUrl}</p>
        {entry.deal.status !== 'archived' && <Button variant="outline" disabled={busy} onClick={() => { setSelected(entry); setReason(emptyReason); }}>Review removal</Button>}
        {selected?.deal.id === entry.deal.id && <form className={styles.form} onSubmit={event => { event.preventDefault(); void remove(); }}>
          <p>Removing this deal stops delivery permanently. The deal stays visible in the audit directory.</p>
          <ReasonFields options={REMOVAL_REASONS} value={reason} onChange={setReason} />
          <div className={styles.actions}><Button type="button" variant="outline" disabled={busy} onClick={() => setSelected(undefined)}>Cancel</Button>
            <Button type="submit" disabled={busy || !reasonText(reason)}>{busy ? 'Removing…' : 'Remove from delivery'}</Button></div>
        </form>}
      </article>)}
  </section>;
}
