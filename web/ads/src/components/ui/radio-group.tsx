import * as React from 'react';
import { cn } from '@/lib/utils';
import { Choice } from './choice';
import { describedBy, FieldMessages, RequiredMark } from './field';

export interface RadioOption {
  value: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps {
  legend: React.ReactNode;
  name: string;
  value: string | undefined;
  onValueChange: (value: string) => void;
  options: readonly RadioOption[];
  hint?: React.ReactNode;
  error?: React.ReactNode;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

/** Native radios, so arrow keys, form submission and screen readers work as usual. */
function RadioGroup({ legend, name, value, onValueChange, options, hint, error, required, disabled, className }: RadioGroupProps) {
  const id = React.useId();

  return (
    <fieldset
      role="radiogroup"
      className={cn('cf-field cf-radio-group', className)}
      disabled={disabled}
      aria-labelledby={`${id}-legend`}
      aria-describedby={describedBy(id, { hint, error })}
      aria-invalid={error ? true : undefined}
      aria-required={required || undefined}
    >
      <legend id={`${id}-legend`} className="cf-field-label">
        {legend}
        {required && <RequiredMark />}
      </legend>
      {options.map(option => (
        <Choice
          key={option.value}
          type="radio"
          controlClassName="cf-radio"
          name={name}
          value={option.value}
          checked={option.value === value}
          onChange={() => onValueChange(option.value)}
          label={option.label}
          hint={option.hint}
          disabled={option.disabled}
        />
      ))}
      <FieldMessages id={id} hint={hint} error={error} />
    </fieldset>
  );
}

export { RadioGroup };
