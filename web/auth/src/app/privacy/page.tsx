import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Privacy Policy — CrimFig Auth',
  description: 'Privacy Policy and data protection compliance for CRIMFIG.',
};

export default function AuthPrivacyPage() {
  return <PublicPage><LegalDocumentPage kind="privacy" appName="CrimFig Auth" /></PublicPage>;
}
