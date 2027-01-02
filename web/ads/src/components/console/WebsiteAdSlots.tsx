'use client';
import { ActionFeedback } from '@/components/ui/action-feedback';
import {Archive,Code,Copy,Pause,Play} from "lucide-react";
import {ConsequentialConfirmDialog} from "./ConsequentialConfirmDialog";
import {useId,useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {sessionFetch,dashboardSession} from '../../lib/session';
import {Button} from '../ui/button';
import {Badge} from '../ui/badge';
import {Card,CardContent} from '../ui/card';
import {Input} from '../ui/input';
import {Field} from '@/components/ui/field';
import {Select} from '@/components/ui/select';
import {Checkbox} from '@/components/ui/checkbox';
import {Tabs, TabsContent, TabsList, TabsTrigger} from '../ui/tabs';
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from '../ui/table';
import {AdSizePolicy,type AdSizeMode} from './AdSizePolicy';
import {AdStationSlotSwitch} from './adstation/AdStationSlotSwitch';
import {AdStationSlotAds} from './adstation/AdStationSlotAds';
import {SlotInstallation, useSlotEmbed} from './SlotInstallation';
import styles from './WebsiteAdSlots.module.css';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';

type Slot={id:string;websiteId:string;name:string;slotTagId:string;slotType:string;lifecycleStatus:string;installationStatus:string;width?:number|null;height?:number|null;
  allowedPresetIds:string|null;updatedAt:string;format:string;retiredAt?:string|null;allowedAdTypes?:string|null;manualReviewStatus?:string;reviewReason?:string|null;adstationReadiness?:{networkMode?:string;displayStatus?:string};slotDeliveryPreference?:string|null};
type WebsiteStatus = {
  policyStatus: string;
  verificationStatus: string;
  verificationExpiresAt?: string | null;
  isSuspended?: boolean;
};
type Snapshot={websiteId:string;slotId?:string;slots:Slot[];adTypes?:string[];websiteStatus?:WebsiteStatus};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statusTabs = [
  ['all', 'Current slots'],
  ['active', 'Active'],
  ['testing', 'Testing'],
  ['paused', 'Paused'],
  ['retired', 'Retired'],
];

function statusLabel(value: string) {
  const label = value.replace(/[_-]+/g, ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function websiteNextStep(website?: WebsiteStatus) {
  if (!website) return;
  if (website.isSuspended || website.policyStatus === 'suspended') return 'Website suspended';
  if (website.verificationStatus !== 'verified') return 'Verify website ownership';
  if (website.policyStatus === 'pending_approval') return 'Waiting for admin website review';
  if (website.policyStatus === 'rejected') return 'Website approval declined';
  if (website.policyStatus !== 'approved') return 'Website approval needed for paid ads';
}

const canSell = (slotType?: string) => slotType === 'direct' || slotType === 'hybrid';
const sponsorAdsBlocked = (slot: Slot) => canSell(slot.slotType) && slot.manualReviewStatus === 'rejected';

function slotUse(slotType: string) {
  if (slotType === 'hybrid') return 'Network and sponsor ads';
  return slotType === 'direct' ? 'Sponsor ads first' : 'Network ads';
}

function installationLabel(slot: Slot) {
  if (slot.installationStatus === 'verified') return 'Installation verified';
  if (slot.installationStatus === 'missing') return 'Ad display not detected';
  return 'Installation check needed';
}

function slotNextStep(slot: Slot, website?: WebsiteStatus) {
  if (slot.retiredAt || ['paused', 'suspended', 'disabled'].includes(slot.lifecycleStatus)) return installationLabel(slot);
  if (sponsorAdsBlocked(slot)) return 'Sponsor ads blocked by CRIMFIG';
  if (slot.installationStatus !== 'verified') return installationLabel(slot);
  return websiteNextStep(website) ?? installationLabel(slot);
}

/** The server refuses new slots for these websites, so show the next step instead of the form. */
function CreateBlocked({website, websiteId}: {website: WebsiteStatus; websiteId: string}) {
  const page = `/publisher/websites/${websiteId}`;
  if (website.verificationStatus !== 'verified') return <ActionFeedback variant="info" title="Verify your website first"
    action={<Button asChild variant="outline"><Link href={`${page}#ownership-verification`}>Verify your website</Link></Button>}>
    Show us that this website is yours, then you can create an ad slot.
  </ActionFeedback>;
  return <ActionFeedback variant="warning" title="This website is suspended"
    action={<Button asChild variant="outline"><Link href={page}>View website status</Link></Button>}>
    You cannot create ad slots for it.
  </ActionFeedback>;
}

const createBlocked = (website?: WebsiteStatus) => !!website
  && (website.verificationStatus !== 'verified' || !!website.isSuspended || website.policyStatus === 'suspended');

function ids(slot?:Slot):string[]{try{const value=JSON.parse(slot?.allowedPresetIds??'[]');return Array.isArray(value)?value:[];}catch{return [];}}
/** Nothing saved means pictures only. */
function adTypes(slot?:Slot):string[]{try{const value=JSON.parse(slot?.allowedAdTypes??'["image"]');return Array.isArray(value)?value:['image'];}catch{return ['image'];}}
export function WebsiteAdSlots({websiteId,slotId,mode='list',created=false}:{websiteId:string;slotId?:string;mode?:'list'|'new'|'detail';created?:boolean}){
  const router=useRouter(),base=`/publisher/websites/${websiteId}/slots`;
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState(''),[status,setStatus]=useState('all'),[sort,setSort]=useState<'name'|'updatedAt'>('updatedAt');
  const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false), [decision,setDecision]=useState<"pause"|"resume"|"duplicate"|"retire"|null>(null);
  // Until the owner chooses, the code is open while the slot still needs it.
  const [installationChoice,setInstallationChoice]=useState<boolean>();
  const focusInstallation=useRef(false);
  const [installationResult,setInstallationResult]=useState<{variant:'success'|'warning'|'destructive';title:string;detail?:string}>();
  const installationId=useId();
  const installationHeading=useRef<HTMLHeadingElement>(null);
  const actionTrigger=useRef<HTMLButtonElement|null>(null);
  const [recovery,setRecovery]=useState<{body:Record<string,unknown>;target?:string}|null>(null);
  const sequence=useRef(0),lock=useRef(false),mutation=useRef<{key:string;requestId:string}|null>(null);
  const slots=snapshot?.websiteId===websiteId&&snapshot.slotId===slotId?snapshot.slots:[],slot=slots.find(item=>item.id===slotId);
  const loaded=snapshot?.websiteId===websiteId&&snapshot.slotId===slotId;
  const websiteStatus = snapshot?.websiteId === websiteId ? snapshot.websiteStatus : undefined;
  const textOpen = loaded && !!snapshot?.adTypes?.includes('text');
  const websiteStep = websiteNextStep(websiteStatus);
  const creating=mode==='new'||(mode==='list'&&loaded&&!slots.length);
  const installationOpen=installationChoice??(!!slot&&slot.installationStatus!=='verified');
  const load=useCallback(async()=>{
    const current=++sequence.current;setLoading(true);setError('');
    if(!uuid.test(websiteId)){setError('Invalid website reference.');setLoading(false);return;}
    try{
      const response=await sessionFetch(`/api/v1/publisher/websites/${websiteId}/slots`,{cache:'no-store'}),json=await response.json();
      if(!response.ok||!Array.isArray(json.data))throw new Error(json.message||'Ad slots could not be loaded.');
      if(current===sequence.current)setSnapshot({websiteId,slotId,slots:json.data,websiteStatus:json.websiteStatus,adTypes:Array.isArray(json.availableAdTypes)?json.availableAdTypes:['image']});
    }catch(error){if(current===sequence.current)setError(error instanceof Error?error.message:'Ad slots unavailable.');}
    finally{if(current===sequence.current)setLoading(false);}
  },[websiteId,slotId]);
  useEffect(()=>{setNotice('');setDecision(null);setInstallationChoice(undefined);setInstallationResult(undefined);void load();return()=>{sequence.current++;};},[load]);
  const filtered=slots.filter(item=>(status==='all'?!item.retiredAt:status==='retired'?!!item.retiredAt:item.lifecycleStatus===status&&!item.retiredAt)&&`${item.name} ${item.slotTagId}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):Date.parse(b.updatedAt)-Date.parse(a.updatedAt));
  async function mutate(action:string,body:Record<string,unknown>,target=slotId){
    if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');
    const key=JSON.stringify({action,target,body,version:action==='create'?null:slot?.updatedAt});
    if(mutation.current?.key!==key)mutation.current={key,requestId:crypto.randomUUID()};
    let receiptKey='';
    try{
      if(action==='create'){
        const profile=await dashboardSession().getProfile();receiptKey=`crimfig:slot-create:v1:${profile.userId}:${websiteId}`;
        const saved=localStorage.getItem(receiptKey);
        if(saved){const pending=JSON.parse(saved);if(pending.key!==key){setRecovery({body:pending.body,target:pending.target});throw new Error('An earlier slot creation is unconfirmed. Finish saving it before creating another slot.');}mutation.current={key,requestId:pending.requestId};}
        else localStorage.setItem(receiptKey,JSON.stringify({...mutation.current,body,target}));
      }
      const url=action==='create'?'/api/v1/publisher/slots/managed':`/api/v1/publisher/slots/${target}/managed`;
      const response=await sessionFetch(url,{method:action==='create'?'POST':action==='retire'?'DELETE':'PATCH',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...body,requestId:mutation.current!.requestId,...(action!=='create'?{expectedUpdatedAt:slot?.updatedAt}:{})})});
      const json=await response.json();if(!response.ok||!json.data?.id){if(receiptKey&&response.status>=400&&response.status<500)localStorage.removeItem(receiptKey);throw new Error(json.message||'The change could not be confirmed.');}
      if(receiptKey)localStorage.removeItem(receiptKey);setRecovery(null);
      mutation.current=null;setDecision(null);setNotice(action==='retire'?'Ad slot retired. Historical activity is retained.' : action === 'pause' ? 'Ad slot paused.' : action === 'resume' ? 'Ad slot resumed.' : 'Ad slot saved.');
      if(action==='create')router.push(`${base}/${json.data.id}?created=1`);else await load();
    }catch(error){setDecision(null);setError(error instanceof Error?error.message:'The change could not be confirmed.');}
    finally{lock.current=false;setBusy(false);}
  }
  async function checkInstallation() {
    if (!slot || lock.current) return;
    lock.current = true;
    setBusy(true);
    setInstallationResult(undefined);
    const current = sequence.current;
    try {
      const response = await sessionFetch(`/api/v1/publisher/slots/${slot.id}/check-installation`, {method:'POST'});
      const json = await response.json();
      if (!response.ok || typeof json.data?.isInstalled !== 'boolean') {
        throw new Error(json.message || 'Installation could not be checked. Try again.');
      }
      if (sequence.current !== current) return;
      setInstallationResult(json.data.isInstalled
        ? {variant:'success',title:'Installation verified.',detail:'We detected an ad displaying on your website.'}
        : json.data.changed === false
          ? {variant:'warning',title:json.data.serveCount > 0 ? 'Your website asked for an ad, but no ad view was recorded.' : 'No ad views in the last 24 hours.',detail:'Nothing was changed. Open the page with the ad, then check again.'}
        : json.data.serveCount > 0
          ? {variant:'warning',title:'We detected an ad request but haven’t detected an ad displaying yet.',detail:'Load the page with the ad, then check again.'}
          : {variant:'warning',title:'We haven’t detected an ad request yet.',detail:'Install the ad tag and load the page with the ad, then check again.'});
      await load();
    } catch (reason) {
      if (sequence.current === current) setInstallationResult({variant:'destructive',title:reason instanceof Error ? reason.message : 'Installation could not be checked.'});
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(()=>{
    // Opening the page must not move the reader past the slot's status.
    if(installationOpen&&focusInstallation.current) installationHeading.current?.focus();
    focusInstallation.current=false;
  },[installationOpen,slotId]);
  const paused=slot?.lifecycleStatus==='paused';
  const locked=busy||loading||slot?.lifecycleStatus==='suspended';
  async function confirmAction(){
    if(!slot||!decision)return;
    if(decision==='retire')return mutate('retire',{});
    if(decision==='duplicate')return mutate('create',{
      websiteId,name:(slot.name+' copy').slice(0,150),slotType:'network',format:'general',
      allowedPresetIds:ids(slot),allowedAdTypes:textOpen&&adTypes(slot).includes('text')?['image','text']:['image'],responsive:true,
    });
    return mutate('update',{lifecycleStatus:decision==='resume'?'active':'paused'});
  }
  return <section className={styles.page}>
    <nav aria-label="Breadcrumb"><Link href={`/publisher/websites/${websiteId}`}>Website</Link> / <Link href={base}>Ad Slots</Link></nav>
    <header className={styles.header}>
      <div>
        <h1>{creating?'Create ad slot':mode==='detail'?slot?.name??'Ad slot':'Ad Slots'}</h1>
        {mode==='list'&&!creating&&<p>Each slot is a space for ads on this website.</p>}
        {creating&&<p>An ad slot is a space for ads on your website. We give you its code next.</p>}
      </div>
      {mode==='list'&&loaded&&!creating&&!createBlocked(websiteStatus)&&<Button asChild><Link href={`${base}/new`}>Create ad slot</Link></Button>}
      {mode==='detail'&&slot&&!slot.retiredAt&&<Button type="button" variant="outline" disabled={locked} onClick={event=>{actionTrigger.current=event.currentTarget;setDecision(paused?'resume':'pause');}}>
          {paused?<Play size={16} aria-hidden="true"/>:<Pause size={16} aria-hidden="true"/>}{paused?'Resume':'Pause'}
        </Button>}
    </header>
    {error && <ActionFeedback variant={notice || recovery ? 'warning' : 'destructive'}
      title={notice ? 'Ad slot saved. The list could not be refreshed.' : recovery ? 'Ad slot creation could not be confirmed' : error}
      action={creating&&loaded?undefined:<Button type="button" variant="outline" onClick={()=>void load()}>Reload slots</Button>}>
      {(notice || recovery) && error}
    </ActionFeedback>}
    {notice && !error && !loading && <ActionFeedback variant="success" title={notice} />}
    {created&&slot&&slot.installationStatus!=='verified'&&!notice&&!error&&!installationResult&&<ActionFeedback variant="success" title="Ad slot created.">Now add its code to your website.</ActionFeedback>}
    {recovery&&<section><p>Unconfirmed creation: {String(recovery.body.name??'Ad slot')}</p><Button type="button" variant="outline" disabled={busy} onClick={()=>void mutate('create',recovery.body,recovery.target)}>Finish saving this ad slot</Button></section>}
    {loading&&<p role="status">Loading ad slots…</p>}
    {mode==='list'&&!creating&&<>
      <div className={styles.filters}>
        <Field label="Search slots"><Input value={query} onChange={event=>setQuery(event.target.value)} /></Field>
      </div>
      <Tabs value={status} onValueChange={setStatus} className={styles.statusTabs}>
        <TabsList aria-label="Filter by slot status" className={styles.statusTabList}>
          {statusTabs.map(([value,label])=><TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
        </TabsList>
        {statusTabs.map(([value])=><TabsContent key={value} value={value} className={styles.statusPanel}>
          {status===value&&<>
            {!loading&&!error&&!filtered.length&&<p>No matching ad slots. Change the search or the filters.</p>}
            {!!filtered.length&&<div className={styles.table}><Table><TableHeader><TableRow><TableHead><button type="button" onClick={()=>setSort('name')}>Slot name</button></TableHead><TableHead>Shows / Ad Sizes</TableHead><TableHead>Lifecycle / next step</TableHead><TableHead><button type="button" onClick={()=>setSort('updatedAt')}>Updated</button></TableHead><TableHead>Action</TableHead></TableRow></TableHeader><TableBody>{filtered.map(item=><TableRow key={item.id}><TableCell><Link href={`${base}/${item.id}`}>{item.name}</Link></TableCell><TableCell>{slotUse(item.slotType)}<br/>{ids(item).length===0?'Automatic size':ids(item).length===1?'1 selected size':`${ids(item).length} selected sizes`}</TableCell><TableCell>{statusLabel(item.retiredAt?'retired':item.lifecycleStatus)}<br/>{slotNextStep(item,websiteStatus)}</TableCell><TableCell><DateTime value={item.updatedAt} time /></TableCell><TableCell><Link href={`${base}/${item.id}`}>Open</Link></TableCell></TableRow>)}</TableBody></Table></div>}
          </>}
        </TabsContent>)}
      </Tabs>
    </>}
    {creating&&loaded&&(websiteStatus&&createBlocked(websiteStatus)
      ? <CreateBlocked website={websiteStatus} websiteId={websiteId} />
      : <SlotForm key={websiteId} textOpen={textOpen} busy={busy} otherSlots={slots} onSave={values=>void mutate('create',{...values,websiteId})} />)}
    {mode==='detail'&&!loading&&!error&&!slot&&<p>This ad slot is unavailable for this website.</p>}
    {mode==='detail'&&slot&&<>
      <Card variant="outline" className={styles.overview}>
        <CardContent className={styles.overviewContent}>
          <h2>Slot overview</h2>
          <dl className={styles.statusSummary}>
            <div><dt>Slot status</dt><dd><Badge variant="secondary">{statusLabel(slot.retiredAt?'retired':slot.lifecycleStatus)}</Badge></dd></div>
            <div><dt>Installation</dt><dd><Badge variant="secondary">{installationLabel(slot)}</Badge></dd></div>
          </dl>
          {!slot.retiredAt&&websiteStep&&<p><strong>{websiteStep}.</strong> <Link href={`/publisher/websites/${websiteId}`}>View website status</Link></p>}
          {!slot.retiredAt&&websiteStatus?.policyStatus==='pending_approval'&&!websiteStatus.isSuspended&&websiteStatus.verificationStatus==='verified'&&
            <p>You can add your code now. We email you when your website is approved. Until then, only CRIMFIG’s own ads show, and paid ads cannot earn.</p>}
          {!slot.retiredAt&&!installationResult&&slot.installationStatus!=='verified'&&
            <p>{slot.installationStatus==='missing'?'We haven’t detected an ad displaying yet. Load the page with the ad, then check again.':'Add the code to your website and open that page. Then come back and press Check installation.'}</p>}
          {!slot.retiredAt&&<p>Something wrong with this slot? <Link href={`/support?workspace=promoter&about=slot:${slot.id}`}>Get help</Link></p>}
          {installationResult&&<ActionFeedback variant={installationResult.variant} title={installationResult.title}>{installationResult.detail}</ActionFeedback>}
          <div className={styles.installationSummary}>
            <dl>
              <dt>Slot tag ID</dt>
              <dd><code className={styles.identifier}>{slot.slotTagId}</code></dd>
            </dl>
            {!slot.retiredAt&&<div className={styles.actions}><Button type="button" variant="outline" className={styles.installationTrigger} aria-expanded={installationOpen} aria-controls={installationId}
              onClick={()=>{focusInstallation.current=!installationOpen;setInstallationChoice(!installationOpen);}}><Code size={16} aria-hidden="true"/>Installation instructions</Button>
              {slot.installationStatus!=='verified'&&<Button type="button" variant="outline" aria-disabled={locked} onClick={()=>{if(!locked)void checkInstallation();}}>
                {busy?'Checking…':'Check installation'}
              </Button>}
            </div>}
          </div>
          {!slot.retiredAt&&<p>Replace an installed tag only if you intend to switch that placement to this slot.</p>}
        </CardContent>
      </Card>
      {!slot.retiredAt&&<>
        <div id={installationId} hidden={!installationOpen} className={installationOpen ? styles.installationPanel : undefined}>
          {installationOpen&&<>
            <h2 tabIndex={-1} ref={installationHeading}>Installation instructions</h2>
            <ol className={styles.steps}>
              <li>Copy the code.</li>
              <li>Paste it into your website where you want the ad to show. The space must be at least 250 pixels wide. 300 or more is best.</li>
              <li>Open that page on your website. Then come back and press <strong>Check installation</strong>.</li>
            </ol>
            <OwnerSlotInstallation key={slot.id} slotId={slot.id} slotTagId={slot.slotTagId} websiteId={websiteId} />
          </>}
        </div>
        <section className={styles.settings} aria-labelledby={installationId+'-settings'}>
          <h2 id={installationId+'-settings'}>Slot settings</h2>
          <SlotForm key={slot.id+':'+slot.updatedAt} slot={slot} textOpen={textOpen} busy={busy} otherSlots={slots.filter(item=>item.id!==slot.id)} onSave={values=>void mutate('update',values)} />
        </section>
        {slot.slotType!=='consideration'&&<section className={styles.confirm} aria-labelledby={installationId+'-sponsors'}>
          <h2 id={installationId+'-sponsors'}>Sell this space to your own sponsors</h2>
          {slot.slotType==='network'?<p>AdStation is off. Turn it on to show your sponsor ads here alongside CRIMFIG Network ads. You keep the same code.</p>
            :<p>AdStation is on. <Link href={`/publisher/adstation?websiteId=${websiteId}`}>Manage sponsor ads</Link></p>}
          {sponsorAdsBlocked(slot)&&<ActionFeedback variant="warning" title="CRIMFIG blocked sponsor ads in this slot.">{slot.reviewReason} <Link href={`/support?workspace=promoter&about=slot:${slot.id}`}>Ask us to check it again</Link>.</ActionFeedback>}
          {canSell(slot.slotType)&&<AdStationSlotAds websiteId={websiteId} slot={slot} />}
          <AdStationSlotSwitch key={slot.id+':'+slot.updatedAt} slot={slot} disabled={locked} onSaved={enabled=>{setNotice(enabled?'AdStation is on for this slot.':'AdStation is off for this slot.');void load();}} />
        </section>}
        <section className={styles.confirm} aria-label="Manage slot">
          <h2>Manage slot</h2>
          <div className={styles.actions}>
            {['network','hybrid'].includes(slot.slotType)&&<Button type="button" variant="outline" disabled={busy||loading} onClick={event=>{actionTrigger.current=event.currentTarget;setDecision('duplicate');}}><Copy size={16} aria-hidden="true"/>Copy ad slot</Button>}
            <Button type="button" variant="destructive" disabled={locked} onClick={event=>{actionTrigger.current=event.currentTarget;setDecision('retire');}}><Archive size={16} aria-hidden="true"/>Stop ads permanently</Button>
          </div>
        </section>
        {decision&&<ConsequentialConfirmDialog open onOpenChange={open=>{if(!open){setDecision(null);setTimeout(()=>actionTrigger.current?.focus(),0);}}}
          title={decision==='duplicate'?'Copy this ad slot?':decision==='retire'?'Stop ads on this slot permanently?':decision==='resume'?'Resume ads on this slot?':'Pause ads on this slot?'}
          description={decision==='duplicate'
            ? <>The copy will use the same ad sizes as <strong>{slot.name}</strong>. The new slot comes with its own ad tag to install, and AdStation starts off.</>
            : <><strong>{slot.name}</strong>{decision==='retire'
              ? ' will stop showing ads permanently. You can still view its past activity.'
              : decision==='resume'?' can show ads again once it meets the delivery requirements.'
              : ' will stop showing ads until you resume it.'}</>}
          confirmLabel={decision==='duplicate'?'Copy ad slot':decision==='retire'?'Stop ads permanently':decision==='resume'?'Resume ads':'Pause ads'}
          confirmVariant={decision==='retire'?'destructive':'default'} isPending={busy} onConfirm={confirmAction} />}
      </>}
    </>}
  </section>;
}

function OwnerSlotInstallation({slotId, slotTagId, websiteId}: {slotId: string; slotTagId: string; websiteId: string}) {
  const {embed, error, retry} = useSlotEmbed(`/api/v1/publisher/slots/${slotId}/embed`);
  return <SlotInstallation embed={embed} error={error} onRetry={retry} slotTagId={slotTagId}
    wordPressSetup={<>Connect the CRIMFIG Ads plugin in <Link href={`/publisher/websites/${encodeURIComponent(websiteId)}#wordpress-setup`}>WordPress setup for this website</Link>.</>} />;
}

function SlotForm({slot,textOpen,otherSlots,busy,onSave}:{slot?:Slot;textOpen:boolean;otherSlots:Slot[];busy:boolean;onSave:(value:Record<string,unknown>)=>void}){
  const initial=ids(slot),[name,setName]=useState(slot?.name??''),[policy,setPolicy]=useState<AdSizeMode>(initial.length===0?'dynamic':'selected'),[selected,setSelected]=useState(initial);
  const sells=canSell(slot?.slotType);
  const hadText=adTypes(slot).includes('text'),[text,setText]=useState(hadText);
  const valid=name.trim().length>0&&name.trim().length<=150&&(policy==='dynamic'||selected.length>0);
  const sameName = otherSlots.some(item => !item.retiredAt && item.name.trim().toLowerCase() === name.trim().toLowerCase());
  const [deliveryMode, setDeliveryMode] = useState(slot?.slotDeliveryPreference ?? '');
  const selectedSizes = policy === 'dynamic' ? [] : selected;
  const sizesChanged = selectedSizes.length !== initial.length || selectedSizes.some(size => !initial.includes(size));
  return <form className={styles.form} onSubmit={event=>{event.preventDefault();if(valid)onSave({name:name.trim(),...(!slot?{slotType:'network',format:'general',allowedAdTypes:textOpen&&text?['image','text']:['image'],responsive:true}:textOpen&&text!==hadText?{allowedAdTypes:text?['image','text']:['image']}:{}),...(!slot||sizesChanged?{allowedPresetIds:selectedSizes}:{}),...(sells&&deliveryMode!==(slot?.slotDeliveryPreference??'')?{slotDeliveryPreference:deliveryMode||null}:{})});}}>
    <Field label="Slot name" hint={sameName
      ? <span role="status">You already have a slot with this name. You can keep it, but a different name is easier to tell apart.</span>
      : 'Say where the ad goes, such as Header or Sidebar. Only you see this.'}><Input required maxLength={150} value={name} onChange={event=>setName(event.target.value)} /></Field>
    {sells && <Field label="Share for Network ads" hint={<>Network ads also fill this slot when you have no sponsor ad running. Off needs another active slot on this website that shows Network ads.{slot?.adstationReadiness?.networkMode==='low'&&slot.slotDeliveryPreference==='off'?' No other slot does right now, so Low applies.':''}</>}><Select value={deliveryMode} disabled={busy} onChange={event => setDeliveryMode(event.target.value)}>
      <option value="">Use the website default</option><option value="off">Off: sponsor ads only</option><option value="low">Low: about 15% of views</option>
      <option value="medium">Medium: about 40% of views</option><option value="high">High: about 75% of views</option><option value="full">Full: Network ads only</option>
    </Select></Field>}
    <AdSizePolicy context="publisher" value={policy} selected={selected} maxWidth={slot?.width} maxHeight={slot?.height}
      onChange={(mode,sizes)=>{setPolicy(mode);if(mode!=='dynamic')setSelected(sizes);}} />
    {textOpen?<fieldset className={styles.adTypes}><legend className="cf-field-label">Ads this slot can show</legend>
      <Checkbox label="Picture ads" hint="Always on." checked disabled readOnly />
      <Checkbox label="Text ads" hint="Short words with a link, drawn to fit your slot. They pay the same as picture ads, and more ads can compete for your space." checked={text} disabled={busy} onChange={event=>setText(event.target.checked)} />
      {sells&&<p className="cf-field-hint">Your own sponsor ads stay pictures only.</p>}
    </fieldset>:<p>This slot shows image ads.</p>}
    <Button type="submit" loading={busy} disabled={busy||!valid}>{busy?'Saving…':slot?'Save settings':'Create ad slot'}</Button>
  </form>;
}
