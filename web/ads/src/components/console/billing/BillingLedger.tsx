'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CreditCard, DollarSign, Lock, RefreshCw, TrendingUp, type LucideIcon } from 'lucide-react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ecosystemOrigin } from '../../../../../../shared/ui/origins';
import { fetchBillingOverview } from '../../../lib/billing-api';
import type { EscrowAllocation, WalletBalance } from '../../../types/billing';
import styles from './BillingLedger.module.css';
import { EscrowBreakdownDrawer } from './EscrowBreakdownDrawer';
import { formatUsd } from './format';
import { RecentBillingTransactions } from './RecentBillingTransactions';

const naira = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Metric({ label, value, note, icon: Icon, children }: { label: string; value: string; note: string; icon: LucideIcon; children?: ReactNode }) {
  return (
    <Card className={styles.metric}>
      <div className={styles.metricLabel}>
        <span>{label}</span>
        <Icon size={16} aria-hidden="true" />
      </div>
      <strong>{value}</strong>
      <p className={styles.secondary}>{note}</p>
      {children}
    </Card>
  );
}

export function BillingLedger() {
  const [wallet, setWallet] = useState<WalletBalance | null>(null);
  const [escrows, setEscrows] = useState<EscrowAllocation[]>([]);
  const [isEscrowDrawerOpen, setIsEscrowDrawerOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const overview = await fetchBillingOverview();
      setWallet(overview.wallet);
      setEscrows(overview.escrows);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Billing overview unavailable.');
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const billingBase = ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL);
  const openBilling = (path: string) => window.location.assign(new URL(path, billingBase).href);

  const header = (
    <header>
      <h1>Wallet</h1>
      <p className={styles.secondary}>Check your wallet balance and campaign funds reserved for delivery.</p>
    </header>
  );

  if (!wallet) return (
    <div className={styles.root}>
      {header}
      {loadError ? (
        <ActionFeedback
          variant="destructive"
          title="Wallet could not be loaded"
          action={<div className={styles.actions}>
            <Button type="button" variant="outline" onClick={() => void loadData()}>Try again</Button>
            <Button type="button" variant="outline" onClick={() => openBilling('/?view=console')}>Open Billing</Button>
          </div>}
        >
          {loadError}
        </ActionFeedback>
      ) : <p role="status" className={styles.secondary}>Loading billing overview…</p>}
    </div>
  );

  const reservedUsd = escrows.reduce((sum, escrow) => sum + escrow.remainingUsd, 0);
  const spentUsd = escrows.reduce((sum, escrow) => sum + (escrow.consumedUsd || 0), 0);

  return (
    <div className={styles.root}>
      {header}

      <div className={styles.metrics}>
        <Metric
          label="Available wallet balance"
          value={formatUsd(wallet.availableUsd)}
          note={wallet.exchangeRate === null ? 'Naira value is not available right now' : `≈ ₦${Math.round(wallet.availableUsd * wallet.exchangeRate).toLocaleString('en-US')}`}
          icon={DollarSign}
        >
          <Button asChild size="lg">
            <a href={new URL('/dashboard?funding_source=ads', billingBase).href} target="_blank" rel="noopener noreferrer">
              <CreditCard size={16} aria-hidden="true" />
              <span>Fund Wallet</span>
            </a>
          </Button>
        </Metric>
        <Metric
          label="Money reserved for campaigns"
          value={formatUsd(reservedUsd)}
          note={escrows.length === 1 ? '1 campaign with reserved funds' : `${escrows.length} campaigns with reserved funds`}
          icon={Lock}
        />
        {/* The overview only returns active reservations, so this is not lifetime spend. */}
        <Metric label="Spent by these campaigns" value={formatUsd(spentUsd)} note="Finished campaigns are not included" icon={TrendingUp} />
        <Metric label="CRIMFIG rate for $1" value={wallet.exchangeRate === null ? 'Not available' : `₦${naira.format(wallet.exchangeRate)}`} note="Estimate only. Billing shows the final amount." icon={RefreshCw} />
      </div>

      <div className={styles.actions}>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={event => { event.currentTarget.focus(); setIsEscrowDrawerOpen(true); }}
        >
          <Lock size={16} aria-hidden="true" />
          <span>Reserved campaign funds ({escrows.length})</span>
        </Button>
      </div>

      <Card className={styles.transactions}>
        <div>
          <h2>Recent transactions</h2>
          <p className={styles.secondary}>Your five latest wallet deposits, charges and refunds.</p>
        </div>
        <RecentBillingTransactions />
        <Button type="button" variant="outline" onClick={() => openBilling('/transactions')}>View All Transactions</Button>
      </Card>

      <EscrowBreakdownDrawer isOpen={isEscrowDrawerOpen} onClose={() => setIsEscrowDrawerOpen(false)} escrows={escrows} />
    </div>
  );
}
