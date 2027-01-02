import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Data Deletion & Account Closure — CRIMFIG Auth',
  description: 'How to request personal data deletion and account closure on CRIMFIG.',
};

export default function AuthDataDeletionPage() {
  return <PublicPage><LegalDocumentPage kind="data-deletion" appName="CRIMFIG Auth" /></PublicPage>;
}
