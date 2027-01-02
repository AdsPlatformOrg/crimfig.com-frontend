import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Cookie & Session Policy — CRIMFIG Ads',
  description: 'Essential cookies, local storage and optional advertising cookies used by CRIMFIG Ads.',
};

export default function AdsCookiesPage() {
  return <PublicPage><LegalDocumentPage kind="cookies" appName="CRIMFIG Ads" /></PublicPage>;
}
