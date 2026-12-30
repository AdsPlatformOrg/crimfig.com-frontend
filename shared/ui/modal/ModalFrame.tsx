'use client';

import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import styles from './Modal.module.css';

const FIELDS = 'input:not([type="hidden"]), select, textarea, [contenteditable="true"]';
const usable = (element: HTMLElement) => !element.matches(':disabled') && element.tabIndex >= 0;

export interface ModalFrameProps {
  open: boolean;
  /** Called with false when the person asks to close. Never called while `busy`. */
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Buttons in reading order: Cancel, then the main action. */
  footer?: React.ReactNode;
  /** Locks the fields and stops the modal closing while a save is running. */
  busy?: boolean;
  closeLabel?: string;
  /** Where to return when the opener is gone or lost focus, such as a button that is disabled while it works. */
  returnTo?: React.RefObject<HTMLElement | null>;
}

interface InternalProps extends ModalFrameProps {
  size: 'small' | 'medium' | 'large';
  role: 'dialog' | 'alertdialog';
  icon?: React.ReactNode;
  message?: React.ReactNode;
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  /** Clicking the backdrop closes the modal only when this is true. */
  closeOnBackdrop: boolean;
  closeOnEscape?: boolean;
  focusFirst: 'field' | 'action';
}

/** The control to return to. A menu item is gone by the time the modal closes, so use the menu's button. */
function openerOf(active: Element | null) {
  const trigger = active?.closest('[role="menu"]')?.getAttribute('aria-labelledby');
  return (trigger && document.getElementById(trigger)) || (active instanceof HTMLElement ? active : null);
}

/** Space taken by an on-screen keyboard, which would otherwise cover the buttons of a bottom sheet. */
function useKeyboardSpace(panel: HTMLElement | null) {
  React.useEffect(() => {
    const viewport = window.visualViewport;
    if (!panel || !viewport) return;
    const update = () => {
      // Pinch zoom also shrinks the viewport, but it is not a keyboard.
      const covered = viewport.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
      panel.style.setProperty('--modal-keyboard', covered + 'px');
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, [panel]);
}

/** Shared by Modal and MessageBox. Screens use those two, not this. */
export function ModalFrame({
  open, onOpenChange, title, description, children, footer, busy = false, closeLabel = 'Close', returnTo,
  size, role, icon, message, onSubmit, closeOnBackdrop, closeOnEscape = true, focusFirst,
}: InternalProps) {
  const [panel, setPanel] = React.useState<HTMLDivElement | null>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const actions = React.useRef<HTMLDivElement>(null);
  const opener = React.useRef<HTMLElement | null>(null);
  const wasBusy = React.useRef(busy);
  const hasMessage = Boolean(message);
  useKeyboardSpace(panel);

  React.useEffect(() => {
    if (hasMessage && !busy && body.current) body.current.scrollTop = 0;
  }, [hasMessage, busy]);

  React.useEffect(() => {
    if (wasBusy.current === busy) return;
    wasBusy.current = busy;
    // Locking the fields drops focus from the button just pressed. Keep it inside the modal.
    const active = document.activeElement;
    if (panel && (!panel.contains(active) || active?.matches(':disabled'))) panel.focus();
  }, [busy, panel]);

  const focusStart = (event: Event) => {
    event.preventDefault();
    opener.current = openerOf(document.activeElement);
    const phone = window.matchMedia?.('(max-width: 640px)').matches;
    const target = focusFirst === 'action'
      ? Array.from(actions.current?.querySelectorAll<HTMLElement>('button, a[href]') ?? []).find(usable)
      : phone ? null : Array.from(body.current?.querySelectorAll<HTMLElement>(FIELDS) ?? []).find(usable);
    (target ?? (event.currentTarget as HTMLElement)).focus();
  };

  const content = (
    <>
      {/* The div scrolls and the fieldset locks: browsers do not scroll a fieldset laid out with flex. */}
      <div ref={body} className={styles.body} hidden={!hasMessage && !children}>
        <fieldset role="presentation" disabled={busy} className={styles.fields}>
          {message}
          {children}
        </fieldset>
      </div>
      {footer && <div ref={actions} className={styles.footer}>{footer}</div>}
    </>
  );

  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!busy) onOpenChange(next); }}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.backdrop} />
        <Dialog.Content
          ref={setPanel}
          role={role}
          aria-modal="true"
          aria-busy={busy || undefined}
          tabIndex={-1}
          className={`${styles.panel} ${styles[size]}`}
          {...(description ? {} : { 'aria-describedby': undefined })}
          onOpenAutoFocus={focusStart}
          onCloseAutoFocus={event => {
            event.preventDefault();
            const from = opener.current;
            const target = from?.isConnected && from !== document.body ? from : returnTo?.current;
            if (target?.isConnected) target.focus();
          }}
          onEscapeKeyDown={event => {
            // Escape closes an open list inside the modal first.
            const listOpen = (event.target as HTMLElement | null)?.matches?.('[role="combobox"][aria-expanded="true"]');
            if (busy || listOpen || !closeOnEscape) event.preventDefault();
          }}
          onInteractOutside={event => { if (busy || !closeOnBackdrop) event.preventDefault(); }}
        >
          <header className={styles.header}>
            {icon}
            <div className={styles.heading}>
              <Dialog.Title className={styles.title}>{title}</Dialog.Title>
              {description && <Dialog.Description asChild><div className={styles.description}>{description}</div></Dialog.Description>}
            </div>
            <Dialog.Close type="button" className={styles.close} disabled={busy} aria-label={closeLabel}><X size={20} aria-hidden="true" /></Dialog.Close>
          </header>
          {onSubmit ? <form className={styles.form} onSubmit={onSubmit}>{content}</form> : content}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
