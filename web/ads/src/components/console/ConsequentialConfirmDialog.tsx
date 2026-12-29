'use client';

import React from 'react';
import { Button } from '../ui/button';
import { MessageBox } from '../../../../../shared/ui/modal/MessageBox';

export interface ConsequentialConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  consequenceSummary?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  isPending?: boolean;
  /** Fields that go with the question. They scroll, and lock while it works. */
  children?: React.ReactNode;
  /** Set while a required field is empty. */
  confirmDisabled?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
}

export function ConsequentialConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  consequenceSummary,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmVariant = 'default',
  isPending = false,
  confirmDisabled = false,
  children,
  onConfirm,
  onCancel,
}: ConsequentialConfirmDialogProps) {
  const handleCancel = () => {
    if (isPending) return;
    if (onCancel) onCancel();
    onOpenChange(false);
  };

  const handleConfirm = async () => {
    if (isPending) return;
    await onConfirm();
  };

  return (
    <MessageBox
      open={open}
      onOpenChange={(next) => { if (!next) handleCancel(); }}
      title={title}
      description={description}
      tone={confirmVariant === 'destructive' ? 'danger' : 'warning'}
      busy={isPending}
      footer={
        <>
          <Button variant="outline" disabled={isPending} onClick={handleCancel}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} loading={isPending} disabled={confirmDisabled} onClick={handleConfirm}>
            {isPending ? 'Processing…' : confirmLabel}
          </Button>
        </>
      }
    >
      {consequenceSummary && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {consequenceSummary}
        </div>
      )}
      {children}
    </MessageBox>
  );
}
