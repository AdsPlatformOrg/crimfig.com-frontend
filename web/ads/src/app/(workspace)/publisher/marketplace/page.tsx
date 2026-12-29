import { redirect } from 'next/navigation';

/** The Marketplace page showed numbers that were not real, so it was removed. Old links open the dashboard. */
export default function RemovedMarketplacePage() {
  redirect('/publisher');
}
