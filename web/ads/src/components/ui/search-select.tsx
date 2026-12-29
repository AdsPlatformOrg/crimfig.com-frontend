'use client';

import * as React from 'react';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SearchOption {
  value: string;
  label: string;
  /** Second line, such as an email under a name. */
  detail?: string;
}

type Shared = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'onSelect' | 'type' | 'name' | 'role'>;

export interface SearchSelectProps extends Shared {
  /** The chosen option's value, or '' when nothing is chosen. */
  value: string;
  onValueChange: (value: string, option: SearchOption | null) => void;
  /** Finds options on the server. It is also called with the current value, to show that option's name. */
  onSearch: (text: string, signal: AbortSignal) => Promise<SearchOption[]>;
  /** Adds the chosen value to a normal form submission. */
  name?: string;
  emptyText?: string;
}

const SEARCH_DELAY_MS = 250;

/** A field that searches as you type and only accepts an option from the list. Use Select for short, fixed lists. */
const SearchSelect = React.forwardRef<HTMLInputElement, SearchSelectProps>(
  ({ value, onValueChange, onSearch, name, emptyText = 'No matches. Try another name.', placeholder = 'Search', className, disabled, id: ownId, onKeyDown, ...props }, ref) => {
    const generatedId = React.useId(), id = ownId ?? generatedId, listId = `${id}-list`;
    const [text, setText] = React.useState(''), [typed, setTyped] = React.useState(false), [open, setOpen] = React.useState(false);
    const [options, setOptions] = React.useState<SearchOption[]>([]), [active, setActive] = React.useState(-1);
    const [state, setState] = React.useState<'idle' | 'loading' | 'ready' | 'failed'>('idle'), [attempt, setAttempt] = React.useState(0);
    const [chosen, setChosen] = React.useState<SearchOption | null>(null);
    const input = React.useRef<HTMLInputElement>(null), list = React.useRef<HTMLUListElement>(null), search = React.useRef(onSearch);
    search.current = onSearch;
    React.useImperativeHandle(ref, () => input.current!);

    const known = value && chosen?.value === value ? chosen : null;
    const shown = typed ? text : known ? known.label : value ? 'Loading name…' : '';

    // A value set from outside, such as a link, shows its name instead of its ID.
    React.useEffect(() => {
      if (!value || chosen?.value === value) return;
      const controller = new AbortController();
      const fallback = { value, label: 'Name not available' };
      search.current(value, controller.signal)
        .then(found => { if (!controller.signal.aborted) setChosen(found.find(option => option.value === value) ?? fallback); })
        .catch(() => { if (!controller.signal.aborted) setChosen(fallback); });
      return () => controller.abort();
    }, [value, chosen]);

    React.useEffect(() => {
      if (!open) return;
      const controller = new AbortController(), query = typed ? text.trim() : '';
      setState('loading'); setActive(-1);
      const timer = setTimeout(() => {
        search.current(query, controller.signal)
          .then(found => { if (controller.signal.aborted) return; setOptions(found); setActive(query && found.length ? 0 : -1); setState('ready'); })
          .catch(() => { if (!controller.signal.aborted) { setOptions([]); setState('failed'); } });
      }, query ? SEARCH_DELAY_MS : 0);
      return () => { clearTimeout(timer); controller.abort(); };
    }, [open, text, typed, attempt]);

    // Typed text that was never chosen must not look like a choice when the form is sent.
    React.useEffect(() => {
      input.current?.setCustomValidity(typed && text.trim() && !value ? 'Choose an option from the list.' : '');
    }, [typed, text, value]);
    React.useEffect(() => { list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' }); }, [active]);

    const show = () => { if (!disabled) setOpen(true); };
    const close = () => { setOpen(false); setActive(-1); };
    const choose = (option: SearchOption) => { setChosen(option); setTyped(false); setText(''); close(); onValueChange(option.value, option); };
    const clear = () => { setChosen(null); setTyped(false); setText(''); close(); onValueChange('', null); input.current?.focus(); };
    const ready = state === 'ready' && options.length > 0;

    return (
      <div className={cn('cf-search-select', className)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close(); }}>
        <input {...props} ref={input} id={id} type="text" role="combobox" autoComplete="off" className="cf-input" disabled={disabled} placeholder={placeholder}
          aria-autocomplete="list" aria-expanded={open} aria-controls={open && ready ? listId : undefined}
          aria-activedescendant={open && ready && active >= 0 ? `${listId}-${active}` : undefined}
          value={shown} onFocus={event => { if (known) event.currentTarget.select(); }} onClick={show}
          onChange={event => { setText(event.target.value); setTyped(true); show(); if (value) onValueChange('', null); }}
          onKeyDown={event => {
            onKeyDown?.(event);
            // First, because a dialog around this field marks the key as handled so that it stays open.
            if (event.key === 'Escape' && open) { event.preventDefault(); close(); return; }
            if (event.defaultPrevented) return;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              if (!open) { show(); return; }
              if (ready) setActive(current => event.key === 'ArrowDown' ? (current + 1) % options.length : (current <= 0 ? options.length : current) - 1);
            } else if (event.key === 'Enter' && open) {
              event.preventDefault();
              if (ready && active >= 0) choose(options[active]);
            }
          }} />
        {(value || shown) && !disabled
          ? <button type="button" className="cf-search-select-button" aria-label="Clear" onClick={clear}><X size={16} aria-hidden="true" /></button>
          : <span className="cf-search-select-button" aria-hidden="true"><ChevronDown size={16} /></span>}
        {name && <input type="hidden" name={name} value={value} />}
        {/* Focus stays in the field, so a click inside the list never closes it first. */}
        {open && <div className="cf-search-select-panel" onMouseDown={event => event.preventDefault()}>
          {ready && <ul ref={list} id={listId} role="listbox" aria-label="Matches">
            {options.map((option, index) => <li key={option.value} id={`${listId}-${index}`} role="option" aria-selected={option.value === value} data-active={index === active || undefined}
              onClick={() => choose(option)}>
              <span>{option.label}</span>{option.detail && <small>{option.detail}</small>}
            </li>)}
          </ul>}
          {!ready && <p role="status">{state === 'failed' ? 'The search did not work.' : state === 'ready' ? emptyText : 'Searching…'}
            {state === 'failed' && <> <button type="button" className="cf-search-select-retry" onClick={() => { input.current?.focus(); setAttempt(n => n + 1); }}>Try again</button></>}</p>}
        </div>}
      </div>
    );
  }
);
SearchSelect.displayName = 'SearchSelect';

export { SearchSelect };
