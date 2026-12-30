'use client';

import * as React from 'react';
import { ModalFrame, type ModalFrameProps } from './ModalFrame';

export interface ModalProps extends ModalFrameProps {
  /** Medium (560px) for forms and details. Large (820px) for pictures and long reviews. */
  size?: 'medium' | 'large';
  /** Result or warning, shown at the top of the body. Pass the app's ActionFeedback. */
  message?: React.ReactNode;
  /** Wraps the body and footer in a form, so a submit button in the footer works. */
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  /** There is unsaved work, so clicking the backdrop does not close the modal. */
  unsaved?: boolean;
  /** Work that a stray key would lose, such as a crop: only the X and the buttons close it. */
  buttonsOnly?: boolean;
}

/** For filling in a form, reading details or working on a picture. For one short question use MessageBox. */
export function Modal({ size = 'medium', unsaved = false, buttonsOnly = false, ...props }: ModalProps) {
  return <ModalFrame {...props} size={size} role="dialog" closeOnBackdrop={!unsaved && !buttonsOnly} closeOnEscape={!buttonsOnly} focusFirst="field" />;
}
