'use client';

import { ActionFeedback } from '@/components/ui/action-feedback';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useRef, useState } from 'react';
import { adsApi } from '../../lib/ads-api-client';
import type { CampaignDetails } from '../../lib/campaign-editor';
import { findSaveConflict, saveConflictText, type LiveField } from '../../lib/live-save';
import { legacySchedule } from '../../lib/daily-schedule';
import { ScheduleEditor } from './ScheduleEditor';
import { LocationTargeting } from './LocationTargeting';
import { Button, Input, Textarea } from '../ui';

function list(value: unknown): string[] {
  if (typeof value === 'string') {
    try { return list(JSON.parse(value)); } catch { return []; }
  }
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

const liveFields: LiveField[] = [
  ['Campaign name', campaign => campaign.title], ['Internal description', campaign => campaign.description], ['Daily budget', campaign => campaign.dailyBudgetUsdCents],
  ['Views per visitor per day', campaign => campaign.frequencyCapPerDay], ['Bid', campaign => [campaign.costPerClickUsdCents, campaign.costPerImpressionUsdCents]],
  ['End date', campaign => campaign.endsAt], ['Schedule', campaign => campaign.schedule], ['Devices', campaign => list(campaign.targetDevices)],
  ['Where your ads can appear', campaign => list(campaign.channels)], ['Locations', campaign => [campaign.geoMode, (campaign.geoLocations ?? []).map(place => place.id)]],
];

export function CampaignLiveSettings({ campaign, open, onOpenChange, onSaving, onSaved, children }: {
  campaign: CampaignDetails;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Shown under the form when the settings are open. */
  children?: React.ReactNode;
  onSaving?: () => void;
  onSaved: () => Promise<void>;
}) {
  const [title,setTitle] = useState(campaign.title);
  const [description,setDescription] = useState(campaign.description ?? '');
  const [daily,setDaily] = useState(campaign.dailyBudgetUsdCents == null ? '' : String(campaign.dailyBudgetUsdCents / 100));
  const [frequency,setFrequency] = useState(campaign.frequencyCapPerDay ?? 5);
  const [bid,setBid] = useState(campaign.pricingModel === 'cpc' ? campaign.costPerClickUsdCents ?? 10 : campaign.costPerImpressionUsdCents ?? 50);
  const [schedule,setSchedule] = useState(campaign.schedule ?? legacySchedule(campaign.targetHours));
  const [devices,setDevices] = useState<string[]>(list(campaign.targetDevices));
  const [channels,setChannels] = useState<string[]>(list(campaign.channels));
  const [geo,setGeo] = useState<'global'|'targeted'>(campaign.geoMode === 'targeted' ? 'targeted' : 'global');
  const [locations,setLocations] = useState((campaign.geoLocations ?? []).flatMap(location => typeof location.id === 'string' ? [location.id] : []));
  const [endsAt,setEndsAt] = useState('');
  const [pending,setPending] = useState(false);
  const [error,setError] = useState('');
  const [conflict,setConflict] = useState('');
  const [base,setBase] = useState(campaign);
  const lock = useRef(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    setConflict('');
    onSaving?.();
    try {
      await adsApi().liveSettings(campaign.id,{
        requestId:crypto.randomUUID(),expectedRevision:base.contentRevision ?? 1,expectedUpdatedAt:base.updatedAt,
        title,description,dailyBudgetUsd:daily === '' ? null : Number(daily),frequencyCapPerDay:frequency,
        ...(campaign.pricingModel === 'cpc' ? {costPerClickCents:bid} : {costPerImpressionCents:bid}),
        schedule,targetDevices:devices,channels:channels.filter((channel): channel is 'websites'|'individuals'|'mobile_apps' => ['websites','individuals','mobile_apps'].includes(channel)),geoMode:geo,locations:geo === 'targeted' ? locations : [],
        ...(endsAt ? {endsAt:new Date(endsAt).toISOString()} : {}),
      });
      await onSaved();
    } catch (failure) {
      const found = await findSaveConflict(failure,base,liveFields);
      if (found) {setBase(found.latest);setConflict(saveConflictText(found.changed));return;}
      setError(failure instanceof Error ? failure.message : 'Settings could not be saved. Reload the campaign before retrying.');
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return <details id="live-settings" style={{scrollMarginTop:96}} open={open} onToggle={event=>onOpenChange?.(event.currentTarget.open)}>
    <summary style={{minHeight:44,cursor:'pointer'}}>Edit campaign settings</summary>
    <p className="cf-field-hint">These changes go live when saved. Your ads keep running.</p>
    <form onSubmit={save} style={{display:'grid',gap:12,paddingBlock:12}}>
      <Field label="Campaign name">
        <Input required maxLength={255} value={title} onChange={event=>setTitle(event.target.value)} />
      </Field>
      <Field label="Internal description">
        <Textarea maxLength={5000} value={description} onChange={event=>setDescription(event.target.value)} />
      </Field>
      <Field label="Daily budget (USD, leave blank for no daily limit)">
        <Input type="number" min="1" max={campaign.budgetUsdCents/100} step=".01" value={daily} onChange={event=>setDaily(event.target.value)} />
      </Field>
      <Field label={`Bid (USD cents per ${campaign.pricingModel === 'cpc' ? 'click' : '1,000 impressions'})`}>
        <Input type="number" required min={campaign.pricingModel === 'cpc' ? 10 : 50} step="1" value={bid} onChange={event=>setBid(Number(event.target.value))} />
      </Field>
      <Field label="Views per visitor per day" hint="People who share an internet connection count as one visitor.">
        <Input type="number" min="1" max="100" required value={frequency} onChange={event=>setFrequency(Number(event.target.value))} />
      </Field>
      <Field label="New end date (optional, your local time)">
        <Input type="datetime-local" value={endsAt} onChange={event=>setEndsAt(event.target.value)} />
      </Field>
      <ScheduleEditor value={schedule} onChange={setSchedule} disabled={pending} />
      <fieldset className="cf-field cf-radio-group"><legend className="cf-field-label">Devices</legend><div style={{display:'flex',flexWrap:'wrap',columnGap:20}}>{['desktop','mobile','android','ios','tablet'].map(device=>
        <Checkbox key={device} label={device} checked={devices.includes(device)} onChange={event=>setDevices(previous=>event.target.checked?[...previous,device]:previous.filter(item=>item!==device))} />
      )}</div></fieldset>
      <fieldset className="cf-field cf-radio-group"><legend className="cf-field-label">Where your ads can appear</legend><div style={{display:'flex',flexWrap:'wrap',columnGap:20}}>{['websites','individuals','mobile_apps'].map(channel=>
        <Checkbox key={channel} label={channel.replaceAll('_',' ')} checked={channels.includes(channel)} onChange={event=>setChannels(previous=>event.target.checked?[...previous,channel]:previous.filter(item=>item!==channel))} />
      )}</div></fieldset>
      <Field label="Locations">
        <Select value={geo} onChange={event=>setGeo(event.target.value as 'global'|'targeted')}>
          <option value="global">All countries</option><option value="targeted">Selected locations</option>
        </Select>
      </Field>
      {geo === 'targeted' && <LocationTargeting value={locations} onChange={setLocations} disabled={pending} />}
      {conflict && <ActionFeedback variant="warning" title="Not saved yet">{conflict}</ActionFeedback>}
      {error && <ActionFeedback variant="destructive" title="Settings could not be saved">{error}</ActionFeedback>}
      <Button type="submit" loading={pending} style={{justifySelf:'start'}}>{pending?'Saving…':'Save and go live'}</Button>
    </form>
    {children}
  </details>;
}
