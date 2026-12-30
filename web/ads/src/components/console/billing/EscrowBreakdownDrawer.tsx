'use client';

import { Badge } from '@/components/ui/badge';
import { displayBurnPercent } from '../../../lib/display-burn-percent';
import type { EscrowAllocation } from '../../../types/billing';
import styles from './BillingLedger.module.css';
import { formatUsd, sentenceCase } from './format';
import { Modal } from '../../../../../../shared/ui/modal/Modal';

interface EscrowBreakdownDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  escrows: EscrowAllocation[];
}

export function EscrowBreakdownDrawer({ isOpen, onClose, escrows }: EscrowBreakdownDrawerProps) {
  const total = (key: 'allocatedUsd' | 'consumedUsd' | 'refundedUsd' | 'remainingUsd') =>
    escrows.reduce((sum, escrow) => sum + (escrow[key] || 0), 0);
  const refunded = total('refundedUsd');

  return (
    <Modal
      open={isOpen}
      onOpenChange={open => { if (!open) onClose(); }}
      title="Reserved campaign funds"
      description="Money set aside to pay for your campaigns"
      closeLabel="Close reserved campaign funds"
    >
      <div className={styles.funds}>
        <dl className={styles.totals}>
          <div><dt>Total reserved</dt><dd>{formatUsd(total('allocatedUsd'))}</dd></div>
          <div><dt>Spent</dt><dd>{formatUsd(total('consumedUsd'))}</dd></div>
          {refunded > 0 && <div><dt>Refunded</dt><dd>{formatUsd(refunded)}</dd></div>}
          <div><dt>Remaining</dt><dd>{formatUsd(total('remainingUsd'))}</dd></div>
        </dl>

        <h3>Active reservations ({escrows.length})</h3>

        {escrows.length === 0 ? (
          <p className={styles.empty}>No funds are currently reserved for campaigns.</p>
        ) : (
          <ul className={styles.reservations}>
            {escrows.map(escrow => {
              const percent = displayBurnPercent(escrow.consumedUsd, escrow.allocatedUsd);
              return (
                <li key={escrow.id} className={styles.reservation}>
                  <div className={styles.reservationHeader}>
                    <h4>{escrow.campaignTitle?.trim() || 'Untitled campaign'}</h4>
                    <Badge variant={escrow.status === 'active' ? 'success' : 'secondary'}>{sentenceCase(escrow.status)}</Badge>
                  </div>
                  <div className={styles.progress} aria-hidden="true"><div style={{ width: `${percent}%` }} /></div>
                  <div className={styles.amounts}>
                    <span>Spent: {formatUsd(escrow.consumedUsd)} ({percent}%)</span>
                    {escrow.refundedUsd > 0 && <span>Refunded: {formatUsd(escrow.refundedUsd)}</span>}
                    <span>Remaining: <strong>{formatUsd(escrow.remainingUsd)}</strong></span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
