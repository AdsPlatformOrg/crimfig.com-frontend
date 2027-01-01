'use client';

import React, { useRef, useState } from 'react';
import { cardExpired, cardExpiry, cardName, removeSavedCard, type SavedCard } from '../../lib/saved-cards';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import css from './SavedCards.module.css';

/** For the messages and Pay button in the deposit flow. */
export const cardCss = css;

/** How to pay in the deposit window. `value` is a saved card's ID, or 'new' for Paystack checkout. */
export function PayWith({ cards, value, onChange, saveCard, onSaveCard, disabled }: {
  cards: SavedCard[]; value: string; onChange: (id: string) => void; saveCard: boolean; onSaveCard: (save: boolean) => void; disabled: boolean;
}) {
  const usable = cards.filter(card => card.provider === 'paystack');
  const choice = (id: string, title: string, detail: string, off = false) => <label key={id} className={css.choice}>
    <input type="radio" name="billing-pay-with" value={id} checked={value === id} disabled={disabled || off} onChange={() => onChange(id)} />
    <span><strong>{title}</strong><small>{detail}</small></span>
  </label>;
  return <>
    {usable.length > 0 && <fieldset className={css.choices}>
      <legend>Pay with</legend>
      {usable.map(card => cardExpired(card) ? choice(card.id, cardName(card), `Expired ${cardExpiry(card)}`, true) : choice(card.id, cardName(card), `Expires ${cardExpiry(card)}`))}
      {choice('new', 'Another card or bank', 'You pay on the Paystack page')}
    </fieldset>}
    {value === 'new' && <label className={css.save}>
      <input type="checkbox" id="save_card" disabled={disabled} checked={saveCard} onChange={event => onSaveCard(event.target.checked)} />
      <span>Save this card for next time. We only charge it when you choose it and press Pay.</span>
    </label>}
  </>;
}

/** The customer's saved cards, on the Saved cards page. */
export function SavedCardList({ cards, onRemoved }: { cards: SavedCard[]; onRemoved: (id: string) => void }) {
  const [asking, setAsking] = useState<string | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null), flight = useRef(false);
  const remove = async (card: SavedCard) => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(null); setDone(null);
    try { await removeSavedCard(card.id); setAsking(null); setDone(`${cardName(card)} was removed.`); onRemoved(card.id); }
    catch (e) { setError(e instanceof Error ? e.message : 'We could not confirm that this card was removed. Try again.'); }
    finally { flight.current = false; setBusy(false); }
  };
  return <>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}
    {cards.length > 0 && <ul className={css.list}>{cards.map(card => <li key={card.id} className={css.card}>
      <div className={css.row}><strong>{cardName(card)}</strong>{cardExpired(card) && <Badge variant="outline">Expired</Badge>}</div>
      <p>{cardExpired(card) ? 'Expired' : 'Expires'} {cardExpiry(card)}</p>
      {asking === card.id ? <div role="group" aria-label={`Remove ${cardName(card)}`}>
        <p>Remove this card? You can save it again the next time you add money.</p>
        <div className={css.row}><Button type="button" variant="destructive" size="sm" loading={busy} disabled={busy} onClick={() => void remove(card)}>Remove card</Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => { setAsking(null); setError(null); }}>Keep card</Button></div>
      </div> : <Button type="button" variant="outline" size="sm" disabled={busy} aria-label={`Remove ${cardName(card)}`} onClick={() => { setAsking(card.id); setError(null); setDone(null); }}>Remove</Button>}
    </li>)}</ul>}
  </>;
}
