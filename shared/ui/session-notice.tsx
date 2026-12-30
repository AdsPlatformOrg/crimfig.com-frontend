import React, { type ReactNode } from 'react';

/** The card shown when a page cannot open: the connection failed, or a sign-out was not confirmed. */
export function SessionNotice({ logo, title, text, action }: { logo?: ReactNode; title: string; text: string; action: ReactNode }) {
  return (
    <section aria-live="polite" className="tw:mx-auto tw:grid tw:w-full tw:max-w-[420px] tw:justify-items-center tw:gap-4 tw:rounded-card tw:border tw:border-solid tw:border-line tw:bg-surface tw:p-6 tw:text-center tw:text-ink tw:shadow-card tw:sm:p-8">
      {logo}
      <h1 className="tw:m-0 tw:text-title tw:font-semibold tw:text-ink">{title}</h1>
      <p className="tw:m-0 tw:text-body tw:text-ink-secondary">{text}</p>
      {action}
    </section>
  );
}

/** Centres the card when there is no menu around it. */
export function SessionNoticePage({ children }: { children: ReactNode }) {
  return <main className="tw:grid tw:min-h-dvh tw:place-items-center tw:bg-page tw:p-4">{children}</main>;
}
