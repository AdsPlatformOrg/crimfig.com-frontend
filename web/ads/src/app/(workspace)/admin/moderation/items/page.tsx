import Link from 'next/link';
import { AdminModerationQueue } from '../../../../../components/console/AdminModerationQueue';

/** One item at a time: for a claim, a private staff note or the review history. */
export default function AdsAdminModerationItemsPage() {
  return <div className="cf-section">
    <p><Link href="/admin/moderation" style={{ color: 'var(--text-primary)', textDecoration: 'underline' }}>Back to campaigns waiting for review</Link></p>
    <AdminModerationQueue apiBase="" />
  </div>;
}
