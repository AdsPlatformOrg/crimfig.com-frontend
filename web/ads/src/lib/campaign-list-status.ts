/** Match the list API's review category without changing delivery state or capabilities. */
export function campaignListStatus(status: string, moderationStatus?: string | null): string {
  if (status !== 'trash' && (moderationStatus === 'pending_primary_review' || moderationStatus === 'pending_manager_approval')) {
    return 'under_review';
  }
  return status;
}

export function plainStatus(value: string): string {
  const words = value.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const reviewLabels: Record<string, string> = {
  pending: 'In review', pending_primary_review: 'In review', pending_manager_approval: 'In review',
};

/** In a draft, "pending" only means that nobody has been asked to review it yet. */
export function reviewStatusLabel(status?: string | null, draft = false): string {
  const value = status || 'pending';
  if (draft && value === 'pending') return 'Not submitted';
  return reviewLabels[value] ?? plainStatus(value);
}

type RunLimits = { endsAt?: string | null; remainingBudgetUsdCents?: number };

/** The server keeps an ended campaign as active or paused so its owner can still extend it. The list counts it as finished. */
export function campaignFinish(status: string, moderationStatus: string | null | undefined, limits: RunLimits, now = new Date()): 'Budget used' | 'Ended' | undefined {
  if (status !== 'completed' && !(moderationStatus === 'approved' && (status === 'active' || status === 'paused'))) return undefined;
  if (typeof limits.remainingBudgetUsdCents === 'number' && limits.remainingBudgetUsdCents <= 0) return 'Budget used';
  return status === 'completed' || (limits.endsAt && new Date(limits.endsAt) <= now) ? 'Ended' : undefined;
}

/** The one status an advertiser needs. A block on delivery always wins over "Active" or "Paused". */
export function campaignStatusView(status: string, moderationStatus?: string | null, limits: RunLimits = {}): {
  label: string; variant: 'success' | 'warning' | 'destructive' | 'outline';
} {
  if (status === 'trash') return { label: 'Trash', variant: 'outline' };
  const blocked = [status, moderationStatus].find(value => value === 'suspended' || value === 'rejected');
  if (blocked) return { label: plainStatus(blocked), variant: 'destructive' };
  if (campaignListStatus(status, moderationStatus) === 'under_review' || status === 'pending_manager_approval') {
    return { label: 'In review', variant: 'warning' };
  }
  const finish = campaignFinish(status, moderationStatus, limits);
  if (finish) return { label: finish, variant: 'outline' };
  if (status === 'active') return { label: 'Active', variant: 'success' };
  return { label: plainStatus(status), variant: 'outline' };
}
