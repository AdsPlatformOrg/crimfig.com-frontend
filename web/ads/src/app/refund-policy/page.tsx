import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Refund, Escrow & Payout Policy — CrimFig Ads',
  description: 'Wallet refund processing, escrow release, fees, and chargeback recovery terms for CRIMFIG.',
};

export default function AdsRefundPolicyPage() {
  return <PublicPage><LegalDocumentPage kind="refund-policy" appName="CrimFig Ads" /></PublicPage>;
}
