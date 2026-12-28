import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {}

/** Native dropdown styled like Input. The open list keeps the browser's own style. */
const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn('cf-input cf-select', className)} {...props} />
));
Select.displayName = 'Select';

export { Select };
