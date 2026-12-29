import { Badge, type BadgeProps } from '@/components/ui/badge';
import { campaignStatusView, reviewStatusLabel } from '@/lib/campaign-list-status';

/** One plain status per campaign, combining delivery and moderation. */
export function CampaignStatusBadge(props: { status: string; moderationStatus?: string | null; endsAt?: string | null; remainingBudgetUsdCents?: number }) {
  const { label, variant } = campaignStatusView(props.status, props.moderationStatus, props);
  return <Badge variant={variant}>{label}</Badge>;
}

const reviewVariants: Record<string, BadgeProps['variant']> = {
  approved: 'success', rejected: 'destructive', pending: 'warning', pending_primary_review: 'warning', pending_manager_approval: 'warning',
};

/** Review status of one ad or ad group. */
export function ReviewStatusBadge({ status, draft = false }: { status?: unknown; draft?: boolean }) {
  const value = String(status || 'pending');
  return <Badge variant={draft && value === 'pending' ? 'outline' : reviewVariants[value] ?? 'outline'}>{reviewStatusLabel(value, draft)}</Badge>;
}

export function approvedAdsLabel(approved: number, total: number) {
  return total ? `${approved} of ${total} approved` : 'No ads yet';
}
