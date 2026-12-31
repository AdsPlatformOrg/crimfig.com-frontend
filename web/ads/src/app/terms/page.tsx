import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Terms of Use — CrimFig Ads',
  description: 'Terms of Use for CRIMFIG Ads, Billing & Rewards, and Identity Services.',
};

export default function AdsTermsPage() {
  return <PublicPage><LegalDocumentPage kind="terms" appName="CrimFig Ads" /></PublicPage>;
}
