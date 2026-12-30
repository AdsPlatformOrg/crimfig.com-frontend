import type { Metadata } from 'next';
import Link from 'next/link';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';
import { AboutFooter, AboutNavigation } from '../about/AboutNavigation';
import { BackLink } from './BackLink';
import styles from './help.module.css';

const SUPPORT_EMAIL = 'support@crimfig.com';

export const metadata: Metadata = {
  title: 'Help — CrimFig Ads',
  description: 'Get help with signing in, your campaigns, your website and your money on CrimFig. No sign-in needed.',
};

export default function HelpPage() {
  const auth = ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL, process.env.NEXT_PUBLIC_AUTH_WEB_URL);
  return (
    <div className="cf-marketing">
      <AboutNavigation />
      <main className="cf-marketing-section">
        <div className={`cf-marketing-frame ${styles.page}`}>
          <BackLink />
          <h1>How can we help?</h1>

          <section className={styles.contact} aria-labelledby="help-contact">
            <h2 id="help-contact">Talk to us</h2>
            <p>
              Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Use the email address on your CrimFig account
              if you can. Never send us your password or sign-in codes.
            </p>
            <p>
              Can you sign in? <Link href="/support">Send us a message from your account</Link> and follow our reply there.
            </p>
          </section>

          <section aria-labelledby="help-sign-in">
            <h2 id="help-sign-in">Signing in</h2>
            <dl>
              <div>
                <dt>I forgot my password</dt>
                <dd><a href={`${auth}/forgot-password`}>Get a reset link by email</a>. Open the link and choose a new password.</dd>
              </div>
              <div>
                <dt>Your email did not arrive</dt>
                <dd>Look in your spam folder and check the address you typed. Then ask for a new email.</dd>
              </div>
              <div>
                <dt>I cannot use my authenticator app</dt>
                <dd>On the page that asks for the code, choose “I can’t use my authenticator app”. Use a backup code, or ask for a reset.</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="help-ads">
            <h2 id="help-ads">Ads and earnings</h2>
            <dl>
              <div>
                <dt>I want to start advertising</dt>
                <dd><Link href="/how-to-use">See every step, with pictures</Link>. The smallest campaign budget is $5.</dd>
              </div>
              <div>
                <dt>My campaign is not showing</dt>
                <dd>We review every campaign first. Open it in Advertiser Studio to see its status and what to do next.</dd>
              </div>
              <div>
                <dt>I want to earn from my website</dt>
                <dd>Add your website, prove it is yours and wait for approval. Then add the ad code. <Link href="/how-to-use">See how</Link>.</dd>
              </div>
              <div>
                <dt>When can I withdraw my earnings?</dt>
                <dd>Usually 72 hours after you earn them, once our traffic checks are done.</dd>
              </div>
            </dl>
            <p><Link href="/faq">Read all questions and answers</Link></p>
          </section>
        </div>
      </main>
      <AboutFooter />
    </div>
  );
}
