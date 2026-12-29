import { redirect } from 'next/navigation';

/** Traffic Adjustments was removed. Old links open Traffic Quality. */
export default function AdsAdminDisputesPage() {
  redirect('/admin/traffic-quality');
}
