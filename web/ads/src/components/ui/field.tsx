import * as React from 'react';
import { cn } from '@/lib/utils';

type ControlProps = {
  id?: string;
  required?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: React.AriaAttributes['aria-invalid'];
  'aria-required'?: React.AriaAttributes['aria-required'];
};

interface FieldMessagesProps {
  id: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
}

/** IDs of the visible messages, after any description the control already has. */
export function describedBy(id: string, { hint, error }: Omit<FieldMessagesProps, 'id'>, existing?: string) {
  return [existing, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
}

export function FieldMessages({ id, hint, error }: FieldMessagesProps) {
  return (
    <>
      {hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="cf-field-error">{error}</p>}
    </>
  );
}

export function RequiredMark() {
  return <span className="cf-field-required" aria-hidden="true"> *</span>;
}

export interface FieldProps {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** Shows the required mark. Does not turn on browser validation; set `required` on the control for that. */
  required?: boolean;
  className?: string;
  /** One control: Input, Textarea or Select. */
  children: React.ReactElement<ControlProps>;
}

function Field({ label, hint, error, required, className, children }: FieldProps) {
  const generatedId = React.useId();
  const control = children.props;
  const id = control.id ?? generatedId;

  return (
    <div className={cn('cf-field', className)}>
      <label htmlFor={id} className="cf-field-label">
        {label}
        {(required || control.required) && <RequiredMark />}
      </label>
      {React.cloneElement(children, {
        id,
        'aria-describedby': describedBy(id, { hint, error }, control['aria-describedby']),
        'aria-invalid': error ? true : control['aria-invalid'],
        'aria-required': required && !control.required ? true : control['aria-required'],
      })}
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}

export { Field };
