import React from 'react';

/** Small print that people open only when they want it. Prices, fees and anything they must see before paying stay outside. */
export function MoreInfo({ children }: { children: React.ReactNode }) {
  return <details className="tw:text-xs tw:text-[var(--text-secondary)]">
    <summary className="tw:flex tw:min-h-11 tw:w-fit tw:cursor-pointer tw:items-center tw:font-semibold tw:underline">More info</summary>
    <div className="tw:flex tw:flex-col tw:gap-2 tw:[&_p]:m-0">{children}</div>
  </details>;
}
