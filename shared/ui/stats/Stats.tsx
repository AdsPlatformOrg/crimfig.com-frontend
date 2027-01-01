import type { ReactNode } from 'react';

export type Stat = { label: string; value: ReactNode; note?: ReactNode };

/** One box of key numbers. Put the money stat first: it takes a full line on phones, so long amounts fit. */
export function Stats({ items, label }: { items: Stat[]; label?: string }) {
  return (
    <dl className="cf-stats" aria-label={label}>
      {items.map(item => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
          {item.note && <dd className="cf-stats-note">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
