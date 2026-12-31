import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Privacy Policy — CrimFig Ads',
  description: 'Privacy Policy and data protection compliance for CRIMFIG Ads.',
};

export default function AdsPrivacyPage() {
  return <PublicPage><LegalDocumentPage kind="privacy" appName="CrimFig Ads" /></PublicPage>;
}
