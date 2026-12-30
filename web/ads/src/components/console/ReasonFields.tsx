"use client";
import React, { useId } from "react";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";

export type ReasonValue = { choice: string; note: string };
export const emptyReason: ReasonValue = { choice: "", note: "" };
export const OTHER_REASON = "Another reason";

/** The text to save, or "" while the person still has something to choose or write. */
export function reasonText({ choice, note }: ReasonValue) {
  const extra = note.trim();
  if (!choice || (choice === OTHER_REASON && !extra)) return "";
  return choice === OTHER_REASON ? extra : extra ? `${choice}: ${extra}` : choice;
}

/** One reason from a short list and an optional note. Used wherever staff reject, suspend or remove something. */
export function ReasonFields({ options, value, onChange }: {
  options: readonly string[]; value: ReasonValue; onChange: (value: ReasonValue) => void;
}) {
  const id = useId(), other = value.choice === OTHER_REASON;
  return <>
    <div className="cf-form-group">
      <label className="cf-form-label" htmlFor={`${id}-choice`}>Reason</label>
      <Select id={`${id}-choice`} value={value.choice} required onChange={event => onChange({ ...value, choice: event.target.value })}>
        <option value="">Choose a reason</option>
        {[...options, OTHER_REASON].map(option => <option key={option} value={option}>{option}</option>)}
      </Select>
    </div>
    <div className="cf-form-group">
      <label className="cf-form-label" htmlFor={`${id}-note`}>{other ? "Write the reason" : "Note (optional)"}</label>
      <Textarea id={`${id}-note`} value={value.note} maxLength={400} required={other} onChange={event => onChange({ ...value, note: event.target.value })} />
    </div>
  </>;
}
