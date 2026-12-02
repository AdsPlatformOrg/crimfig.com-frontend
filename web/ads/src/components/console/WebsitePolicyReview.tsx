"use client";
import React, { useEffect, useRef, useState } from "react";
import { Button, Textarea } from "../ui";
import { ActionFeedback } from '../ui/action-feedback';
import { sessionFetch } from "@/lib/session";

export function WebsitePolicyReview({ websiteId, currentPolicy, policyRevision, onSaved }: {
  websiteId: string; currentPolicy: string; policyRevision?: number; onSaved: () => void;
}) {
  const [decision, setDecision] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const busy = useRef(false), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const valid = ["approved", "rejected", "testing", "suspended"].includes(decision) && reason.trim().length >= 10 && reason.length <= 1000 && confirmed;
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || !valid) return;
    busy.current = true; setPending(true); setError(""); setMessage("");
    try {
      const response = await sessionFetch(`/api/v1/admin/ads/websites/${websiteId}/policy`, {
        method: "POST", body: JSON.stringify({ decision, reason: reason.trim(), expectedRevision: policyRevision }),
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw Error(`Website review failed (HTTP ${response.status}). Request: ${response.headers.get("x-request-id") || "unavailable"}`);
      const json = await response.json();
      if (json?.data?.id !== websiteId || json?.data?.policyStatus !== decision) throw Error("The server did not confirm this website review. Refresh before retrying.");
      if (live.current) { setMessage(`Review saved: ${decision}. Approval does not activate a slot or guarantee a paid ad.`); onSaved(); }
    } catch (e) { if (live.current) setError(e instanceof Error ? e.message : "Website review unavailable"); }
    finally { busy.current = false; if (live.current) setPending(false); }
  }
  const choices = [
    { value: "approved", label: "Approve for paid advertiser ads" },
    { value: "rejected", label: "Reject for paid advertiser ads" },
    { value: "testing", label: "Pending (House Ads only)" },
    { value: "suspended", label: "Deactivated (No ads)" },
  ];
  const prefix = `website-review-${websiteId}`;
  return <section id="website-suitability-review" className="cf-surface cf-dialog-section cf-section" style={{ paddingInline: 20 }} aria-label="Website suitability review">
    <h2 className="cf-section-title">Website suitability review</h2>
    <p className="cf-muted">Current policy: {currentPolicy === "testing" ? "Pending (House Ads only)" : currentPolicy === "suspended" ? "Deactivated (No ads)" : currentPolicy}. Ads staff review suitability. DNS TXT and HTML meta tags verify domain ownership.</p>
    <form onSubmit={submit} className="cf-section">
      <fieldset disabled={pending} className="cf-section" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="cf-form-label" style={{ padding: 0, marginBottom: 8 }}>Review decision</legend>
        <div className="cf-form-group">
          {choices.map(choice => (
            <label key={choice.value} className="cf-form-label cf-surface" style={{ display: "flex", gap: 10, alignItems: "center", minHeight: 44, padding: "8px 12px" }}>
              <input type="radio" name={prefix} value={choice.value} checked={decision === choice.value}
                onChange={() => { setDecision(choice.value); setConfirmed(false); }} required />
              {choice.label}
            </label>
          ))}
        </div>
        <div className="cf-form-group"><label className="cf-form-label" htmlFor={`${prefix}-reason`}>Review reason (10–1,000 characters)</label>
          <Textarea id={`${prefix}-reason`} value={reason} onChange={e => setReason(e.target.value)} minLength={10} maxLength={1000} required />
        </div>
        <label className="cf-form-label"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required /> I have reviewed this website’s suitability and confirm this decision.</label>
        <Button type="submit" style={{ alignSelf: "flex-start" }} disabled={pending || !valid}>{pending ? "Saving review…" : "Save suitability review"}</Button>
      </fieldset>
      {error && <ActionFeedback variant="destructive" title={error} />}
      {message && <ActionFeedback variant="success" title="Website review saved">{message}</ActionFeedback>}
    </form>
  </section>;
}
