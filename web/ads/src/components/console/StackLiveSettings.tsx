'use client';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useRef, useState } from 'react';
import { adsApi } from '../../lib/ads-api-client';
import type { CampaignDetails } from '../../lib/campaign-editor';
import { findSaveConflict, saveConflictText, type LiveField } from '../../lib/live-save';
import { inherited, type DailySchedule } from '../../lib/daily-schedule';
import { ScheduleEditor } from './ScheduleEditor';
import { LocationTargeting } from './LocationTargeting';
import { Button, Input } from '../ui';

export function StackLiveSettings({ campaign, stackId, onSaving, onSaved }: {
  campaign: CampaignDetails;
  stackId: string;
  onSaving: () => void;
  onSaved: () => Promise<void>;
}) {
  const stack = campaign.adStacks.find(row=>row.id===stackId)!;
  const [name,setName] = useState(stack.name);
  const [schedule,setSchedule] = useState<DailySchedule>(stack.settings?.schedule ?? inherited());
  const [devices,setDevices] = useState<string[]>(stack.settings?.targetDevices ?? []);
  const [geo,setGeo] = useState<'inherit'|'global'|'targeted'>(stack.settings?.geoMode === 'targeted' ? 'targeted' : stack.settings?.geoMode === 'global' ? 'global' : 'inherit');
  const [locations,setLocations] = useState((stack.settings?.locations ?? []).flatMap(place=>typeof place.id==='string'?[place.id]:[]));
  const [error,setError] = useState('');
  const [conflict,setConflict] = useState('');
  const [base,setBase] = useState(campaign);
  const settings = (latest: CampaignDetails) => latest.adStacks.find(row=>row.id===stackId)?.settings;
  const fields: LiveField[] = [
    ['Ad group name',latest=>latest.adStacks.find(row=>row.id===stackId)?.name],['Schedule',latest=>settings(latest)?.schedule],
    ['Devices',latest=>settings(latest)?.targetDevices],['Locations',latest=>[settings(latest)?.geoMode,settings(latest)?.locations?.map(place=>place.id)]],
  ];
  const [pending,setPending] = useState(false);
  const lock = useRef(false);
  return <details>
    <summary style={{minHeight:44,cursor:'pointer'}}>Edit ad group settings</summary>
    <p className="cf-field-hint">These changes go live when saved. Your ads keep running.</p>
    <form style={{display:'grid',gap:12,paddingBlock:12}} onSubmit={async event=>{
      event.preventDefault();
      if(lock.current)return;
      lock.current=true;setPending(true);setError('');setConflict('');onSaving();
      try {
        await adsApi().liveStackSettings(campaign.id,stackId,{
          requestId:crypto.randomUUID(),expectedRevision:base.contentRevision??1,expectedUpdatedAt:base.updatedAt,
          name,schedule,targetDevices:devices,geoMode:geo,locations:geo==='targeted'?locations:[],
        });
        await onSaved();
      } catch(failure) {
        const found = await findSaveConflict(failure,base,fields);
        if(found) {setBase(found.latest);setConflict(saveConflictText(found.changed));}
        else setError(failure instanceof Error?failure.message:'Ad group settings could not be saved.');}
      finally {lock.current=false;setPending(false);}
    }}>
      <Field label="Ad group name">
        <Input required maxLength={100} value={name} onChange={event=>setName(event.target.value)} />
      </Field>
      <ScheduleEditor value={schedule} campaign={campaign.schedule ?? undefined} onChange={setSchedule} disabled={pending} />
      <fieldset className="cf-field cf-radio-group"><legend className="cf-field-label">Devices (none selected inherits campaign settings)</legend>
        <div style={{display:'flex',flexWrap:'wrap',columnGap:20}}>{['desktop','mobile','android','ios','tablet'].map(device=>
          <Checkbox key={device} label={device} checked={devices.includes(device)} onChange={event=>setDevices(previous=>event.target.checked?[...previous,device]:previous.filter(item=>item!==device))} />
        )}</div>
      </fieldset>
      <Field label="Locations"><Select value={geo} onChange={event=>setGeo(event.target.value as typeof geo)}>
        <option value="inherit">Inherit campaign locations</option><option value="global">All countries</option><option value="targeted">Selected locations</option>
      </Select></Field>
      {geo==='targeted' && <LocationTargeting value={locations} onChange={setLocations} disabled={pending} />}
      {conflict && <ActionFeedback variant="warning" title="Not saved yet">{conflict}</ActionFeedback>}
      {error && <ActionFeedback variant="destructive" title="Ad group settings could not be saved">{error}</ActionFeedback>}
      <Button loading={pending} type="submit" style={{justifySelf:'start'}}>{pending?'Saving…':'Save ad group settings'}</Button>
    </form>
  </details>;
}
