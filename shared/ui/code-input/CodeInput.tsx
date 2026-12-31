'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import styles from './CodeInput.module.css';
import { digitsIn, readCode } from './read-code';

export interface CodeInputProps {
  /** Connects the box to its <label htmlFor>. Every code field needs a visible label. */
  id?: string;
  value: string;
  onChange: (code: string) => void;
  /** Must match the number of digits the server sends. */
  length?: 4 | 6;
  /**
   * Submits the form after the last digit. Only for signing in and for setting up or turning off an authenticator.
   * Leave it out when the code moves money, gives access or approves something: the person must press the button.
   */
  autoSubmit?: boolean;
  disabled?: boolean;
  required?: boolean;
  autoFocus?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
}

/**
 * One box per digit. It is a single real field drawn as boxes, so phone suggestions, password managers,
 * pasting and screen readers work as they do for any other field.
 */
export const CodeInput = React.forwardRef<HTMLInputElement, CodeInputProps>(function CodeInput(
  { id, value, onChange, length = 6, autoSubmit = false, disabled, required, autoFocus, ...aria }, outer) {
  const field = useRef<HTMLInputElement>(null), boxes = useRef<HTMLDivElement>(null);
  // The complete code to send once the form has it. Only a person's typing or pasting sets this.
  const toSend = useRef<string | null>(null), wasDisabled = useRef(false);
  const [place, setPlace] = useState({ start: 0, end: 0 }), [focused, setFocused] = useState(false);
  const invalid = aria['aria-invalid'] === true;
  React.useImperativeHandle(outer, () => field.current!, []);

  /** Moves to a box. A filled box is selected, so typing replaces its digit. */
  const move = (to: number, code = value) => {
    const start = Math.max(0, Math.min(to, code.length)), end = Math.min(start + 1, code.length);
    setPlace({ start, end });
  };
  const change = (code: string, next: number) => {
    move(next, code);
    if (code === value) return;
    toSend.current = autoSubmit && code.length === length ? code : null;
    onChange(code);
  };

  useLayoutEffect(() => {
    const input = field.current;
    if (input && input === document.activeElement && (input.selectionStart !== place.start || input.selectionEnd !== place.end)) input.setSelectionRange(place.start, place.end);
  }, [place, value]);
  useEffect(() => {
    if (toSend.current === null) return;
    const send = toSend.current === value;
    toSend.current = null;
    // Older browsers without requestSubmit still have the button.
    if (send) field.current?.form?.requestSubmit?.();
  }, [value]);
  // The field is off while a code is checked, which drops the focus. A refused code starts again at the first box.
  useEffect(() => {
    if (wasDisabled.current && !disabled && invalid && !value) field.current?.focus();
    wasDisabled.current = !!disabled;
  }, [disabled, invalid, value]);

  const typed = (event: React.ChangeEvent<HTMLInputElement>) => {
    const text = event.target.value;
    // Several characters at once come from a suggestion or a password manager, not from typing.
    if (text.length > value.length + 1) { const code = readCode(text, length); change(code ?? value, (code ?? value).length); return; }
    const code = digitsIn(text).slice(0, length), at = event.target.selectionStart ?? text.length;
    change(code, digitsIn(text.slice(0, at)).length);
  };
  const paste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const code = readCode(event.clipboardData.getData('text'), length);
    if (!code || disabled) return;
    if (code.length === length) { change(code, length); return; }
    const input = event.currentTarget, start = input.selectionStart ?? value.length, end = input.selectionEnd ?? start;
    change((value.slice(0, start) + code + value.slice(end)).slice(0, length), start + code.length);
  };
  const pressed = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const { selectionStart, selectionEnd } = event.currentTarget, start = selectionStart ?? value.length, several = (selectionEnd ?? start) - start > 1;
    const places: Record<string, number | undefined> = { ArrowLeft: start - 1, ArrowRight: start + 1, Home: 0, End: value.length }, to = places[event.key];
    if (to !== undefined) { event.preventDefault(); move(to); }
    else if (event.key === 'Backspace' && !several) {
      event.preventDefault();
      const at = start < value.length ? start : value.length - 1;
      if (at >= 0) change(value.slice(0, at) + value.slice(at + 1), start < value.length ? at - 1 : at);
    }
  };
  /** Finds the box under the finger or pointer. The hidden text does not line up with the boxes. */
  const clicked = (event: React.MouseEvent) => {
    if (event.detail !== 1) return; // A double click keeps the whole code selected, ready to replace.
    const at = Array.from(boxes.current?.children ?? []).findIndex(box => event.clientX <= box.getBoundingClientRect().right);
    move(at < 0 ? length : at);
  };
  const selected = (event: React.SyntheticEvent<HTMLInputElement>) => {
    // React also reports the old place while a key is going down, which would undo that key's move.
    if (event.nativeEvent.type === 'keydown') return;
    const start = event.currentTarget.selectionStart ?? 0, end = event.currentTarget.selectionEnd ?? start;
    if (start === end) move(start); else if (start !== place.start || end !== place.end) setPlace({ start, end });
  };

  const start = Math.min(place.start, value.length), end = Math.min(place.end, value.length);
  const current = (index: number) => focused && !disabled && (index === Math.min(start, length - 1) || (index >= start && index < end));
  return <div className={styles.code} dir="ltr" data-disabled={disabled || undefined} data-invalid={invalid || undefined}>
    <div ref={boxes} className={styles.boxes} aria-hidden="true">
      {Array.from({ length }, (_, index) => <span key={index} className={styles.box} data-current={current(index) || undefined}>
        {value[index] ?? (current(index) && <span className={styles.caret} />)}
      </span>)}
    </div>
    <input {...aria} ref={field} id={id} className={styles.field} type="text" inputMode="numeric" autoComplete="one-time-code"
      autoCorrect="off" spellCheck={false} required={required} autoFocus={autoFocus} disabled={disabled} value={value}
      onChange={typed} onPaste={paste} onKeyDown={pressed} onClick={clicked} onSelect={selected}
      onFocus={() => { setFocused(true); move(value.length); }} onBlur={() => setFocused(false)} />
  </div>;
});
