'use client';

import * as React from 'react';

const join = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

type TableProps = React.HTMLAttributes<HTMLTableElement> & {
  density?: 'compact';
  scrollLabel?: string;
  /** Keeps the last column, usually row actions, in view while the table scrolls sideways. */
  pinLast?: boolean;
  /** Shows each row as a list item on phones. Give value cells a `data-label`, and keep sorting available outside the header. */
  phoneCards?: boolean;
};

const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, density, scrollLabel, pinLast, phoneCards, ...props }, ref) => (
    <div
      className="cf-table-scroll"
      role={scrollLabel ? 'region' : undefined}
      aria-label={scrollLabel}
      tabIndex={scrollLabel ? 0 : undefined}
    >
      <table
        ref={ref}
        className={join('cf-table', density === 'compact' && 'cf-table--compact', pinLast && 'cf-table--pin-last', phoneCards && 'cf-table--cards', className)}
        {...props}
      />
    </div>
  ),
);
Table.displayName = 'Table';

const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  (props, ref) => <thead ref={ref} {...props} />,
);
TableHeader.displayName = 'TableHeader';

const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  (props, ref) => <tbody ref={ref} {...props} />,
);
TableBody.displayName = 'TableBody';

/** The totals row. Totals must cover every result, not only the page being shown. */
const TableFooter = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  (props, ref) => <tfoot ref={ref} {...props} />,
);
TableFooter.displayName = 'TableFooter';

const RowDetails = React.createContext<{ open: boolean; toggle: () => void } | null>(null);

type TableRowProps = React.HTMLAttributes<HTMLTableRowElement> & {
  /**
   * On phones, hides the `data-label` cells until the row is opened. Needs `phoneCards` on the table and a
   * `RowToggle` in the first cell. Cells marked `data-phone="amount"` or `data-phone="status"` always show.
   */
  phoneDetails?: boolean;
};

const TableRow = React.forwardRef<HTMLTableRowElement, TableRowProps>(({ phoneDetails, ...props }, ref) => {
  const [open, setOpen] = React.useState(false);
  const details = React.useMemo(() => ({ open, toggle: () => setOpen(value => !value) }), [open]);
  if (!phoneDetails) return <tr ref={ref} {...props} />;
  return (
    <RowDetails.Provider value={details}>
      <tr ref={ref} data-phone-details={open ? 'open' : 'closed'} {...props} />
    </RowDetails.Provider>
  );
});
TableRow.displayName = 'TableRow';

/** Opens and closes the details of a `phoneDetails` row. The whole row is the tap area. Only phones show it. */
function RowToggle({ label }: { label: string }) {
  const details = React.useContext(RowDetails);
  if (!details) return null;
  return (
    <button
      type="button"
      className="cf-row-toggle"
      aria-expanded={details.open}
      aria-label={label}
      onClick={event => {
        event.stopPropagation();
        details.toggle();
      }}
    />
  );
}

const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }>(
  ({ className, numeric, ...props }, ref) => <th ref={ref} className={join(numeric && 'cf-table-number', className) || undefined} {...props} />,
);
TableHead.displayName = 'TableHead';

const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }>(
  ({ className, numeric, ...props }, ref) => <td ref={ref} className={join(numeric && 'cf-table-number', className) || undefined} {...props} />,
);
TableCell.displayName = 'TableCell';

const TableCaption = React.forwardRef<HTMLTableCaptionElement, React.HTMLAttributes<HTMLTableCaptionElement>>(
  (props, ref) => <caption ref={ref} {...props} />,
);
TableCaption.displayName = 'TableCaption';

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption, RowToggle };
