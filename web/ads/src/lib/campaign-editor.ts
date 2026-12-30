import { reviewReason } from './campaign-next-step';
import { allDay, inherited, validateSchedule } from './daily-schedule';
import type { adsApi } from './ads-api-client';
import type { StackDraft } from '../components/console/AdStackEditor';
export type CampaignDetails = Awaited<ReturnType<ReturnType<typeof adsApi>['details']>>;
export function hydrateCampaign(c:CampaignDetails) {
  const strings=(v:unknown):string[]=>Array.isArray(v)?v.filter((s):s is string=>typeof s==='string'):[];
  const presetIds=(value:unknown):string[]=>{try{return strings(typeof value==='string'?JSON.parse(value):value);}catch{return [];}};
  const schedule=(v:unknown,inherit=false)=>v?validateSchedule(v,inherit):inherit?inherited():allDay();
  const stacks:StackDraft[]=c.adStacks.map(s=>({id:s.id,key:s.id,name:s.name,
    geoMode:s.settings?.geoMode==='targeted'?'targeted':s.settings?.geoMode==='global'?'global':'inherit',
    locations:(s.settings?.locations??[]).flatMap(l=>typeof l.id==='string'?[l.id]:[]),
    targetDevices:strings(s.settings?.targetDevices),targetHours:[],schedule:schedule(s.settings?.schedule,true),
    ads:c.creatives.filter(a=>a.adStackId===s.id).map(a=>({id:a.id,key:a.id,adType:a.adType??'text',headline:a.headline??'',bodyText:a.bodyText??'',ctaText:a.ctaText??'',destinationUrl:a.destinationUrl,
      mediaAssetId:a.mediaAssetId??undefined,mediaUrl:a.imageUrl??a.videoUrl??undefined,adFormat:a.adFormat==='banner'?'banner':'card',sizePolicy:a.sizePolicy??'legacy',allowedPresetIds:presetIds(a.allowedPresetIds),
      imageInfo:a.imageSpecs&&typeof a.imageSpecs.width==='number'&&typeof a.imageSpecs.height==='number'&&typeof a.imageSpecs.bytes==='number'?{width:a.imageSpecs.width,height:a.imageSpecs.height,bytes:a.imageSpecs.bytes,mimeType:a.imageSpecs.mimeType}:undefined}))}));
  return {title:c.title,description:c.description??'',category:c.category??'Other',stacks,geoMode:c.geoMode==='targeted'?'targeted' as const:'global' as const,
    locations:(c.geoLocations??[]).flatMap(l=>typeof l.id==='string'?[l.id]:[]),devices:strings(c.targetDevices),schedule:schedule(c.schedule),
    frequencyCap:c.frequencyCapPerDay??5,pricingModel:c.pricingModel==='cpc'?'cpc' as const:'cpm' as const,budgetUsd:c.budgetUsdCents/100,
    dailyBudgetUsd:c.dailyBudgetUsdCents==null?null:c.dailyBudgetUsdCents/100,cpmBidCents:c.costPerImpressionUsdCents??50,cpcBidCents:c.costPerClickUsdCents??10};
}
export function editorRecoveryScope(owner:string,id?:string,revision?:number) {return id?`${owner}:${id}:${revision}`:owner;}
export function isLiveCampaign(campaign:CampaignDetails) {return campaign.moderationStatus==='approved'&&['active','paused'].includes(campaign.status);}
type Creative=CampaignDetails['creatives'][number];
/** Ads as the owner thinks of them. A waiting or rejected new version belongs to the ad it would replace. */
export function currentAds(creatives:Creative[]) {return creatives.filter(ad=>!ad.replacesCreativeId);}
export function newVersionOf(campaign:CampaignDetails,ad:Creative) {return campaign.creatives.find(item=>item.replacesCreativeId===ad.id);}
/** How long a review takes. JED's promise (PLAN-0203): change it only if the review team cannot keep it. */
export const REVIEW_TIME='We usually finish a review within 1 business day.';
/** The promise shown beside Submit. Bonus credit is reserved again on every submission, so it never says "already reserved". */
export function submitNotice({bonus,reserved}:{bonus:boolean;reserved:boolean}) {
  if(bonus)return `Submitting reserves your bonus credit and sends the campaign for review. ${REVIEW_TIME} Your ads can start running once it is approved.`;
  if(reserved)return `Your budget is already reserved, so you won’t be charged again. Submitting sends the whole campaign for review. ${REVIEW_TIME} Your ads can start running once it is approved.`;
  return `Submitting reserves your campaign budget and sends the campaign for review. ${REVIEW_TIME} Your ads can start running once it is approved.`;
}
/** What the replacement window needs. Any ad in a live campaign, or a rejected ad that is no longer part of a submission. */
export function creativeToReplace(campaign:CampaignDetails,ad:CampaignDetails['creatives'][number]) {
  const live=isLiveCampaign(campaign),specs=ad.imageSpecs;
  if(!live&&(ad.reviewStatus!=='rejected'||campaign.currentSubmissionId))return null;
  return {...ad,expectedRevision:campaign.contentRevision??1,expectedUpdatedAt:campaign.updatedAt,live,
    keepsRunning:live&&(ad.reviewStatus==='approved'||Boolean(ad.replacesCreativeId)),
    imageUrl:ad.imageUrl??undefined,videoUrl:ad.videoUrl??undefined,mediaFormat:ad.mediaFormat??undefined,
    mediaAssetId:ad.mediaAssetId??undefined,rejectionReason:reviewReason(campaign,ad),
    imageSpecs:specs&&typeof specs.width==='number'&&typeof specs.height==='number'&&typeof specs.bytes==='number'
      ?{width:specs.width,height:specs.height,bytes:specs.bytes,mimeType:specs.mimeType}:undefined};
}
