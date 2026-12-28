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
  pending: 'Review 1', pending_primary_review: 'Review 1', pending_manager_approval: 'Review 2',
};

export function reviewStatusLabel(status?: string | null): string {
  const value = status || 'pending';
  return reviewLabels[value] ?? plainStatus(value);
}

/** The one status an advertiser needs. A block on delivery always wins over "Active" or "Paused". */
export function campaignStatusView(status: string, moderationStatus?: string | null): {
  label: string; variant: 'success' | 'warning' | 'destructive' | 'outline';
} {
  if (status === 'trash') return { label: 'Trash', variant: 'outline' };
  const blocked = [status, moderationStatus].find(value => value === 'suspended' || value === 'rejected');
  if (blocked) return { label: plainStatus(blocked), variant: 'destructive' };
  if (campaignListStatus(status, moderationStatus) === 'under_review' || status === 'pending_manager_approval') {
    const second = moderationStatus === 'pending_manager_approval' || status === 'pending_manager_approval';
    return { label: second ? 'In Review 2' : 'In Review 1', variant: 'warning' };
  }
  if (status === 'active') return { label: 'Active', variant: 'success' };
  return { label: plainStatus(status), variant: 'outline' };
}
