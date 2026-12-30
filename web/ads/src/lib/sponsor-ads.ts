export interface AdSize { id: string; width: number; height: number }
export interface SponsorAd {
  id: string; campaignTitle: string; clientName: string; status: string; slotId?: string | null;
  startsAt?: string; endsAt?: string | null; targetImpressions: number; deliveredImpressions: number;
  eligibleSizes?: AdSize[];
  /** Null means every AdStation slot. Missing when the API predates several slots per deal. */
  slotIds?: string[] | null;
}

/** The slots a deal was given, or null when it runs in every AdStation slot. */
export function dealSlotIds(deal: { slotId?: string | null; slotIds?: string[] | null }): string[] | null {
  return deal.slotIds ?? (deal.slotId ? [deal.slotId] : null);
}
interface SlotSizes { allowedPresetIds?: string | null; width?: number | null; height?: number | null }

/** Mirrors delivery: an approved size the image can fill, allowed in the slot and within its limits. */
export function imageFitsSlot(sizes: AdSize[], slot: SlotSizes): boolean {
  let allowed: unknown = null;
  if (slot.allowedPresetIds != null) {
    try { allowed = JSON.parse(slot.allowedPresetIds); } catch { return false; }
    if (!Array.isArray(allowed)) return false;
  }
  return sizes.some(size => (allowed === null || (allowed as unknown[]).includes(size.id)) &&
    (slot.width == null || size.width <= slot.width) && (slot.height == null || size.height <= slot.height));
}

type DealProgress = Pick<SponsorAd, 'status' | 'startsAt' | 'endsAt' | 'targetImpressions' | 'deliveredImpressions'>;

/** Why an active deal can no longer show, or null while it still can. */
export function dealFinishedLabel(deal: DealProgress, now = Date.now()): 'Ended' | 'Target reached' | null {
  if (deal.endsAt && Date.parse(deal.endsAt) <= now) return 'Ended';
  return deal.targetImpressions > 0 && deal.deliveredImpressions >= deal.targetImpressions ? 'Target reached' : null;
}

/** The status shown in the deal list. */
export function dealStatusLabel(deal: DealProgress, now = Date.now()): string {
  if (deal.status === 'archived') return 'Archived';
  const finished = dealFinishedLabel(deal, now);
  if (finished) return finished;
  if (deal.status !== 'active') return deal.status === 'paused' ? 'Paused' : 'Not running';
  return deal.startsAt && Date.parse(deal.startsAt) > now ? 'Scheduled' : 'Active';
}

/** `ready` ads are the ones that can be chosen when someone opens a page with this slot. */
export function sponsorAdState(ad: SponsorAd, slot: SlotSizes, now = Date.now()): { ready: boolean; label: string } {
  if (ad.status !== 'active') return { ready: false, label: ad.status === 'paused' ? 'Paused' : 'Not running' };
  const finished = dealFinishedLabel(ad, now);
  if (finished) return { ready: false, label: finished };
  if (ad.eligibleSizes && !imageFitsSlot(ad.eligibleSizes, slot)) return { ready: false, label: 'Image does not fit this slot' };
  if (ad.startsAt && Date.parse(ad.startsAt) > now) return { ready: false, label: 'Scheduled' };
  return { ready: true, label: 'Active' };
}
