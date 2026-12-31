import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Terms of Use — CrimFig Billing',
  description: 'Terms of Use for CRIMFIG Billing, Wallets, Rewards, Ads, and Identity.',
};

export default function BillingTermsPage() {
  return <PublicPage><LegalDocumentPage kind="terms" appName="CrimFig Billing" /></PublicPage>;
}
