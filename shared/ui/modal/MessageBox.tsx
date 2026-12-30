'use client';

import * as React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { ModalFrame, type ModalFrameProps } from './ModalFrame';
import styles from './Modal.module.css';

const icons = { danger: AlertTriangle, warning: AlertTriangle, success: CheckCircle2, info: Info };

export interface MessageBoxProps extends ModalFrameProps {
  /** A question waits for an answer: it is announced as an alert and ignores clicks outside. */
  kind?: 'question' | 'result';
  tone?: keyof typeof icons;
}

/** For one short question or one short result, with one or two buttons and no fields. Focus starts on the first button. */
export function MessageBox({ kind = 'question', tone = 'warning', ...props }: MessageBoxProps) {
  const Icon = icons[tone];
  const question = kind === 'question';
  return (
    <ModalFrame
      {...props}
      size="small"
      role={question ? 'alertdialog' : 'dialog'}
      closeOnBackdrop={!question}
      focusFirst="action"
      icon={<span className={`${styles.icon} ${styles[tone]}`} aria-hidden="true"><Icon size={20} /></span>}
    />
  );
}
