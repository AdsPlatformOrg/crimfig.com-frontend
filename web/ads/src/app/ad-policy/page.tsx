import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Ad Content & Traffic Policy — CRIMFIG Ads',
  description: 'Allowed and prohibited ad content, HTTPS landing page requirements, and traffic quality rules.',
};

export default function AdsContentPolicyPage() {
  return <PublicPage><LegalDocumentPage kind="ad-policy" appName="CRIMFIG Ads" /></PublicPage>;
}
