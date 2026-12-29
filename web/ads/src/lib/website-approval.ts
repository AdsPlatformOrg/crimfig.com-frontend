/** One name for each approval state, used on every owner and staff screen. */
export const WEBSITE_APPROVAL = {
  unverified: 'Not sent for approval',
  pending_approval: 'Waiting for approval',
  approved: 'Approved',
  rejected: 'Not approved',
  testing: 'House ads only',
  suspended: 'Suspended',
} as const;

export function websiteApproval(site: { policyStatus?: string | null; isSuspended?: boolean }) {
  const state = site.isSuspended ? 'suspended' : site.policyStatus ?? 'unverified';
  const label = WEBSITE_APPROVAL[state as keyof typeof WEBSITE_APPROVAL] ?? WEBSITE_APPROVAL.unverified;
  const variant = state === 'approved' ? 'success' : state === 'pending_approval' ? 'warning' : state === 'rejected' || state === 'suspended' ? 'destructive' : 'secondary';
  return { state, label, variant } as const;
}
