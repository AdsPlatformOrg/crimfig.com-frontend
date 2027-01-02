'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { downloadHistory, type HistoryRow, loadHistory, type Period, PERIOD_CHOICES, periodDates, TYPE_CHOICES } from '../../lib/transaction-history';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import css from './TransactionHistory.module.css';

type Props = {
  /** Changes when a payment was confirmed or declined, so the list loads again. */
  version: number;
  checkingReference: string | null;
  findingRequest: string | null;
  onCheckPayment: (reference: string) => void;
  onFindCheckout: (requestId: string, reference?: string) => void;
};

const SIGNS = { in: '+', out: '−', none: '' };
const STATUSES: Record<string, string> = { completed: 'Completed', pending: 'Pending', failed: 'Failed', reversed: 'Returned', refunded: 'Refunded' };
const usd = (value: number) => '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const naira = (value: number | null) => value === null ? '—' : '₦' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function TransactionHistory(props: Props) {
  const [type, setType] = useState(''), [period, setPeriod] = useState<Period>('all'), [dates, setDates] = useState({ from: '', to: '' });
  const [rows, setRows] = useState<HistoryRow[]>([]), [total, setTotal] = useState(0), [read, setRead] = useState(0);
  const [loading, setLoading] = useState<'first' | 'older' | null>('first'), [failed, setFailed] = useState<'first' | 'older' | null>(null);
  const [saving, setSaving] = useState(false), [saved, setSaved] = useState<{ ok: boolean; text: string } | null>(null);
  // Only the newest request may change the list.
  const turn = useRef({ id: 0 });
  const wrongDates = Boolean(dates.from && dates.to && dates.from > dates.to);
  const filters = { type, ...dates };

  const load = async (offset: number) => {
    const mine = ++turn.current.id, part = offset ? 'older' : 'first';
    setLoading(part); setFailed(null);
    try {
      const page = await loadHistory(filters, offset);
      if (mine !== turn.current.id) return;
      // A new transaction moves older ones down a page, so a row can arrive twice.
      setRows(current => offset ? [...current, ...page.rows.filter(row => !current.some(item => item.id === row.id))] : page.rows);
      setTotal(page.total); setRead(offset + page.rows.length);
      setLoading(null);
    } catch {
      if (mine === turn.current.id) { setFailed(part); setLoading(null); }
    }
  };
  useEffect(() => {
    setSaved(null); setRows([]); setTotal(0); setRead(0);
    const requests = turn.current;
    if (wrongDates) { setLoading(null); setFailed(null); return; }
    void load(0);
    return () => { requests.id++; };
    // `load` and `wrongDates` only use the values below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, dates.from, dates.to, props.version]);

  const choosePeriod = (next: Period) => {
    setPeriod(next);
    if (next !== 'custom') setDates(periodDates(next));
  };
  const save = async () => {
    if (saving) return;
    setSaving(true); setSaved(null);
    try { await downloadHistory(filters); setSaved({ ok: true, text: 'Your file is ready. Look in your downloads.' }); }
    catch (error) { setSaved({ ok: false, text: error instanceof Error ? error.message : 'The file could not be downloaded. Please try again.' }); }
    finally { setSaving(false); }
  };
  const clear = () => { setType(''); choosePeriod('all'); };
  const filtered = Boolean(type || dates.from || dates.to);

  return (
    <section className={css.section} aria-labelledby="transactions-title">
      <div>
        <h2 id="transactions-title" className={css.title}>All transactions</h2>
        <p className={css.quiet}>Money added, withdrawals, charges and redeemed points.</p>
      </div>
      <div className={css.filters}>
        <select className="cf-input" aria-label="Type" value={type} onChange={event => setType(event.target.value)}>
          {TYPE_CHOICES.map(([value, label]) => <option key={label} value={value}>{label}</option>)}
        </select>
        <select className="cf-input" aria-label="Dates" value={period} onChange={event => choosePeriod(event.target.value as Period)}>
          {PERIOD_CHOICES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <Button type="button" variant="outline" className={css.download} aria-label="Download as CSV" loading={saving} disabled={saving || wrongDates || !total} onClick={() => void save()}>
          <Download aria-hidden="true" size={18} /><span>Download CSV</span>
        </Button>
      </div>
      {period === 'custom' && <div className={css.dates}>
        <label>From<input type="date" className="cf-input" value={dates.from} onChange={event => setDates({ ...dates, from: event.target.value })} /></label>
        <label>To<input type="date" className="cf-input" value={dates.to} onChange={event => setDates({ ...dates, to: event.target.value })} /></label>
        <p className={css.quiet}>Days are in Lagos time.</p>
      </div>}
      {wrongDates && <Alert variant="warning"><AlertDescription>The first date must not be after the last date.</AlertDescription></Alert>}
      {saved && <Alert variant={saved.ok ? 'success' : 'destructive'}><AlertDescription>{saved.text}</AlertDescription></Alert>}

      {loading === 'first' && <p role="status" className={css.quiet}>Loading transactions…</p>}
      {failed === 'first' && <Alert variant="destructive" className={css.failed}><AlertDescription>Transactions could not be loaded.</AlertDescription>
        <Button type="button" variant="outline" size="sm" onClick={() => void load(0)}>Try again</Button></Alert>}
      {!loading && !failed && !wrongDates && rows.length === 0 && <div className={css.empty}>
        <p>{filtered ? 'No transactions match these filters.' : 'No transactions yet.'}</p>
        {filtered && <Button type="button" variant="outline" size="sm" onClick={clear}>Clear filters</Button>}
      </div>}

      {rows.length > 0 && <div className={css.list}>
        <Table phoneCards aria-label="All transactions">
          <TableHeader><TableRow>
            <TableHead>Transaction</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead>
            <TableHead className={css.number}>Amount (USD)</TableHead><TableHead className={css.number}>Amount (NGN)</TableHead><TableHead className={css.number}>Naira for $1</TableHead>
            <TableHead>Reference</TableHead>
          </TableRow></TableHeader>
          <TableBody>{rows.map(row => <Row key={row.id} row={row} {...props} />)}</TableBody>
        </Table>
      </div>}

      {rows.length > 0 && <div className={css.more}>
        <p role="status" className={css.quiet}>Showing {rows.length.toLocaleString('en-US')} of {Math.max(total, rows.length).toLocaleString('en-US')}</p>
        {failed === 'older' && <Alert variant="destructive"><AlertDescription>Older transactions could not be loaded. Please try again.</AlertDescription></Alert>}
        {read < total && <Button type="button" variant="outline" loading={loading === 'older'} disabled={loading !== null} onClick={() => void load(read)}>Show older</Button>}
      </div>}
    </section>
  );
}

function Row({ row, checkingReference, findingRequest, onCheckPayment, onFindCheckout }: Omit<Props, 'version'> & { row: HistoryRow }) {
  const [open, setOpen] = useState(false);
  const unpaid = row.type === 'wallet_fund' && row.status === 'pending';
  // A bank can be late even after we have paid, so every withdrawal has it.
  const needsHelp = row.type === 'wallet_withdraw' || (row.type === 'wallet_fund' && row.status !== 'completed');
  return (
    <TableRow data-phone-details={open ? 'open' : 'closed'}>
      <TableCell>
        <button type="button" className={css.toggle} aria-expanded={open} aria-label={`Details of ${row.label}, ${usd(row.amountUsd)}`} onClick={() => setOpen(!open)} />
        <span className={css.label}>{row.label}</span>
        {row.details && <span className={css.details}>{row.details}</span>}
        {unpaid && (row.reference || row.fundingRequestId) && <span className={css.actions}>
          {row.reference && <Button type="button" variant="outline" size="sm" disabled={checkingReference === row.reference} onClick={() => onCheckPayment(row.reference!)}>Check payment</Button>}
          {row.fundingRequestId && <Button type="button" variant="outline" size="sm" disabled={findingRequest === row.fundingRequestId} onClick={() => onFindCheckout(row.fundingRequestId!, row.reference || undefined)}>Find checkout</Button>}
        </span>}
        {needsHelp && <span className={css.actions}><a href={`/support?about=transaction:${row.id}`}>Get help<span className="tw:sr-only"> with {row.label}, {usd(row.amountUsd)}</span></a></span>}
      </TableCell>
      <TableCell data-phone="date" className={css.date}><DateTime value={row.createdAt} time /></TableCell>
      <TableCell data-phone="status"><Badge variant={row.status === 'completed' ? 'secondary' : row.status === 'failed' ? 'destructive' : 'outline'}>{STATUSES[row.status] ?? row.status}</Badge></TableCell>
      <TableCell data-phone="amount" className={css.number}><span className={row.direction === 'in' ? css.in : undefined}>{SIGNS[row.direction]}{usd(row.amountUsd)}</span></TableCell>
      <TableCell data-label="Amount (NGN)" className={css.number}>{naira(row.amountNgn)}</TableCell>
      <TableCell data-label="Naira for $1" className={css.number}>{naira(row.rate)}</TableCell>
      <TableCell data-label="Reference" className={css.reference}>{row.reference ?? '—'}</TableCell>
    </TableRow>
  );
}
