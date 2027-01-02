"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionFeedback } from "@/components/ui/action-feedback";
import { sessionFetch } from "@/lib/session";
import { Button, Card, CardContent, Input } from "../ui";
import { CodeInput } from "../../../../../shared/ui/code-input/CodeInput";
import { DateTime } from "../../../../../shared/ui/datetime/DateTime";
import { optionalReason } from "../../../../../shared/ui/reason/optionalReason";
import styles from "./PlatformAccess.module.css";

type ResetRequest = { id: string; user_id: string; email: string; requested_at: string; expires_at: string };
const endpoint = "/api/v1/auth/platform-access/mfa-resets";

/** Resetting removes the person's authenticator and signs them out everywhere, so a different administrator decides. */
export function MfaResetRequests({ actorId, onCount }: { actorId: string; onCount?: (open: number) => void }) {
  const [requests, setRequests] = useState<ResetRequest[]>(), [error, setError] = useState(""), [refused, setRefused] = useState(""), [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false), [codes, setCodes] = useState<Record<string, string>>({}), [reasons, setReasons] = useState<Record<string, string>>({});
  const flight = useRef(false), alive = useRef(true);
  const load = useCallback(async () => {
    try {
      const res = await sessionFetch(endpoint, { cache: "no-store" }), body = await res.json();
      if (!res.ok || body.status !== "success" || !Array.isArray(body.data)) throw Error();
      if (alive.current) setRequests(body.data);
    } catch { if (alive.current) setError("Reset requests could not be loaded."); }
  }, []);
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, [load]);
  useEffect(() => { if (requests) onCount?.(requests.length); }, [requests, onCount]);
  async function decide(request: ResetRequest, decision: "approve" | "reject") {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(""); setRefused(""); setMessage("");
    try {
      const res = await sessionFetch(`${endpoint}/${request.id}/decision`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, code: codes[request.id] ?? "", reason: decision === "reject" ? optionalReason(reasons[request.id] ?? "") : (reasons[request.id] ?? "").trim() }) });
      const body = await res.json();
      if (!res.ok || body.status !== "success") throw Error(typeof body.message === "string" ? body.message : "The decision was not confirmed. Refresh to check.");
      if (alive.current) setMessage(decision === "approve" ? "Two-step sign-in was reset. The person was signed out everywhere." : "Request rejected.");
      await load();
    } catch (e) { if (alive.current) { setRefused(request.id); setError(e instanceof Error && e.message ? e.message : "The decision was not confirmed. Refresh to check."); } }
    finally { flight.current = false; if (alive.current) { setCodes({}); setBusy(false); } }
  }
  return (
    <Card>
      <CardContent className={styles.card}>
        <h2>Lost authenticator requests</h2>
        <p>Check who the person is outside CRIMFIG, for example by video call, before you approve.</p>
        {error && <div id="mfa-reset-error"><ActionFeedback variant="destructive" title={error} /></div>}
        {message && <ActionFeedback variant="success" title={message} />}
        {!requests && !error && <p role="status">Loading requests…</p>}
        {requests && !requests.length && <p>No open requests.</p>}
        {requests?.map((request) => {
          const coded = /^\d{6}$/.test(codes[request.id] ?? ""), checked = (reasons[request.id] ?? "").trim().length >= 3;
          return (
            <article key={request.id} className={styles.item}>
              <h3 className="tw:break-all">{request.email}</h3>
              <p>Asked <DateTime value={request.requested_at} time />. Expires <DateTime value={request.expires_at} time />.</p>
              {request.user_id === actorId ? <p>A different Platform Admin must decide your request.</p> : <>
                <label>How you checked it is them (optional if you reject)
                  <Input maxLength={500} value={reasons[request.id] ?? ""} onChange={(e) => setReasons((all) => ({ ...all, [request.id]: e.target.value }))} /></label>
                <div className="tw:grid tw:gap-2"><label htmlFor={`mfa-reset-${request.id}`}>Your authenticator code</label>
                  <CodeInput id={`mfa-reset-${request.id}`} value={codes[request.id] ?? ""} disabled={busy} aria-invalid={refused === request.id ? true : undefined} aria-describedby={refused === request.id ? "mfa-reset-error" : undefined}
                    onChange={(code) => setCodes((all) => ({ ...all, [request.id]: code }))} /></div>
                <div className="tw:flex tw:flex-wrap tw:gap-2">
                  <Button variant="outline" disabled={busy || !coded} onClick={() => void decide(request, "reject")}>Reject</Button>
                  <Button variant="destructive" disabled={busy || !coded || !checked} onClick={() => void decide(request, "approve")}>Reset two-step sign-in</Button>
                </div>
              </>}
            </article>
          );
        })}
      </CardContent>
    </Card>
  );
}
