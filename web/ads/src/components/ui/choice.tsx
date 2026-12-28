import * as React from 'react';
import { cn } from '@/lib/utils';
import { describedBy, FieldMessages } from './field';

export interface ChoiceProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Visible label. Without one, pass `aria-label` or `aria-labelledby`. */
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
}

/** Shared by Checkbox, Switch and RadioGroup. `className` styles the wrapper. */
export const Choice = React.forwardRef<HTMLInputElement, ChoiceProps & { type: 'checkbox' | 'radio'; controlClassName: string }>(
  ({ label, hint, error, className, controlClassName, id: ownId, ...props }, ref) => {
    const generatedId = React.useId();
    const id = ownId ?? generatedId;

    return (
      <div className={cn('cf-choice', className)}>
        <label className="cf-choice-label">
          <input
            {...props}
            ref={ref}
            id={id}
            className={controlClassName}
            aria-describedby={describedBy(id, { hint, error }, props['aria-describedby'])}
            aria-invalid={error ? true : props['aria-invalid']}
          />
          {label && <span>{label}</span>}
        </label>
        <FieldMessages id={id} hint={hint} error={error} />
      </div>
    );
  }
);
Choice.displayName = 'Choice';
