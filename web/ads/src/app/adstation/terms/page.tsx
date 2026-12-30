import type { Metadata } from 'next';
import Link from 'next/link';
import { directTermsVersion } from '../../../components/console/adstation/direct-terms';
import styles from './terms.module.css';

export const metadata: Metadata = { title: 'AdStation Terms of Use | CrimFig Ads' };

export default function AdStationTermsPage() {
  return <main className={styles.document}>
    <Link href="/publisher/adstation">Back to AdStation</Link>
    <h1>AdStation Terms of Use</h1>
    <p>Version {directTermsVersion}</p>
    <section>
      <h2>Direct sponsor arrangements</h2>
      <p>You are responsible for your sponsor agreements, pricing, invoicing, and payment collection. You keep the revenue from those arrangements. CrimFig charges no commission on Direct sponsor revenue.</p>
    </section>
    <section>
      <h2>Creative and destination requirements</h2>
      <p>Upload only material you have the right to use and display. Keep your creative and destination accurate, safe, and compliant with applicable requirements. The destination must meet CrimFig’s landing page rules and match what the ad promises.</p>
      <p>The <Link href="/ad-policy">Ad Content &amp; Traffic Policy</Link> explains prohibited content and traffic practices. It applies to Direct ads alongside the <Link href="/terms-of-use">CrimFig Terms of Use</Link>.</p>
    </section>
    <section>
      <h2>Delivery and reporting</h2>
      <p>AdStation reports measured impressions and clicks. An impression target is your delivery goal. You are responsible for how you use reports in sponsor agreements.</p>
    </section>
    <section>
      <h2>Enforcement and support</h2>
      <p>CrimFig may review, restrict, remove, or suspend ads or slots for policy violations. Contact <a href="mailto:support@crimfig.com">support@crimfig.com</a> for help or to request a review.</p>
    </section>
  </main>;
}
