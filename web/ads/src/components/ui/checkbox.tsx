import * as React from 'react';
import { Choice, type ChoiceProps } from './choice';

export type CheckboxProps = ChoiceProps;

/** For form choices and lists. Use Switch for a setting that applies immediately. */
const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>((props, ref) => (
  <Choice {...props} ref={ref} type="checkbox" controlClassName="cf-checkbox" />
));
Checkbox.displayName = 'Checkbox';

export { Checkbox };
