import { redirect } from 'next/navigation';
import { helpUrl } from '../../../../../shared/ui/origins';

// The address of the Help page depends on where this runs, so it is worked out for each visit.
export const dynamic = 'force-dynamic';

/** The old FAQ. Its answers are on the one Help page (PLAN-0228). */
export default function FaqPage() {
  redirect(`${helpUrl()}#account`);
}
