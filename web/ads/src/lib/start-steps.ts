import { ecosystemOrigin } from '../../../../shared/ui/origins';
import { apiData, arrayData } from './api-data';
import { fetchBillingOverview } from './billing-api';
import { unfinishedCampaign } from './campaign-draft';
import { campaignListStatus } from './campaign-list-status';
import { loadCampaigns, loadWebsites } from './campaigns-api';
import { dashboardSession } from './session';
import { websiteApproval } from './website-approval';

export type StartStep = {
  label: string;
  /** `null` means we could not check. It is never shown as done. */
  done: boolean | null;
  note?: string;
  /** The person can only wait here, so the button moves on to a later step. */
  waiting?: boolean;
  action?: { label: string; href: string };
};
type Account = { userId?: string; emailVerified?: boolean };

/** The one step that gets the button. Nothing is offered past a step that must come first. */
export function nextStep(steps: readonly StartStep[]): StartStep | undefined {
  const step = steps.find(({ done, waiting }) => done === false && !waiting);
  return step?.action ? step : undefined;
}

const emailStep = (account: Account | null): StartStep => {
  const done = account?.emailVerified ?? null;
  return { label: 'Confirm your email', done, ...(done === false && { waiting: true, note: 'Open the link in the email we sent you.' }) };
};
const optional = <T,>(request: Promise<T>): Promise<T | null> => request.catch(() => null);
const account = () => optional<Account>(dashboardSession().getProfile());

function savedDraft(userId?: string) {
  try { return !!userId && !!unfinishedCampaign(localStorage, userId); } catch { return false; }
}

/** Steps for someone whose ads have never been submitted, or `null` when there is a campaign to report on. */
export async function advertiserSteps(): Promise<StartStep[] | null> {
  const [person, campaigns, billing] = await Promise.all([account(), loadCampaigns(true), optional(fetchBillingOverview())]);
  const kept = campaigns.filter(({ status }) => status !== 'trash');
  if (kept.some(({ status, moderationStatus }) => campaignListStatus(status ?? 'draft', moderationStatus) !== 'draft')) return null;

  const campaign = kept[0];
  const started = !campaign && savedDraft(person?.userId);
  const funded = billing ? billing.wallet.totalUsdCents > 0 : null;
  const unconfirmed = person?.emailVerified === false;
  const billingOrigin = ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL);
  return [
    emailStep(person),
    {
      label: 'Create a campaign', done: !!campaign,
      ...(campaign ? {} : {
        note: started ? 'You started one. It is saved on this device.' : 'Choose who should see your ad, your budget and your dates.',
        action: { label: started ? 'Continue your campaign' : 'Create a campaign', href: '/campaigns/new' },
      }),
    },
    {
      label: 'Add money', done: funded,
      ...(funded === false && (unconfirmed
        ? { note: 'Confirm your email first.' }
        : { note: 'Your ads are paid for from your wallet.', action: { label: 'Add money', href: `${billingOrigin}/dashboard?funding_source=ads` } })),
    },
    {
      label: 'Submit your campaign', done: false, note: 'We check every campaign before it runs.',
      action: campaign && { label: 'Open your campaign', href: `/campaigns/${campaign.id}` },
    },
  ];
}

type Website = { id: string; isVerified: boolean; policyStatus?: string | null; isSuspended?: boolean };
type Slot = { installationStatus?: string; lifecycleStatus?: string; retiredAt?: string | null };

/** How far a website has got. The steps follow the one that is furthest along. */
function progress(site: Website): number {
  const { state } = websiteApproval(site);
  if (state === 'suspended') return -1;
  if (!site.isVerified) return 0;
  return state === 'approved' ? 3 : state === 'pending_approval' ? 2 : 1;
}

function approvalStep(site: Website | undefined, page: string): StartStep {
  const label = 'Get approved for paid ads';
  if (!site?.isVerified) return { label, done: false, note: 'We check every website before paid ads show.' };
  const { state } = websiteApproval(site);
  if (state === 'approved') return { label, done: true };
  if (state === 'pending_approval') return { label, done: false, waiting: true, note: 'We are checking your website.' };
  if (state === 'suspended') return { label, done: false, note: 'This website is suspended.', action: { label: 'Open your website', href: page } };
  return {
    label, done: false,
    note: state === 'rejected' ? 'Your website was not approved. See why, then ask again.' : 'Send us your website to check.',
    action: { label: state === 'rejected' ? 'See why' : 'Ask for approval', href: `${page}#paid-ad-approval` },
  };
}

/** Steps for someone whose website has no working ad yet, or `null` when every step is done. */
export async function publisherSteps(): Promise<StartStep[] | null> {
  const [person, websites] = await Promise.all([account(), loadWebsites() as Promise<Website[]>]);
  const site = [...websites].sort((a, b) => progress(b) - progress(a))[0];
  const slots = site?.isVerified
    ? await optional(apiData(`/api/v1/publisher/websites/${encodeURIComponent(site.id)}/slots`).then(data => arrayData<Slot>(data)))
    : [];
  const live = slots?.filter(({ retiredAt }) => !retiredAt) ?? [];
  const installed = slots && live.some(slot => slot.installationStatus === 'verified' || slot.lifecycleStatus === 'active');
  const page = `/publisher/websites/${site?.id}`;

  const steps: StartStep[] = [
    emailStep(person),
    {
      label: 'Add your website', done: !!site,
      ...(site ? {} : { note: 'Enter the address of the website that will show ads.', action: { label: 'Add your website', href: '/publisher/websites?action=new' } }),
    },
    {
      label: 'Prove it is yours', done: !!site?.isVerified,
      ...(!site?.isVerified && { note: 'Add a short code to your website, or to your domain settings.' }),
      action: site && !site.isVerified ? { label: 'Prove it is yours', href: `${page}#ownership-verification` } : undefined,
    },
    approvalStep(site, page),
    {
      label: 'Add the ad code', done: installed,
      ...(installed === false && { note: 'Create an ad slot, then paste its code where the ad should show.' }),
      ...(installed === false && site?.isVerified && {
        action: live.length ? { label: 'Get the ad code', href: `${page}/slots` } : { label: 'Create an ad slot', href: `${page}/slots/new` },
      }),
    },
  ];
  return steps.every(({ done }) => done) ? null : steps;
}

type Counts = Partial<Record<'active' | 'paused' | 'underReview', number>>;
/** Only an account with nothing to report is asked for its steps, so everyone else keeps one request. */
export function nothingAdvertisedYet(data: {
  summary: { campaignCounts?: Counts; financials: { totalSpentUsd: number }; performance: { impressions: number } }; alerts: unknown[];
}): boolean {
  const { campaignCounts: counts, financials, performance } = data.summary;
  return !!counts && !counts.active && !counts.paused && !counts.underReview
    && !financials.totalSpentUsd && !performance.impressions && !data.alerts.length;
}

export function nothingEarnedYet(summary: {
  earnings: { clearedUsd: number; pendingUsd: number; withdrawnUsd: number }; performance: { impressions: number };
}): boolean {
  const { earnings, performance } = summary;
  return !earnings.clearedUsd && !earnings.pendingUsd && !earnings.withdrawnUsd && !performance.impressions;
}
