import type { Metadata } from 'next';
import { AboutFooter, AboutNavigation } from '../about/AboutNavigation';
import { FaqContent } from './FaqContent';

export const metadata: Metadata = {
  title: 'Questions and answers — CRIMFIG Ads',
  description:
    'Frequently asked questions about advertising budgets, CPM and CPC pricing, publisher earnings, AdStation, and traffic protection on CRIMFIG Ads.',
};

export default function AdsFaqPage() {
  return (
    <div className="cf-marketing">
      <AboutNavigation />
      <FaqContent />
      <AboutFooter />
    </div>
  );
}
