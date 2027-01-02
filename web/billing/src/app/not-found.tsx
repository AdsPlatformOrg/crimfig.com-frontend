import type { Metadata } from 'next';
import { PageNotFound } from '../../../../shared/ui/not-found/PageNotFound';
import { PublicPage } from '../components/landing/PublicPage';

export const metadata: Metadata = { title: 'Page not found — CRIMFIG Billing' };

export default function NotFound() {
  return <PublicPage><PageNotFound homeLabel="Go to CRIMFIG Billing" /></PublicPage>;
}
