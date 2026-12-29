export type Hold = {
  id: string; domain: string; event_count: number; billed_count: number; created_at: string;
  visitor_count: number; click_count: number; high_signals: string[]; supporting_signals: string[];
};
export type Account = { id: string; display_name: string | null; email: string; is_suspended: boolean; trust_score: number; domains: string[] };
export type AccountAudit = {
  account: Account & { suspension_reason: string | null };
  websites: { id: string; domain: string; trust_score: number }[];
  clicksLast30Days: { total: number; accepted: number; rejected: number };
  rejectedByReason: { reason: string; domain: string | null; clicks: number; last_at: string }[];
  cohorts: { id: string; domain: string | null; status: 'pending_review' | 'approved' | 'rejected'; event_count: number; created_at: string;
    resolved_at: string | null; resolution_note: string | null; reviewer_email: string | null; high_signals: string[]; supporting_signals: string[] }[];
  scoreHistory: { entity_type: 'website' | 'promoter'; domain: string | null; from_state: string; to_state: string; reason: string | null; created_at: string; actor_email: string | null }[];
};
export type Report = { id: string; website_id: string; promoter_id: string; visitor_count: number; click_count: number; high_signals: string[]; supporting_signals: string[];
  disposition: string; would_quarantine_if_enforced: boolean; created_at: string };

const labels: Record<string, string> = {
  publisher_ctr_spike: 'Far more clicks than normal',
  extreme_click_share: 'At least 45% of visitors clicked',
  single_advertiser_concentration: 'Most clicked the same advertiser',
  group_timing_cluster: 'Many people clicked at the same time',
  low_landing_engagement: 'Clicked almost as soon as the ad appeared',
  acquisition_source_concentration: 'Most came from one place',
  network_asn_cluster: 'Most came from neighbouring networks',
  session_continuity_repeat: 'The same visitors kept clicking',
  cross_campaign_sweep: 'Clicked many different ads',
  advertiser_dispute_signal: 'An advertiser complained',
  SAME_NETWORK_CLICK: 'Another click from the same network within 24 hours',
  DUP_CLICK: 'Repeated click',
  IP_RATE_CLK: 'Too many clicks from one network',
  BOT_UA: 'Automated visitor',
  FAST_CLICK: 'Clicked too fast after the ad appeared',
  SELF_TRAFFIC: 'Clicked their own ad',
  DOMAIN_MISMATCH: 'Ad was shown on the wrong website',
  LOW_TRUST_SCORE: 'Trust score too low for paid ads',
  HOUSE_OR_SHADOW_NON_BILLABLE: 'Unpaid House ad',
};
export const reasonLabel = (code: string) => labels[code] ?? code;
export const reasonLabels = (row: { high_signals: string[]; supporting_signals: string[] }) =>
  [...(row.high_signals ?? []), ...(row.supporting_signals ?? [])].map(reasonLabel);
