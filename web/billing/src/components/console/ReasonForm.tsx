'use client';

import React, { useId, useState } from 'react';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import css from './AdminPages.module.css';

/** Asks an administrator for a short reason before an action that is recorded. */
export function ReasonForm({ question, note, action, destructive, busy, onCancel, onSend }: { question: string; note?: string; action: string; destructive?: boolean; busy: boolean; onCancel: () => void; onSend: (reason: string) => void }) {
  const id = useId(), [reason, setReason] = useState('');
  return <form className={`${css.stack} ${css.narrow}`} onSubmit={event => { event.preventDefault(); onSend(reason.trim()); }}>
    <label htmlFor={id}>{question}</label>
    <Textarea id={id} required minLength={3} maxLength={500} autoFocus value={reason} disabled={busy} onChange={event => setReason(event.target.value)} />
    {note && <p className={css.quiet}>{note}</p>}
    <div className={css.row}><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>
      <Button type="submit" variant={destructive ? 'destructive' : 'default'} loading={busy} disabled={busy || reason.trim().length < 3}>{action}</Button></div>
  </form>;
}
