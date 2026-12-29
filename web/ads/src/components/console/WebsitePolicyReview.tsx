"use client";
import React, { useEffect, useRef, useState } from "react";
import { Button } from "../ui";
import { ActionFeedback } from '../ui/action-feedback';
import { sessionFetch } from "@/lib/session";
import { ReasonFields, emptyReason, reasonText } from "./ReasonFields";

type Decision = "approved" | "rejected" | "testing" | "suspended";
const POLICY_LABELS: Record<string, string> = {
  approved: "Approved for paid ads", rejected: "Rejected", testing: "House ads only", suspended: "Suspended, no ads",
  pending_approval: "Waiting for approval", unverified: "Not submitted",
};
const STOP_ACTIONS: { decision: Exclude<Decision, "approved">; label: string; effect: string }[] = [
  { decision: "rejected", label: "Reject", effect: "The website gets no paid ads. Its owner sees your reason and can ask again." },
  { decision: "testing", label: "House ads only", effect: "The website shows only Crimfig house ads." },
  { decision: "suspended", label: "Suspend", effect: "The website shows no ads at all. Its owner cannot ask again." },
];
const REASONS = [
  "The website has too little original content",
  "The website breaks our ad policies",
  "The website does not open or is not finished",
  "The website has invalid or suspicious traffic",
] as const;
const SAVED: Record<Decision, string> = {
  approved: "Installed ad slots that were waiting are now on. Other slots turn on when their code is found.",
  rejected: "Paid ads are off. The owner can see your reason.",
  testing: "Only house ads can show.",
  suspended: "All ads are off for this website.",
};

export function WebsitePolicyReview({ websiteId, currentPolicy, policyRevision, ownershipVerified, onSaved }: {
  websiteId: string; currentPolicy: string; policyRevision?: number; ownershipVerified: boolean; onSaved: () => void;
}) {
  const [stop, setStop] = useState<typeof STOP_ACTIONS[number] | null>(null);
  const [reason, setReason] = useState(emptyReason);
  const [pending, setPending] = useState<Decision | null>(null);
  const [saved, setSaved] = useState<Decision | null>(null);
  const [error, setError] = useState("");
  const busy = useRef(false), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  async function save(decision: Decision, text?: string) {
    if (busy.current) return;
    busy.current = true; setPending(decision); setError(""); setSaved(null);
    try {
      const response = await sessionFetch(`/api/v1/admin/ads/websites/${websiteId}/policy`, {
        method: "POST", body: JSON.stringify({ decision, reason: text, expectedRevision: policyRevision }),
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw Error(response.status === 409 ? "This website changed. Reload the page and check it again."
        : `The decision was not saved (HTTP ${response.status}). Request: ${response.headers.get("x-request-id") || "unavailable"}`);
      const json = await response.json();
      if (json?.data?.id !== websiteId || json?.data?.policyStatus !== decision) throw Error("The server did not confirm this decision. Reload the page before you try again.");
      if (live.current) { setSaved(decision); setStop(null); setReason(emptyReason); onSaved(); }
    } catch (e) { if (live.current) setError(e instanceof Error ? e.message : "The decision was not saved."); }
    finally { busy.current = false; if (live.current) setPending(null); }
  }
  const text = reasonText(reason);
  return <section id="website-suitability-review" className="cf-surface cf-dialog-section cf-section" style={{ padding: 20 }} aria-label="Website approval">
    <h2 className="cf-section-title">Website approval</h2>
    <p className="cf-muted">Now: {POLICY_LABELS[currentPolicy] ?? currentPolicy.replaceAll("_", " ")}</p>
    {currentPolicy !== "approved" && !ownershipVerified && <p id="website-approve-blocked">You can approve this website after its ownership is verified.</p>}
    <div className="cf-report-actions">
      {currentPolicy !== "approved" && <Button type="button" disabled={!!pending || !ownershipVerified} aria-describedby={ownershipVerified ? undefined : "website-approve-blocked"}
        onClick={() => void save("approved")}>{pending === "approved" ? "Approving…" : "Approve website"}</Button>}
      {STOP_ACTIONS.filter(action => action.decision !== currentPolicy).map(action => <Button key={action.decision} type="button" variant="outline" disabled={!!pending}
        aria-expanded={stop === action} onClick={() => { setStop(action); setReason(emptyReason); setError(""); setSaved(null); }}>{action.label}</Button>)}
    </div>
    {stop && <form className="cf-section" onSubmit={event => { event.preventDefault(); if (text) void save(stop.decision, text); }}>
      <fieldset disabled={!!pending} className="cf-section" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="cf-form-label" style={{ padding: 0, marginBottom: 8 }}>{stop.label}: {stop.effect}</legend>
        <ReasonFields options={REASONS} value={reason} onChange={setReason} />
        <div className="cf-report-actions">
          <Button type="submit" variant="destructive" disabled={!!pending || !text}>{pending ? "Saving…" : `Confirm: ${stop.label.toLowerCase()}`}</Button>
          <Button type="button" variant="outline" onClick={() => setStop(null)}>Cancel</Button>
        </div>
      </fieldset>
    </form>}
    {error && <ActionFeedback variant="destructive" title={error} />}
    {saved && <ActionFeedback variant="success" title={saved === "approved" ? "Website approved" : "Decision saved"}>{SAVED[saved]}</ActionFeedback>}
  </section>;
}
