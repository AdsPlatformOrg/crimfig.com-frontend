'use client';

import { useEffect, useState } from 'react';
import { apiData } from '../../../lib/api-data';
import { Badge, type BadgeProps } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/table';
import { formatUsd, sentenceCase } from './format';

interface RecentTransaction {
  id: string;
  type: string;
  status: string;
  amountUsdCents: number;
  createdAt: string;
}

const typeLabels: Record<string, string> = {
  wallet_fund: 'Wallet deposit',
  wallet_withdraw: 'Withdrawal',
  ads_earning: 'Ad earnings',
  ads_spend: 'Ad spend',
  subscription_charge: 'Subscription',
};
const statusVariants: Record<string, BadgeProps['variant']> = { completed: 'success', pending: 'warning', failed: 'destructive' };

export function RecentBillingTransactions() {
  const [rows, setRows] = useState<RecentTransaction[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    apiData<{ items: RecentTransaction[] }>('/api/v1/ads/billing/recent-transactions', { signal: request.signal })
      .then(({ items }) => {
        if (!Array.isArray(items) || items.length > 5 || items.some(row =>
          !row || typeof row.id !== 'string' || typeof row.type !== 'string' || typeof row.status !== 'string' ||
          !Number.isSafeInteger(row.amountUsdCents) || typeof row.createdAt !== 'string' ||
          !Number.isFinite(Date.parse(row.createdAt)))) throw new Error('Invalid Billing transactions');
        if (!request.signal.aborted) setRows(items);
      })
      .catch(() => { if (!request.signal.aborted) setUnavailable(true); });
    return () => request.abort();
  }, [attempt]);

  const message = unavailable ? 'Recent transactions are unavailable.'
    : !rows ? 'Loading recent transactions…'
    : rows.length === 0 ? 'No transactions yet.' : null;

  return (
    <Table phoneCards aria-label="Five latest Billing transactions">
      <TableHeader><TableRow>
        <TableHead scope="col">Date</TableHead>
        <TableHead scope="col">Transaction</TableHead>
        <TableHead scope="col">Amount</TableHead>
        <TableHead scope="col">Status</TableHead>
      </TableRow></TableHeader>
      <TableBody>
        {message && (
          <TableRow>
            <TableCell colSpan={4}>
              <span role="status">{message}</span>{' '}
              {unavailable && <Button type="button" variant="outline" size="sm" onClick={() => { setUnavailable(false); setAttempt(value => value + 1); }}>Try again</Button>}
            </TableCell>
          </TableRow>
        )}
        {rows?.map(row => (
        <TableRow key={row.id}>
          <TableCell data-label="Date"><time dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time></TableCell>
          <TableCell data-label="Transaction">{typeLabels[row.type] ?? sentenceCase(row.type)}</TableCell>
          <TableCell data-label="Amount" className="cf-numeric">{formatUsd(row.amountUsdCents / 100)}</TableCell>
          <TableCell data-label="Status"><Badge variant={statusVariants[row.status] ?? 'secondary'}>{sentenceCase(row.status)}</Badge></TableCell>
        </TableRow>
      ))}</TableBody>
    </Table>
  );
}
