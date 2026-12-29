import { adsApi } from './ads-api-client';
import { isLiveCampaign, type CampaignDetails } from './campaign-editor';

/** [label shown to the owner, how to read the value]. */
export type LiveField = [string, (campaign: CampaignDetails) => unknown];

/** Someone else saved first. Returns the newer campaign and the names of the fields that changed, or null for any other failure. */
export async function findSaveConflict(failure: unknown, before: CampaignDetails, fields: LiveField[]) {
  if ((failure as { status?: number } | null)?.status !== 409) return null;
  const latest = await adsApi().details(before.id).catch(() => null);
  if (!latest || !isLiveCampaign(latest) || (latest.updatedAt === before.updatedAt && latest.contentRevision === before.contentRevision)) return null;
  const text = (campaign: CampaignDetails, read: LiveField[1]) => JSON.stringify(read(campaign) ?? null);
  return { latest, changed: fields.filter(([, read]) => text(before, read) !== text(latest, read)).map(([label]) => label) };
}

export function saveConflictText(changed: string[]) {
  return `${changed.length ? `Changed since you opened this page: ${changed.join(', ')}.` : 'Another part of the campaign changed.'} What you typed is still here. Save again to use it.`;
}
