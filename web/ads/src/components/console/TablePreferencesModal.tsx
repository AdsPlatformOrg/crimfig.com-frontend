'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Modal } from '../../../../../shared/ui/modal/Modal';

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
  const changed = localColumns.some((col, index) => col.visible !== columns[index]?.visible);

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
    <Modal
      open
      onOpenChange={onClose}
      title="Customize Table Columns"
      description="Choose which details to show for each campaign. Your choice is saved in this browser."
      closeLabel="Close table column preferences"
      unsaved={changed}
      footer={
        <>
          <Button type="button" onClick={onClose} variant="outline">Cancel</Button>
          <Button type="button" onClick={handleSave}>Save Preferences</Button>
        </>
      }
    >
      <div>
        {localColumns.filter((col) => !col.required).map((col) => (
          <Checkbox key={col.key} label={col.label} checked={col.visible} onChange={() => toggleVisibility(col.key)} />
        ))}
      </div>
    </Modal>
  );
}
