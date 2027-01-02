import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Cookie & Session Policy — CRIMFIG Billing',
  description: 'Strictly essential cookies and local storage used by CRIMFIG Billing.',
};

export default function BillingCookiesPage() {
  return <PublicPage><LegalDocumentPage kind="cookies" appName="CRIMFIG Billing" /></PublicPage>;
}
