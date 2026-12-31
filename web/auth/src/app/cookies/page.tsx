import type { Metadata } from 'next';
import { LegalDocumentPage } from '../../../../../shared/ui/legal/LegalPages';
import { PublicPage } from '../../components/landing/PublicPage';

export const metadata: Metadata = {
  title: 'Cookie & Session Policy — CrimFig Auth',
  description: 'Strictly essential cookies and local storage used by CRIMFIG Auth.',
};

export default function AuthCookiesPage() {
  return <PublicPage><LegalDocumentPage kind="cookies" appName="CrimFig Auth" /></PublicPage>;
}
