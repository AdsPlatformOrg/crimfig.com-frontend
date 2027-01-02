import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Terms of Use — CRIMFIG Auth',
  description: 'Terms of Use for CRIMFIG Identity, Ads, and Billing services.',
};

export default function AuthTermsPage() {
  return <PublicPage><LegalDocumentPage kind="terms" appName="CRIMFIG Auth" /></PublicPage>;
}
