"use client";
import { ActionFeedback } from "@/components/ui/action-feedback";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sessionFetch } from "@/lib/session";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPanel,
  DialogPortal,
  DialogTitle,
  Field,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../ui";
import { MfaResetRequests } from "./MfaResetRequests";
import { DateTime } from "../../../../../shared/ui/datetime/DateTime";
type Role = { key: string; label: string; scopes: string[] };
type Account = {
  id: string;
  email: string;
  status: string;
  name?: string | null;
};
type Proposal = {
  id: string;
  target_user_id: string;
  role_key: string;
  scope: string;
  action: string;
  reason: string;
  requested_by: string;
  approved_by?: string | null;
  state: string;
  expires_at: string;
};
type Grant = {
  id: string;
  user_id: string;
  role_key: string;
  scope: string;
  state: string;
  account_status: string;
  mfa_enabled: boolean;
  expires_at: string | null;
};
type Overview = {
  actorId: string;
  roles: Role[];
  accounts?: Account[];
  grants: Grant[];
  requests: Proposal[];
  audit: {
    id: string;
    target_user_id: string;
    role_key: string;
    scope: string;
    action: string;
    actor_id?: string | null;
    approver_id?: string | null;
    reason: string;
    created_at: string;
  }[];
};
const endpoint = "/api/v1/auth/platform-access";
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const SERVICES: Record<string, string> = {
  ads: "Ads",
  auth: "Accounts",
  billing: "Billing",
  auth_finance: "Independent financial review",
};
const service = (scope: string) => SERVICES[scope] ?? scope;
const words = (value: string) => {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const past = (value: string | null) =>
  Boolean(value) && new Date(value!).getTime() <= Date.now();
const live = (grant: Grant) =>
  grant.state === "active" && !past(grant.expires_at);
const requestState = (proposal: Proposal) =>
  proposal.state === "pending" && past(proposal.expires_at)
    ? "expired"
    : proposal.state;

/** Name first, email under it. The email alone when no name is saved. */
function Person({ account }: { account?: Account }) {
  if (!account) return <span className="cf-muted">Unknown account</span>;
  return (
    <span className="tw:grid tw:min-w-0">
      <strong className="tw:font-semibold tw:wrap-anywhere">
        {account.name || account.email}
      </strong>
      {account.name && (
        <span className="cf-muted tw:wrap-anywhere">{account.email}</span>
      )}
    </span>
  );
}

export function PlatformAccessView() {
  const [data, setData] = useState<Overview>(),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [formError, setFormError] = useState(""),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("staff"),
    [formOpen, setFormOpen] = useState(false),
    [viewing, setViewing] = useState(""),
    [resets, setResets] = useState(0);
  const [target, setTarget] = useState(""),
    [role, setRole] = useState("super_admin"),
    [scope, setScope] = useState("auth"),
    [action, setAction] = useState("grant"),
    [reason, setReason] = useState(""),
    [code, setCode] = useState(""),
    [reviewCodes, setReviewCodes] = useState<Record<string, string>>({});
  const accounts = useMemo(
    () => new Map((data?.accounts ?? []).map((item) => [item.id, item])),
    [data],
  );
  const staff = useMemo(() => {
    const people = new Map<string, Grant[]>();
    for (const grant of data?.grants ?? [])
      people.set(grant.user_id, [...(people.get(grant.user_id) ?? []), grant]);
    const label = (id: string) =>
      accounts.get(id)?.name || accounts.get(id)?.email || "";
    return Array.from(people).sort(
      ([a, aGrants], [b, bGrants]) =>
        Number(bGrants.some(live)) - Number(aGrants.some(live)) ||
        label(a).localeCompare(label(b)),
    );
  }, [data, accounts]);
  const typed = target.trim(),
    chosen =
      data?.accounts?.find(
        (item) => item.email.toLowerCase() === typed.toLowerCase(),
      )?.id ?? (uuid.test(typed) ? typed : undefined);
  const generation = useRef(0),
    pending = useRef<{ id: string; fingerprint: string } | undefined>(
      undefined,
    ),
    busyRef = useRef(false);
  const load = useCallback(async () => {
    const ticket = ++generation.current;
    try {
      const res = await sessionFetch(endpoint, { cache: "no-store" });
      if (!res.ok)
        throw Error(
          "Platform access is unavailable or this account does not have permission.",
        );
      const body = await res.json();
      if (
        body.status !== "success" ||
        !Array.isArray(body.data?.grants) ||
        !Array.isArray(body.data?.roles)
      )
        throw Error("Platform access response is unavailable.");
      if (ticket === generation.current) setData(body.data);
    } catch (e) {
      if (ticket === generation.current)
        setError(e instanceof Error ? e.message : "Unable to load access");
      return false;
    }
    return true;
  }, []);
  useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, [load]);
  async function send(path: string, body: unknown) {
    const res = await sessionFetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await res.json();
    if (!res.ok || result.status !== "success")
      throw Error(
        typeof result.message === "string"
          ? result.message
          : "Request was not confirmed. Refresh to check its status before retrying.",
      );
    return result.data;
  }
  async function refresh() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    if (await load()) setMessage("Platform access is up to date.");
    busyRef.current = false;
    setBusy(false);
  }
  async function propose(e: React.FormEvent) {
    e.preventDefault();
    if (busyRef.current) return;
    if (!chosen) {
      setFormError(
        "No account matches. Check the email, or paste the account ID for an older account.",
      );
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFormError("");
    setMessage("");
    const details = {
        targetUserId: chosen,
        roleKey: role,
        scope,
        action,
        reason: reason.trim(),
      },
      fingerprint = JSON.stringify(details);
    if (!pending.current || pending.current.fingerprint !== fingerprint)
      pending.current = { id: crypto.randomUUID(), fingerprint };
    try {
      await send(endpoint + "/proposals", {
        ...details,
        code,
        requestId: pending.current.id,
      });
      pending.current = undefined;
      setReason("");
      setTarget("");
      setFormOpen(false);
      setTab("reviews");
      setError("");
      setMessage(
        "Change requested. A different Platform Admin must review it within 15 minutes.",
      );
      await load();
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : "The request was not confirmed",
      );
    } finally {
      setCode("");
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function decide(proposal: Proposal, decision: "approve" | "reject") {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await send(endpoint + "/proposals/" + proposal.id + "/decision", {
        decision,
        code: reviewCodes[proposal.id] || "",
      });
      setMessage(
        decision === "approve"
          ? "Access change approved."
          : "Request rejected.",
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Decision was not confirmed");
    } finally {
      setReviewCodes((values) => ({ ...values, [proposal.id]: "" }));
      busyRef.current = false;
      setBusy(false);
    }
  }
  const roles = data?.roles ?? [],
    selected = roles.find((item) => item.key === role),
    roleName = (key: string) =>
      roles.find((item) => item.key === key)?.label ?? words(key),
    who = (id?: string | null) => {
      const account = id ? accounts.get(id) : undefined;
      return account?.name || account?.email || "Unknown account";
    };
  const open = (data?.requests ?? []).filter(
      (item) => requestState(item) === "pending",
    ),
    closed = (data?.requests ?? []).filter(
      (item) => requestState(item) !== "pending",
    ),
    waiting = open.length + resets,
    viewed = staff.find(([id]) => id === viewing),
    chosenAccount = chosen ? accounts.get(chosen) : undefined;
  function startChange(grant?: Grant) {
    if (grant) {
      setTarget(accounts.get(grant.user_id)?.email ?? grant.user_id);
      setRole(grant.role_key);
      setScope(grant.scope);
      setAction("revoke");
    } else {
      setTarget("");
      setAction("grant");
    }
    setFormError("");
    setMessage("");
    setViewing("");
    setFormOpen(true);
  }
  return (
    <section
      aria-labelledby="platform-access-heading"
      className="cf-report cf-admin-ui"
    >
      <header className="cf-report-header">
        <div>
          <h1 id="platform-access-heading" className="cf-page-title">
            Platform access
          </h1>
          <p>
            See who can manage Crimfig. Every change needs a second admin.
          </p>
        </div>
        <div className="cf-report-actions">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void refresh()}
          >
            Refresh
          </Button>
          {data && (
            <Button
              disabled={busy || !roles.length}
              onClick={() => startChange()}
            >
              Give access
            </Button>
          )}
        </div>
      </header>
      {error && <ActionFeedback variant="destructive" title={error} />}
      {message && <ActionFeedback variant="success" title={message} />}
      {!data && !error && <p role="status">Loading platform access…</p>}
      {data && (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList aria-label="Platform access sections">
            <TabsTrigger value="staff">Staff</TabsTrigger>
            <TabsTrigger value="reviews">
              {waiting ? `Needs review (${waiting})` : "Needs review"}
            </TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          <TabsContent value="staff">
            {!staff.length ? (
              <p>No one has staff access yet.</p>
            ) : (
              <Table scrollLabel="Staff" phoneCards>
                <TableHeader>
                  <TableRow>
                    <TableHead>Person</TableHead>
                    <TableHead>Access</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead>Two-step sign-in</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staff.map(([id, grants]) => {
                    const current = grants.filter(live);
                    return (
                      <TableRow key={id}>
                        <TableCell>
                          <Person account={accounts.get(id)} />
                        </TableCell>
                        <TableCell>
                          {current.length ? (
                            <div className="tw:flex tw:flex-wrap tw:gap-2">
                              {current.map((grant) => (
                                <Badge key={grant.id} variant="outline">
                                  {roleName(grant.role_key)} ·{" "}
                                  {service(grant.scope)}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="cf-muted">No current access</span>
                          )}
                        </TableCell>
                        <TableCell data-label="Account">
                          {words(grants[0].account_status)}
                        </TableCell>
                        <TableCell data-label="Two-step sign-in">
                          {grants[0].mfa_enabled ? "On" : "Off"}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            aria-label={"View details for " + who(id)}
                            onClick={() => setViewing(id)}
                          >
                            View details
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
            {data.grants.length >= 200 && (
              <p>Showing the 200 most recently changed access entries.</p>
            )}
          </TabsContent>

          {/* Stays mounted so the tab can count lost authenticator requests. */}
          <TabsContent value="reviews" forceMount hidden={tab !== "reviews"}>
            <div className="tw:grid tw:gap-5">
              <Card>
                <CardContent className="tw:grid tw:gap-4 tw:p-4">
                  <h2>Access changes</h2>
                  {!open.length && <p>No access changes need review.</p>}
                  {open.map((proposal) => {
                    const ready = /^\d{6}$/.test(
                      reviewCodes[proposal.id] ?? "",
                    );
                    return (
                      <article
                        key={proposal.id}
                        className="tw:grid tw:gap-3 tw:border-b tw:pb-4"
                      >
                        <Person account={accounts.get(proposal.target_user_id)} />
                        <h3>
                          {proposal.action === "grant" ? "Give" : "Remove"}{" "}
                          {roleName(proposal.role_key)} ·{" "}
                          {service(proposal.scope)}
                        </h3>
                        <p>{proposal.reason}</p>
                        <p>
                          Asked by {who(proposal.requested_by)}. Review by{" "}
                          <DateTime value={proposal.expires_at} time />.
                        </p>
                        {proposal.requested_by === data.actorId ? (
                          <p>
                            A different Platform Admin must review your request.
                          </p>
                        ) : (
                          <>
                            {!accounts.has(proposal.target_user_id) && (
                              <p className="cf-report-id">
                                Account ID: {proposal.target_user_id}
                              </p>
                            )}
                            <Field label="Your authenticator code">
                              <Input
                                type="password"
                                inputMode="numeric"
                                maxLength={6}
                                autoComplete="off"
                                value={reviewCodes[proposal.id] ?? ""}
                                onChange={(e) =>
                                  setReviewCodes((values) => ({
                                    ...values,
                                    [proposal.id]: e.target.value,
                                  }))
                                }
                              />
                            </Field>
                            <div className="tw:flex tw:flex-wrap tw:gap-2">
                              <Button
                                disabled={busy || !ready}
                                onClick={() => void decide(proposal, "approve")}
                              >
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                disabled={busy || !ready}
                                onClick={() => void decide(proposal, "reject")}
                              >
                                Reject
                              </Button>
                            </div>
                          </>
                        )}
                      </article>
                    );
                  })}
                </CardContent>
              </Card>
              <MfaResetRequests actorId={data.actorId} onCount={setResets} />
            </div>
          </TabsContent>

          <TabsContent value="history">
            <div className="tw:grid tw:gap-5">
              <h2>Past requests</h2>
              {!closed.length ? (
                <p>No past requests.</p>
              ) : (
                <Table scrollLabel="Past requests" phoneCards>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Person</TableHead>
                      <TableHead>Change</TableHead>
                      <TableHead>Result</TableHead>
                      <TableHead>Asked by</TableHead>
                      <TableHead>Decided by</TableHead>
                      <TableHead>Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {closed.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Person account={accounts.get(item.target_user_id)} />
                        </TableCell>
                        <TableCell data-label="Change">
                          {item.action === "grant" ? "Give" : "Remove"}{" "}
                          {roleName(item.role_key)} · {service(item.scope)}
                        </TableCell>
                        <TableCell data-label="Result">
                          <Badge variant="outline">
                            {words(requestState(item))}
                          </Badge>
                        </TableCell>
                        <TableCell data-label="Asked by">
                          {who(item.requested_by)}
                        </TableCell>
                        <TableCell data-label="Decided by">
                          {item.approved_by ? who(item.approved_by) : "No one"}
                        </TableCell>
                        <TableCell data-label="Reason">{item.reason}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              <h2>Audit log</h2>
              {!data.audit.length ? (
                <p>Nothing has been recorded yet.</p>
              ) : (
                <Table scrollLabel="Audit log" phoneCards>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Person</TableHead>
                      <TableHead>Event</TableHead>
                      <TableHead>Access</TableHead>
                      <TableHead>By</TableHead>
                      <TableHead>When</TableHead>
                      <TableHead>Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.audit.map((event) => {
                      const by = event.approver_id ?? event.actor_id;
                      return (
                        <TableRow key={event.id}>
                          <TableCell>
                            <Person
                              account={accounts.get(event.target_user_id)}
                            />
                          </TableCell>
                          <TableCell data-label="Event">
                            {words(event.action)}
                          </TableCell>
                          <TableCell data-label="Access">
                            {roleName(event.role_key)} · {service(event.scope)}
                          </TableCell>
                          <TableCell data-label="By">
                            {by ? who(by) : "Not recorded"}
                          </TableCell>
                          <TableCell data-label="When">
                            <DateTime value={event.created_at} time />
                          </TableCell>
                          <TableCell data-label="Reason">
                            {event.reason}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </div>
          </TabsContent>
        </Tabs>
      )}

      <Dialog
        open={Boolean(viewed)}
        onOpenChange={(next) => !next && setViewing("")}
      >
        <DialogPortal>
          <DialogOverlay className="cf-report-overlay" />
          {viewed && (
            <DialogPanel className="cf-report-dialog cf-admin-ui">
              <div className="tw:grid tw:gap-4">
                <DialogTitle className="cf-section-title tw:wrap-anywhere">
                  {who(viewed[0])}
                </DialogTitle>
                <DialogDescription className="cf-muted tw:wrap-anywhere">
                  {accounts.get(viewed[0])?.email ?? "Email not available"}
                </DialogDescription>
                <p>
                  Account {words(viewed[1][0].account_status).toLowerCase()}.
                  Two-step sign-in {viewed[1][0].mfa_enabled ? "on" : "off"}.
                </p>
                {viewed[1].map((grant) => (
                  <div
                    key={grant.id}
                    className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:border-b tw:pb-3"
                  >
                    <div>
                      <strong>
                        {roleName(grant.role_key)} · {service(grant.scope)}
                      </strong>
                      <p className="cf-muted">
                        {grant.state === "active" && past(grant.expires_at)
                          ? "Expired"
                          : words(grant.state)}
                        {grant.expires_at && (
                          <>
                            {" "}
                            · {past(grant.expires_at) ? "Ended" : "Ends"}{" "}
                            <DateTime value={grant.expires_at} time />
                          </>
                        )}
                      </p>
                    </div>
                    {live(grant) && (
                      <Button
                        variant="outline"
                        onClick={() => startChange(grant)}
                      >
                        Remove access
                      </Button>
                    )}
                  </div>
                ))}
                <div>
                  <span className="cf-muted">Account ID</span>
                  <p className="cf-report-id">{viewed[0]}</p>
                </div>
                <div className="cf-report-actions">
                  <Button variant="outline" onClick={() => setViewing("")}>
                    Close
                  </Button>
                </div>
              </div>
            </DialogPanel>
          )}
        </DialogPortal>
      </Dialog>

      <Dialog
        open={formOpen}
        onOpenChange={(next) => {
          if (busy) return;
          setFormOpen(next);
          if (!next) setCode("");
        }}
      >
        <DialogPortal>
          <DialogOverlay className="cf-report-overlay" />
          <DialogPanel className="cf-report-dialog cf-admin-ui">
            <DialogTitle className="cf-section-title">
              {action === "grant" ? "Give access" : "Remove access"}
            </DialogTitle>
            <DialogDescription className="cf-muted">
              Nothing changes until another admin approves. You both need
              two-step sign-in. A new or reset authenticator has a waiting
              period first.
            </DialogDescription>
            <form
              onSubmit={propose}
              className="cf-report-form"
              aria-busy={busy}
            >
              {formError && (
                <ActionFeedback variant="destructive" title={formError} />
              )}
              <Field
                label="Account email"
                hint={
                  chosenAccount
                    ? [chosenAccount.name, words(chosenAccount.status)]
                        .filter(Boolean)
                        .join(" · ")
                    : "Start typing to find an account."
                }
              >
                <Input
                  required
                  list="platform-access-accounts"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  autoComplete="off"
                />
              </Field>
              <datalist id="platform-access-accounts">
                {data?.accounts?.map((item) => (
                  <option key={item.id} value={item.email}>
                    {item.name ?? ""}
                  </option>
                ))}
              </datalist>
              <Field label="Change">
                <Select
                  value={action}
                  onChange={(e) => setAction(e.target.value)}
                >
                  <option value="grant">Give access</option>
                  <option value="revoke">Remove access</option>
                </Select>
              </Field>
              <Field label="Role">
                <Select
                  value={role}
                  onChange={(e) => {
                    const next = roles.find(
                      (item) => item.key === e.target.value,
                    );
                    setRole(e.target.value);
                    if (next && !next.scopes.includes(scope))
                      setScope(next.scopes[0]);
                  }}
                >
                  {roles.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Service">
                <Select value={scope} onChange={(e) => setScope(e.target.value)}>
                  {(selected?.scopes ?? []).map((value) => (
                    <option key={value} value={value}>
                      {service(value)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Reason">
                <Input
                  required
                  minLength={3}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
              <Field label="Your authenticator code">
                <Input
                  required
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="off"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </Field>
              <div className="cf-report-actions">
                <Button disabled={busy || !roles.length} type="submit">
                  {busy ? "Sending…" : "Ask for approval"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setCode("");
                    setFormOpen(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </DialogPanel>
        </DialogPortal>
      </Dialog>
    </section>
  );
}
