import { houseSampleCatalog } from './house-samples';

export type SlotSubject = {
  id: string; label?: string; slotTagId: string; slotType: string; format?: string; responsive?: boolean;
  width?: number | null; height?: number | null; allowedPresetIds?: string | null;
  lifecycleStatus: string; installationStatus: string; installationCheckedAt?: string | null;
  manualReviewStatus?: string | null; reviewReason?: string | null; retiredAt?: string | null;
};
export type WebsiteSubject = {
  id: string; label?: string; verificationStatus?: string; verificationExpiresAt?: string | null;
  policyStatus?: string; isActive?: boolean; isSuspended?: boolean;
};

export const canShowSponsorAds = (slotType: string) => slotType === 'direct' || slotType === 'hybrid';

export const websiteOwned = (website?: WebsiteSubject) => website?.verificationStatus === 'verified' && !!website.verificationExpiresAt;

const statuses: Record<string, string> = {
  active: 'On', testing: 'Testing', installation_pending: 'Waiting for code', paused: 'Paused', suspended: 'Suspended', disabled: 'Off', draft: 'Draft',
};
export function slotStatus(slot: SlotSubject) {
  return slot.retiredAt ? 'Retired' : statuses[slot.lifecycleStatus] ?? slot.lifecycleStatus.replaceAll('_', ' ');
}

const types: Record<string, string> = {
  network: 'Network ads', hybrid: 'Network and sponsor ads', direct: 'Sponsor ads first', consideration: 'Website review slot',
};
export const slotTypeLabel = (slotType: string) => types[slotType] ?? slotType.replaceAll('_', ' ');

export function slotSize(slot: SlotSubject) {
  let presets: unknown;
  try { presets = JSON.parse(slot.allowedPresetIds ?? '[]'); } catch { presets = []; }
  if (Array.isArray(presets) && presets.length) {
    return presets.map(id => {
      const size = houseSampleCatalog.assets.find(item => item.preset === id);
      return size ? `${size.width} × ${size.height}` : String(id).replaceAll('_', ' ');
    }).join(', ');
  }
  if (!slot.responsive && slot.width && slot.height) return `${slot.width} × ${slot.height}`;
  return 'Any size that fits';
}

const policies: Record<string, string> = {
  rejected: 'was rejected', testing: 'is limited to house ads', pending_approval: 'is waiting for approval', unverified: 'has not asked for approval',
};
/** What stops this slot being turned on. The server applies the same rules in adminUpdateSlotLifecycle. */
export function activationBlockers(slot: SlotSubject, website?: WebsiteSubject): string[] {
  if (!website) return ['The website details could not be loaded.'];
  const blockers: string[] = [];
  if (!websiteOwned(website)) blockers.push('Website ownership is not verified.');
  if (website.isSuspended || website.policyStatus === 'suspended') blockers.push('The website is suspended.');
  else if (website.policyStatus !== 'approved') blockers.push(`The website ${policies[website.policyStatus ?? ''] ?? 'is not approved'}.`);
  if (slot.slotType === 'direct') {
    if (website.isActive === false) blockers.push('The website is switched off.');
    if (slot.manualReviewStatus === 'rejected') blockers.push('Sponsor ads are blocked on this slot.');
  } else if (slot.installationStatus !== 'verified') blockers.push('The ad code has not been found on the website yet.');
  return blockers;
}

/** A short message staff can paste into an email or chat for the person who runs the website. */
export function clientInstructions({ slotName, domain, slotSnippet, sdkSnippet, shortcode }: {
  slotName: string; domain?: string | null; slotSnippet: string; sdkSnippet: string; shortcode?: string;
}) {
  return [
    'Hello,',
    `Here is the Crimfig ad code for "${slotName}"${domain ? ` on ${domain}` : ''}.`,
    `1. Paste this where the ad should show:\n\n${slotSnippet}`,
    `2. Paste this once on the same page, just before </body>. Add it only once, even if the page has several Crimfig ads:\n\n${sdkSnippet}`,
    ...(shortcode ? [`If your website uses WordPress with the Crimfig Ads plugin, use only this shortcode instead:\n\n${shortcode}`] : []),
    'Then open the page once and let us know, so we can check that the ad shows.',
  ].join('\n\n');
}
