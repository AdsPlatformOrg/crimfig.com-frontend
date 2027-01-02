import type { Metadata } from 'next';
import Link from 'next/link';
import { HelpAnswers } from '../../../../../shared/ui/help/HelpAnswers';
import { AboutFooter, AboutNavigation } from '../about/AboutNavigation';
import { BackLink } from './BackLink';
import styles from './help.module.css';

const SUPPORT_EMAIL = 'support@crimfig.com';

export const metadata: Metadata = {
  title: 'Help & Support — CRIMFIG Ads',
  description: 'Answers about campaigns, websites, money and your CRIMFIG account. No sign-in needed.',
};

export default function HelpPage() {
  return (
    <div className="cf-marketing">
      <AboutNavigation />
      <main className="cf-marketing-section">
        <div className={`cf-marketing-frame ${styles.page}`}>
          <BackLink />
          <h1>How can we help?</h1>
          <HelpAnswers messageHref="#help-contact" />
          <section className={styles.contact} aria-labelledby="help-contact">
            <h2 id="help-contact">Still need help?</h2>
            <p>
              <Link href="/support" className="cf-button cf-button--primary">Send us a message</Link>
            </p>
            <p>
              Cannot sign in? Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the address on your account, if you can.
            </p>
            <p>Never send passwords, codes or card details.</p>
          </section>
        </div>
      </main>
      <AboutFooter />
    </div>
  );
}
