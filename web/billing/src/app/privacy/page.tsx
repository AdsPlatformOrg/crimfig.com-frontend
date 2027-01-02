import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Privacy Policy — CRIMFIG Billing',
  description: 'Privacy Policy and data protection compliance for CRIMFIG Billing.',
};

export default function BillingPrivacyPage() {
  return <PublicPage><LegalDocumentPage kind="privacy" appName="CRIMFIG Billing" /></PublicPage>;
}
