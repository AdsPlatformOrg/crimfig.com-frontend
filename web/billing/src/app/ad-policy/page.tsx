import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Ad Content & Traffic Policy — CRIMFIG',
  description: 'Allowed and prohibited ad content, HTTPS landing page requirements, and traffic quality rules.',
};

export default function BillingAdPolicyPage() {
  return <PublicPage><LegalDocumentPage kind="ad-policy" appName="CRIMFIG Billing" /></PublicPage>;
}
