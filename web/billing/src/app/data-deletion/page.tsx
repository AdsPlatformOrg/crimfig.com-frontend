import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Data Deletion & Account Closure — CrimFig Billing',
  description: 'How to request personal data deletion and account closure on CRIMFIG.',
};

export default function BillingDataDeletionPage() {
  return <PublicPage><LegalDocumentPage kind="data-deletion" appName="CrimFig Billing" /></PublicPage>;
}
