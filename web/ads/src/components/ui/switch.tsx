import * as React from 'react';
import { Choice, type ChoiceProps } from './choice';

export interface SwitchProps extends ChoiceProps {
  /** The change is being saved. Blocks further changes. */
  loading?: boolean;
}

/** Only for settings that apply immediately. Use Checkbox for anything submitted with a form. */
const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(({ loading = false, disabled, ...props }, ref) => (
  <Choice
    {...props}
    ref={ref}
    type="checkbox"
    role="switch"
    controlClassName="cf-switch"
    disabled={disabled || loading}
    aria-busy={loading || undefined}
  />
));
Switch.displayName = 'Switch';

export { Switch };
