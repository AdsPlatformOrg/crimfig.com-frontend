import type { Metadata } from 'next';
import Link from 'next/link';
import { helpUrl } from '../../../../../shared/ui/origins';

export const metadata: Metadata = {
  title: 'Billing FAQ — CrimFig Billing',
  description: 'Frequently asked questions about wallet funding, campaign budgets, publisher earnings, and withdrawals on CrimFig Billing.',
};

const BILLING_FAQ_ITEMS = [
  {
    q: 'How do I add money to my wallet?',
    a: 'Confirm your email first. Then open Billing, click Fund Wallet and choose an amount in US dollars. You pay in naira, and you see the total before you pay.',
  },
  {
    q: 'What is the smallest campaign budget or withdrawal?',
    a: 'Both are $5.',
  },
  {
    q: 'When can I withdraw my earnings?',
    a: 'Usually 72 hours after you earn them, once our checks are done.',
  },
  {
    q: 'When can I withdraw money I added?',
    a: 'You can spend it at once. You can withdraw what you did not spend after 7 days. Money from a card outside Nigeria can only go back to that card, in naira, less the card fee.',
  },
  {
    q: 'How do I ask for a refund?',
    a: 'Write to us in Help & Support or email support@crimfig.com. It can take up to 30 days. Approved refunds go to your CrimFig wallet.',
  },
] as const;

export default function BillingFaqPage() {
  return (
    <main
      style={{
        minHeight: '100dvh',
        backgroundColor: 'var(--bg-page)',
        color: 'var(--text-primary)',
        padding: '48px 20px 64px',
      }}
    >
      <div style={{ maxWidth: '820px', margin: '0 auto', display: 'grid', gap: '24px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <Link href="/" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-link)', textDecoration: 'none' }}>
            &larr; Back to CrimFig Billing
          </Link>
          <a href={helpUrl()} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', textDecoration: 'none' }}>
            Help &amp; Support
          </a>
        </div>

        <header>
          <h1 style={{ fontSize: 'clamp(1.75rem, 4vw, 2.35rem)', margin: '0 0 8px', lineHeight: 1.2 }}>
            CrimFig Billing FAQ
          </h1>
          <p style={{ margin: 0, fontSize: '15px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Answers about adding money, earnings, withdrawals and refunds.
          </p>
        </header>

        <div style={{ display: 'grid', gap: '14px' }}>
          {BILLING_FAQ_ITEMS.map((item) => (
            <article
              key={item.q}
              style={{
                padding: '20px',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <h2 style={{ margin: '0 0 8px', fontSize: '17px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {item.q}
              </h2>
              <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                {item.a}
              </p>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
