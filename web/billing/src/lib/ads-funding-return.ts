import { fundingRequest, fundingReturn, validFundingReference, validFundingRequestId } from './funding-api';

const key = 'crimfig.ads-wallet-funding';

type AdsFundingContext = { requestId: string | null; reference: string | null; campaign?: string };

/** Only "new" or a campaign ID is accepted, so a link can never send someone to another address. */
const validCampaign = (value: unknown): value is string => typeof value === 'string' &&
  /^(new|[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(value);

export function adsFundingCampaign(search: string) {
  const values = new URLSearchParams(search).getAll('campaign');
  return values.length === 1 && validCampaign(values[0]) ? values[0] : undefined;
}

/** Where to go in Ads after the payment page: the campaign the person came from, or the wallet. */
export function adsReturnPath(context: AdsFundingContext | null) {
  const campaign = context?.campaign;
  if (!validCampaign(campaign)) return '/billing';
  return campaign === 'new' ? '/campaigns/new?step=budget' : `/campaigns/${campaign}/edit?step=budget`;
}

export function isAdsFundingEntry(search: string) {
  const query = new URLSearchParams(search);
  const sources = query.getAll('funding_source');
  return sources.length === 1 && sources[0] === 'ads' &&
    fundingRequest(search).kind === 'none' && fundingReturn(search).kind === 'none';
}

export function readAdsFunding(storage: Storage): AdsFundingContext | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data?.requestId !== null && !validFundingRequestId(data?.requestId)) return null;
    if (data.reference !== null && (!data.requestId || !validFundingReference(data.reference))) return null;
    return data;
  } catch {
    return null;
  }
}

export function saveAdsFunding(storage: Storage, context: AdsFundingContext) {
  try {
    // Later steps of the same payment keep the campaign it started from.
    const campaign = 'campaign' in context ? context.campaign : readAdsFunding(storage)?.campaign;
    storage.setItem(key, JSON.stringify({ ...context, campaign }));
  } catch {
    // Funding can continue if storage is unavailable.
  }
}

export function isAdsFundingContext(search: string, context: AdsFundingContext | null) {
  const returned = fundingReturn(search);
  if (returned.kind !== 'none') return returned.kind === 'valid' && returned.reference === context?.reference;
  const request = fundingRequest(search);
  if (request.kind !== 'none') return request.kind === 'valid' && request.requestId === context?.requestId;
  return isAdsFundingEntry(search);
}

export function shouldReturnToAds(status: string, reference: string, context: AdsFundingContext | null) {
  return status === 'confirmed' && validFundingReference(reference) && reference === context?.reference;
}
