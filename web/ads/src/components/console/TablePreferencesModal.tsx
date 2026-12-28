'use client';

import React, { useId, useState } from 'react';
import { X, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useDialog } from '../../lib/use-dialog';

export interface ColumnConfig {
  key: string;
  label: string;
  visible: boolean;
  order: number;
  /** Always shown, so it is not offered as a choice. */
  required?: boolean;
}

interface TablePreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  columns: ColumnConfig[];
  onSave: (updated: ColumnConfig[]) => void;
}

/** Mounted per opening, so cancelled choices are dropped. */
export function TablePreferencesModal({ isOpen, ...props }: TablePreferencesModalProps) {
  return isOpen ? <ColumnChoices {...props} /> : null;
}

function ColumnChoices({ onClose, columns, onSave }: Omit<TablePreferencesModalProps, 'isOpen'>) {
  const [localColumns, setLocalColumns] = useState<ColumnConfig[]>(columns);
  const titleId = useId();
  const dialog = useDialog(true, onClose);

  const toggleVisibility = (key: string) => {
    setLocalColumns((prev) =>
      prev.map((col) => (col.key === key ? { ...col, visible: !col.visible } : col)),
    );
  };

  const handleSave = () => {
    onSave(localColumns);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(4px)',
        zIndex: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{
          width: '100%',
          maxWidth: '480px',
          maxHeight: '100%',
          borderRadius: '16px',
          backgroundColor: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-xl)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <SlidersHorizontal style={{ width: 18, height: 18, color: 'var(--color-crimson)' }} />
            <h3 id={titleId} style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Customize Table Columns
            </h3>
          </div>
          <Button
            type="button"
            onClick={onClose}
            variant="ghost"
            size="icon"
            aria-label="Close table column preferences"
          >
            <X style={{ width: 18, height: 18 }} />
          </Button>
        </div>

        {/* Column Checkboxes */}
        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '4px', minHeight: 0, overflowY: 'auto' }}>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 8px' }}>
            Choose which details to show for each campaign. Your choice is saved in this browser.
          </p>

          {localColumns.filter((col) => !col.required).map((col) => (
            <Checkbox key={col.key} label={col.label} checked={col.visible} onChange={() => toggleVisibility(col.key)} />
          ))}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            display: 'flex',
            justifyContent: 'flex-end',
            flexWrap: 'wrap',
            flexShrink: 0,
            gap: '12px',
          }}
        >
          <Button
            type="button"
            onClick={onClose}
            variant="outline"
            size="sm"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            size="sm"
          >
            Save Preferences
          </Button>
        </div>
      </div>
    </div>
  );
}
