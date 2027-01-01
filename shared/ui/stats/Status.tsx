import type { ReactNode } from 'react';

export type StatusTone = 'good' | 'wait' | 'off' | 'problem';

/** A normal status is a small mark and a word. A problem (rejected, suspended, failed) keeps a filled label. */
export function Status({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return <span className={`cf-status cf-status--${tone}`}>{children}</span>;
}
