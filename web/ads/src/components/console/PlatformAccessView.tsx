"use client";
import { ActionFeedback } from "@/components/ui/action-feedback";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sessionFetch } from "@/lib/session";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPanel,
  DialogPortal,
  DialogTitle,
  Field,
  Input,
  SearchSelect,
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
import { CodeInput } from "../../../../../shared/ui/code-input/CodeInput";
import { DateTime } from "../../../../../shared/ui/datetime/DateTime";
import styles from "./PlatformAccess.module.css";
/** The page asks for no reason. The server and history still need text, so this is saved. */
const NO_REASON = "No reason asked";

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
  created_at?: string;
  decided_at?: string | null;
  grant_expires_at?: string | null;
  /** Rows with the same group are one request. Older requests have none. */
  group_id?: string | null;
  choices?: Choice[] | null;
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
  proposalValidityMinutes?: number;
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
    group_id?: string | null;
    choices?: Choice[] | null;
  }[];
};
type Choice = "platform_admin" | "manage_access" | "approve_withdrawals";
type Computer = { email: string; state: string; usableFrom: string | null };
/** What the form removes: whole choices, or one older or independent role. */
type Removal = { choices: Choice[] } | { grant: Grant };
const endpoint = "/api/v1/auth/platform-access";
type Authenticator = {
  authenticator?: "ready" | "waiting" | "missing" | "not_allowed";
  readyFrom?: string | null;
};
const SERVICES: Record<string, string> = {
  ads: "Ads",
  auth: "Accounts",
  billing: "Billing",
  auth_finance: "Withdrawal approvals",
};
const service = (scope: string) => SERVICES[scope] ?? scope;
const ADVANCED: { key: Choice; label: string; danger: string }[] = [
  {
    key: "approve_withdrawals",
    label: "Approve withdrawals",
    danger: "Can send money out of CrimFig. It cannot be called back.",
  },
  {
    key: "manage_access",
    label: "Manage admin access",
    danger:
      "Can give and remove admin access, reset authenticators and confirm computers.",
  },
];
const CHOICE_LABELS: Record<Choice, string> = {
  platform_admin: "Platform Admin",
  approve_withdrawals: "Approve withdrawals",
  manage_access: "Manage admin access",
};
const isAdvanced = (choice: Choice) => choice !== "platform_admin";
/** The Advanced powers come first, so a reviewer sees them first. */
const inOrder = (choices: Choice[]) =>
  [...choices].sort((a, b) => Number(isAdvanced(b)) - Number(isAdvanced(a)));
/** One entry for each group, in the order of the list. */
function grouped<T extends { id: string; group_id?: string | null }>(
  list: T[],
  key = (item: T) => item.group_id || item.id,
) {
  return Array.from(
    new Map(list.map((item) => [key(item), item] as const)).values(),
  );
}
const words = (value: string) => {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const past = (value: string | null) =>
  Boolean(value) && new Date(value!).getTime() <= Date.now();
/** " within 3 days", from the limit the backend reports. Empty when it reports none. */
const within = (minutes?: number) => {
  if (!minutes) return "";
  const [size, unit] =
    minutes % 1440 === 0
      ? [minutes / 1440, "day"]
      : minutes % 60 === 0
        ? [minutes / 60, "hour"]
        : [minutes, "minute"];
  return ` within ${size} ${unit}${size === 1 ? "" : "s"}`;
};
const live = (grant: Grant) =>
  grant.state === "active" && !past(grant.expires_at);
const requestState = (proposal: Proposal) =>
  proposal.state === "pending" && past(proposal.expires_at)
    ? "expired"
    : proposal.state;

/** Reads the saved rows back as what was chosen on this page. */
function readAccess(grants: Grant[]) {
  const current = grants.filter(live),
    find = (role: string, scope: string) =>
      current.find((item) => item.role_key === role && item.scope === scope),
    manage = find("super_admin", "auth"),
    parts = [
      find("super_admin", "ads"),
      find("super_admin", "billing"),
      manage ?? find("platform_admin", "auth"),
    ],
    held = parts.filter((item): item is Grant => Boolean(item)),
    dates = held.flatMap((item) => (item.expires_at ? [item.expires_at] : []));
  return {
    platform: !held.length
      ? null
      : held.length === parts.length
        ? ("full" as const)
        : ("part" as const),
    has: held.map((item) => service(item.scope)),
    ends: dates.sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null,
    advanced: {
      manage_access: manage,
      approve_withdrawals: find("super_admin", "auth_finance"),
    } as Partial<Record<Choice, Grant>>,
    /** Approving needs Billing too, so giving the missing part switches on a money power. */
    withdrawalsNext:
      Boolean(find("super_admin", "auth_finance")) &&
      !find("super_admin", "billing"),
    others: current.filter(
      (item) => !["super_admin", "platform_admin"].includes(item.role_key),
    ),
  };
}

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
    [refused, setRefused] = useState(""),
    [message, setMessage] = useState(""),
    [formError, setFormError] = useState(""),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("people"),
    [formOpen, setFormOpen] = useState(false),
    [viewing, setViewing] = useState(""),
    [resets, setResets] = useState(0);
  // The account ID. `found` keeps the details of a searched account that is not in the loaded list.
  const [target, setTarget] = useState(""),
    [found, setFound] = useState<Account>(),
    [role, setRole] = useState("platform_admin"),
    [scope, setScope] = useState("auth"),
    [ticked, setTicked] = useState<Choice[]>([]),
    [endDate, setEndDate] = useState(""),
    [removal, setRemoval] = useState<Removal>(),
    [computers, setComputers] = useState<Computer[] | null>(),
    [code, setCode] = useState(""),
    [reviewCodes, setReviewCodes] = useState<Record<string, string>>({});
  const [mine, setMine] = useState<Authenticator>();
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
  const generation = useRef(0),
    pending = useRef<{ id: string; fingerprint: string } | undefined>(
      undefined,
    ),
    busyRef = useRef(false);
  const load = useCallback(async () => {
    const ticket = ++generation.current;
    try {
      const res = await sessionFetch(endpoint, { cache: "no-store" });
      if (res.status === 403)
        throw Error(
          "You do not have permission to open this page. It needs Manage admin access.",
        );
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
  // Only explains why codes are refused. The server decides, so a failed read changes nothing.
  const loadMine = useCallback(async () => {
    try {
      const res = await sessionFetch(endpoint + "/action-confirmations/status", {
        cache: "no-store",
      });
      const body = await res.json();
      setMine(res.ok ? body.data : undefined);
    } catch {
      setMine(undefined);
    }
  }, []);
  useEffect(() => {
    void load();
    void loadMine();
    return () => {
      generation.current++;
    };
  }, [load, loadMine]);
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
          ? /eligible authenticator code/.test(result.message)
            ? "That code was not accepted. It may be wrong, expired or already used. Wait for the next code in your app and type it in."
            : result.message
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
    void loadMine();
    if (await load()) setMessage("Platform access is up to date.");
    busyRef.current = false;
    setBusy(false);
  }
  const results = useRef(new Map<string, Account>());
  async function findAccounts(search: string, signal: AbortSignal) {
    const res = await sessionFetch(
      endpoint + "/accounts?" + new URLSearchParams({ search }),
      { cache: "no-store", signal },
    );
    const body = await res.json();
    if (!res.ok || body.status !== "success" || !Array.isArray(body.data))
      throw Error("Accounts could not be searched.");
    return (body.data as Account[]).map((item) => {
      results.current.set(item.id, item);
      return {
        value: item.id,
        label: item.name || item.email,
        detail: [item.name && item.email, words(item.status)]
          .filter(Boolean)
          .join(" · "),
      };
    });
  }
  async function propose(e: React.FormEvent) {
    e.preventDefault();
    if (busyRef.current) return;
    if (!target) {
      setFormError("Choose an account from the list.");
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setFormError("Enter the 6 digits from your authenticator app.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFormError("");
    setMessage("");
    const { path, ...details } = request(),
      fingerprint = JSON.stringify(details);
    if (!pending.current || pending.current.fingerprint !== fingerprint)
      pending.current = { id: crypto.randomUUID(), fingerprint };
    try {
      await send(endpoint + path, {
        ...details,
        code,
        requestId: pending.current.id,
      });
      pending.current = undefined;
      setTarget("");
      setFormOpen(false);
      setTab("reviews");
      setError("");
      setMessage(
        `Change requested. Another admin with Manage admin access must review it${within(data?.proposalValidityMinutes)}.`,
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
  /** Platform Admin and its Advanced powers go as one change. Any other role is one saved row, as before. */
  function request() {
    if (removal && "grant" in removal)
      return {
        path: "/proposals",
        targetUserId: target,
        roleKey: removal.grant.role_key,
        scope: removal.grant.scope,
        action: "revoke",
        reason: NO_REASON,
      };
    if (removal)
      return {
        path: "/changes",
        targetUserId: target,
        action: "revoke",
        choices: removal.choices,
      };
    // The access lasts to the end of the chosen day.
    const until = endDate
      ? new Date(endDate + "T23:59:59").toISOString()
      : undefined;
    if (role !== "platform_admin")
      return {
        path: "/proposals",
        targetUserId: target,
        roleKey: role,
        scope,
        action: "grant",
        reason: NO_REASON,
        ...(until && { grantExpiresAt: until }),
      };
    // Someone who is already a Platform Admin only gets the ticked powers, which cannot outlast Platform Admin.
    const adding = targetAccess.platform === "full" && ticks.length > 0,
      ends = until ?? (adding ? targetAccess.ends : null);
    return {
      path: "/changes",
      targetUserId: target,
      action: "grant",
      choices: adding ? ticks : ["platform_admin" as const, ...ticks],
      ...(ends && { grantExpiresAt: new Date(ends).toISOString() }),
    };
  }
  async function decide(proposal: Proposal, decision: "approve" | "reject") {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setRefused("");
    setMessage("");
    try {
      await send(
        endpoint +
          (proposal.group_id
            ? "/changes/" + proposal.group_id
            : "/proposals/" + proposal.id) +
          "/decision", {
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
      setRefused(proposal.id);
      setError(e instanceof Error ? e.message : "Decision was not confirmed");
    } finally {
      setReviewCodes((values) => ({ ...values, [proposal.id]: "" }));
      busyRef.current = false;
      setBusy(false);
    }
  }
  const targetAccess = readAccess(
      (data?.grants ?? []).filter((item) => item.user_id === target),
    ),
    ticks = ticked.filter((choice) => !targetAccess.advanced[choice]),
    // Platform Admin is given as a whole, so its parts are not separate roles here.
    roles = data?.roles ?? [],
    otherRoles = roles.filter(
      (item) => !["super_admin", "platform_admin"].includes(item.key),
    ),
    selected = roles.find((item) => item.key === role),
    roleName = (key: string) =>
      roles.find((item) => item.key === key)?.label ?? words(key),
    who = (id?: string | null) => {
      const account = id ? accounts.get(id) : undefined;
      return account?.name || account?.email || "Unknown account";
    };
  const requests = grouped(data?.requests ?? []),
    open = requests.filter((item) => requestState(item) === "pending"),
    closed = requests.filter((item) => requestState(item) !== "pending"),
    audit = grouped(data?.audit ?? [], (item) =>
      item.group_id ? item.group_id + item.action : item.id,
    ),
    accessName = (item: {
      role_key: string;
      scope: string;
      choices?: Choice[] | null;
    }) =>
      item.choices?.length
        ? inOrder(item.choices)
            .reverse()
            .map((choice) => CHOICE_LABELS[choice])
            .join(" + ")
        : roleName(item.role_key) + " · " + service(item.scope),
    waiting = open.length + resets,
    blocked =
      mine?.authenticator === "waiting" ||
      mine?.authenticator === "missing" ||
      mine?.authenticator === "not_allowed",
    blockedNotice = blocked && (
      <ActionFeedback
        variant="warning"
        title={
          mine?.authenticator === "waiting"
            ? "Your authenticator is too new to approve or ask for changes"
            : "Set up an authenticator app before you change access"
        }
      >
        {mine?.authenticator === "waiting" && (
          <>
            A new or reset authenticator works here 48 hours after setup. Yours
            is ready <DateTime value={mine.readyFrom} time />.
          </>
        )}
      </ActionFeedback>
    ),
    viewed = staff.find(([id]) => id === viewing),
    chosenAccount =
      accounts.get(target) ?? (found?.id === target ? found : undefined);
  function startChange(next: { person?: string; removal?: Removal } = {}) {
    setTarget(next.person ?? "");
    setRemoval(next.removal);
    setRole("platform_admin");
    setTicked([]);
    setEndDate("");
    setFormError("");
    setMessage("");
    setViewing("");
    setFormOpen(true);
  }
  function tick(choice: Choice, on: boolean) {
    setTicked((values) =>
      on ? [...values, choice] : values.filter((value) => value !== choice),
    );
    if (choice === "approve_withdrawals" && on && !computers)
      void loadComputers();
  }
  /** Only a note for the admin, so a failed read blocks nothing. */
  async function loadComputers() {
    setComputers(undefined);
    try {
      const res = await sessionFetch(endpoint + "/approval-computers", {
        cache: "no-store",
      });
      const body = await res.json();
      setComputers(
        res.ok && Array.isArray(body.data?.registered)
          ? body.data.registered
          : null,
      );
    } catch {
      setComputers(null);
    }
  }
  const theirComputers = (computers ?? []).filter(
      (item) => item.state === "registered" && item.email === chosenAccount?.email,
    ),
    tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA"),
    removes = removal
      ? "grant" in removal
        ? accessName(removal.grant)
        : accessName({ role_key: "", scope: "", choices: removal.choices })
      : "",
    viewedAccess = viewed && readAccess(viewed[1]);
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
            See who can manage CrimFig. Every change needs a second admin.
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
      {error && (
        <div id="platform-access-error">
          <ActionFeedback variant="destructive" title={error} />
        </div>
      )}
      {message && <ActionFeedback variant="success" title={message} />}
      {data && blockedNotice}
      {!data && !error && <p role="status">Loading platform access…</p>}
      {data && (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList aria-label="Platform access sections">
            <TabsTrigger value="people">People</TabsTrigger>
            <TabsTrigger value="reviews">
              {waiting ? `Needs review (${waiting})` : "Needs review"}
            </TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          <TabsContent value="people">
            {!staff.length ? (
              <p>No one has staff access yet.</p>
            ) : (
              <Table scrollLabel="People" phoneCards>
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
                    const access = readAccess(grants);
                    return (
                      <TableRow key={id}>
                        <TableCell className={styles.person}>
                          <Person account={accounts.get(id)} />
                        </TableCell>
                        <TableCell>
                          <div className="tw:flex tw:flex-wrap tw:gap-2">
                            {access.platform && (
                              <Badge>
                                {access.platform === "full"
                                  ? "Platform Admin"
                                  : "Platform Admin, incomplete"}
                              </Badge>
                            )}
                            {ADVANCED.filter(
                              ({ key }) => access.advanced[key],
                            ).map(({ key, label }) => (
                              <Badge key={key} variant="warning">
                                {access.platform ? "+ " : ""}
                                {label}
                              </Badge>
                            ))}
                            {access.others.map((grant) => (
                              <Badge key={grant.id} variant="outline">
                                {roleName(grant.role_key)}
                              </Badge>
                            ))}
                          </div>
                          {!grants.some(live) && (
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
                <CardContent className={styles.card}>
                  <h2>Access changes</h2>
                  {!open.length && <p>No access changes need review.</p>}
                  {open.map((proposal) => {
                    const ready = /^\d{6}$/.test(
                      reviewCodes[proposal.id] ?? "",
                    );
                    return (
                      <article
                        key={proposal.id}
                        className={styles.item}
                      >
                        <Person account={accounts.get(proposal.target_user_id)} />
                        <h3>
                          {proposal.action === "grant" ? "Give" : "Remove"}{" "}
                          {accessName(proposal)}
                        </h3>
                        {proposal.action === "grant" &&
                          ADVANCED.filter(({ key }) =>
                            proposal.choices?.includes(key),
                          ).map(({ key, label, danger }) => (
                            <div key={key} className={styles.summary}>
                              <div>
                                <Badge variant="warning">{label}</Badge>
                              </div>
                              <p>{danger}</p>
                            </div>
                          ))}
                        {proposal.action === "grant" &&
                          proposal.choices?.includes("platform_admin") &&
                          !proposal.choices.includes("approve_withdrawals") &&
                          readAccess(
                            data.grants.filter(
                              (item) =>
                                item.user_id === proposal.target_user_id,
                            ),
                          ).withdrawalsNext && (
                            <ActionFeedback
                              variant="warning"
                              title="This also lets them approve withdrawals"
                            >
                              They already have that permission. It starts to
                              work once they have Billing.
                            </ActionFeedback>
                          )}
                        {proposal.action === "revoke" &&
                          proposal.choices?.includes("platform_admin") && (
                            <p>This also removes every Advanced power.</p>
                          )}
                        {proposal.grant_expires_at && (
                          <p>
                            Access ends{" "}
                            <DateTime value={proposal.grant_expires_at} time />.
                          </p>
                        )}
                        {proposal.reason !== NO_REASON && <p>{proposal.reason}</p>}
                        <p>
                          Asked by {who(proposal.requested_by)}. Review by{" "}
                          <DateTime value={proposal.expires_at} time />.
                        </p>
                        {proposal.requested_by === data.actorId ? (
                          <p>
                            A different Platform Admin must review your request.
                          </p>
                        ) : proposal.action === "grant" &&
                          proposal.target_user_id === data.actorId ? (
                          <p>You cannot approve access for yourself.</p>
                        ) : (
                          <>
                            {!accounts.has(proposal.target_user_id) && (
                              <p className="cf-report-id">
                                Account ID: {proposal.target_user_id}
                              </p>
                            )}
                            <Field label="Your authenticator code">
                              <CodeInput
                                disabled={busy}
                                aria-invalid={refused === proposal.id || undefined}
                                aria-describedby={
                                  refused === proposal.id
                                    ? "platform-access-error"
                                    : undefined
                                }
                                value={reviewCodes[proposal.id] ?? ""}
                                onChange={(value) =>
                                  setReviewCodes((values) => ({
                                    ...values,
                                    [proposal.id]: value,
                                  }))
                                }
                              />
                            </Field>
                            <div className="tw:flex tw:flex-wrap tw:gap-2">
                              <Button
                                disabled={busy || blocked || !ready}
                                onClick={() => void decide(proposal, "approve")}
                              >
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                disabled={busy || blocked || !ready}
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
                      <TableHead>When</TableHead>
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
                          {accessName(item)}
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
                        <TableCell data-label="When">
                          <DateTime
                            value={
                              item.decided_at ??
                              item.created_at ??
                              item.expires_at
                            }
                            time
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              <h2>Audit log</h2>
              {!audit.length ? (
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
                    {audit.map((event) => {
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
                            {accessName(event)}
                          </TableCell>
                          <TableCell data-label="By">
                            {by ? who(by) : "Not recorded"}
                          </TableCell>
                          <TableCell data-label="When">
                            <DateTime value={event.created_at} time />
                          </TableCell>
                          <TableCell data-label="Reason">
                            {event.reason === NO_REASON ? "None" : event.reason}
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
            <DialogPanel
            className={"cf-report-dialog cf-admin-ui " + styles.dialog}
          >
              <div className={styles.form}>
                <div className={styles.heading}>
                  <DialogTitle className="cf-section-title tw:wrap-anywhere">
                    {who(viewed[0])}
                  </DialogTitle>
                  <DialogDescription className="cf-muted tw:wrap-anywhere">
                    {accounts.get(viewed[0])?.email ?? "Email not available"}
                  </DialogDescription>
                </div>
                <p>
                  Account {words(viewed[1][0].account_status).toLowerCase()}.
                  Two-step sign-in {viewed[1][0].mfa_enabled ? "on" : "off"}.
                </p>
                {viewedAccess?.platform && (
                  <div className={styles.summary + " " + styles.row}>
                    <div>
                      <strong>
                        {viewedAccess.platform === "full"
                          ? "Platform Admin"
                          : "Platform Admin, incomplete"}
                      </strong>
                      <p className="cf-muted">
                        {viewedAccess.platform === "full"
                          ? "Every normal admin page"
                          : "Has only: " + viewedAccess.has.join(", ")}
                        {viewedAccess.ends && (
                          <>
                            {" "}
                            · Ends <DateTime value={viewedAccess.ends} time />
                          </>
                        )}
                      </p>
                      {viewedAccess.platform === "part" &&
                        viewedAccess.withdrawalsNext && (
                          <p>
                            Completing this also lets them approve withdrawals.
                          </p>
                        )}
                    </div>
                    <div className="tw:flex tw:flex-wrap tw:gap-2">
                      {viewedAccess.platform === "part" && (
                        <Button onClick={() => startChange({ person: viewed[0] })}>
                          Complete access
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        aria-label="Remove Platform Admin"
                        onClick={() =>
                          startChange({
                            person: viewed[0],
                            removal: { choices: ["platform_admin"] },
                          })
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                )}
                {ADVANCED.map(({ key, label }) => {
                  const grant = viewedAccess?.advanced[key];
                  return (
                    grant && (
                      <div
                        key={key}
                        className={styles.summary + " " + styles.row}
                      >
                        <div>
                          <strong>{label}</strong>
                          <p className="cf-muted">
                            Platform Admin Advanced
                            {grant.expires_at && (
                              <>
                                {" "}
                                · Ends <DateTime value={grant.expires_at} time />
                              </>
                            )}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          aria-label={"Remove " + label}
                          onClick={() =>
                            startChange({
                              person: viewed[0],
                              removal: { choices: [key] },
                            })
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    )
                  );
                })}
                {viewedAccess?.others.map((grant) => (
                  <div
                    key={grant.id}
                    className={styles.summary + " " + styles.row}
                  >
                    <div>
                      <strong>{roleName(grant.role_key)}</strong>
                      <p className="cf-muted">
                        {service(grant.scope)}
                        {grant.expires_at && (
                          <>
                            {" "}
                            · Ends <DateTime value={grant.expires_at} time />
                          </>
                        )}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      aria-label={"Remove " + roleName(grant.role_key)}
                      onClick={() =>
                        startChange({ person: viewed[0], removal: { grant } })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ))}
                {!viewed[1].some(live) && (
                  <p>No current access. Past changes are in History.</p>
                )}
                <div>
                  <span className="cf-muted">Account ID</span>
                  <p className="cf-report-id">{viewed[0]}</p>
                </div>
                <div className={styles.actions}>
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
          <DialogPanel
            className={"cf-report-dialog cf-admin-ui " + styles.dialog}
          >
            <div className={styles.heading}>
              <DialogTitle className="cf-section-title">
                {removal ? "Remove access" : "Give access"}
              </DialogTitle>
              <DialogDescription className="cf-muted">
                Another admin must approve this
                {within(data?.proposalValidityMinutes)}. You both need two-step
                sign-in.
              </DialogDescription>
            </div>
            <form
              onSubmit={propose}
              className={styles.form}
              aria-busy={busy}
            >
              {blockedNotice}
              {formError && (
                <div id="platform-access-form-error">
                  <ActionFeedback variant="destructive" title={formError} />
                </div>
              )}
              {removal ? (
                <>
                  <div className={styles.summary}>
                    <Person account={chosenAccount} />
                    {!chosenAccount && (
                      <span className="cf-report-id">{target}</span>
                    )}
                    <span>{removes}</span>
                  </div>
                  {"choices" in removal &&
                    removal.choices.includes("platform_admin") && (
                      <p>
                        This removes every Platform Admin page and every
                        Advanced power.
                        {targetAccess.others.length > 0 &&
                          ` They keep: ${targetAccess.others.map((item) => roleName(item.role_key)).join(", ")}.`}
                      </p>
                    )}
                  {"choices" in removal &&
                    targetAccess.advanced.approve_withdrawals &&
                    removal.choices.some((choice) =>
                      ["platform_admin", "approve_withdrawals"].includes(choice),
                    ) && (
                      <p>
                        If this account runs the paid ad rewards, rewards will
                        stop.
                      </p>
                    )}
                </>
              ) : (
                <>
                  <Field
                    label="Person"
                    hint={
                      chosenAccount
                        ? [chosenAccount.email, words(chosenAccount.status)]
                            .filter(Boolean)
                            .join(" · ")
                        : "Search by name or email."
                    }
                  >
                    <SearchSelect
                      required
                      name="staff-account"
                      placeholder="Search accounts"
                      emptyText="No account matches. Check the spelling."
                      value={target}
                      onSearch={findAccounts}
                      onValueChange={(id) => {
                        setTarget(id);
                        setFound(results.current.get(id));
                      }}
                    />
                  </Field>
                  <Field label="Access">
                    <Select
                      value={role}
                      onChange={(e) => {
                        const next = otherRoles.find(
                          (item) => item.key === e.target.value,
                        );
                        setRole(e.target.value);
                        setTicked([]);
                        if (next) setScope(next.scopes[0]);
                      }}
                    >
                      <option value="platform_admin">Platform Admin</option>
                      {otherRoles.map((item) => (
                        <option key={item.key} value={item.key}>
                          {item.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {role === "platform_admin" ? (
                    <>
                      <div className={styles.summary}>
                        <strong>What this includes</strong>
                        <ul className={styles.list}>
                          <li>Every Ads admin page, and CrimFig&apos;s own funds</li>
                          <li>Billing pages, to see withdrawals but not approve them</li>
                          <li>Support, error monitor and email templates</li>
                        </ul>
                      </div>
                      {targetAccess.withdrawalsNext && (
                        <ActionFeedback
                          variant="warning"
                          title="This also lets them approve withdrawals"
                        />
                      )}
                      <details className={styles.advanced}>
                        <summary>
                          Advanced{ticks.length > 0 && ` (${ticks.length} ticked)`}
                        </summary>
                        <div className={styles.form}>
                          {ADVANCED.map(({ key, label, danger }) => {
                            const has = Boolean(targetAccess.advanced[key]);
                            return (
                              <Checkbox
                                key={key}
                                label={label}
                                hint={has ? "They already have this." : danger}
                                disabled={busy || has}
                                checked={has || ticked.includes(key)}
                                onChange={(e) => tick(key, e.target.checked)}
                              />
                            );
                          })}
                          {ticks.includes("approve_withdrawals") &&
                            chosenAccount && (
                              <p role="status">
                                {computers === undefined ? (
                                  "Checking their registered computers…"
                                ) : computers === null ? (
                                  "Their registered computers could not be checked."
                                ) : theirComputers.length ? (
                                  <>
                                    They already have{" "}
                                    {theirComputers.length === 1
                                      ? "a registered computer"
                                      : `${theirComputers.length} registered computers`}
                                    . Approve only if you know about{" "}
                                    {theirComputers.length === 1 ? "it" : "them"}.
                                  </>
                                ) : (
                                  "They have no registered computer yet. They need one to approve withdrawals."
                                )}
                              </p>
                            )}
                        </div>
                      </details>
                    </>
                  ) : (
                    (selected?.scopes.length ?? 0) > 1 && (
                      <Field label="Service">
                        <Select
                          value={scope}
                          onChange={(e) => setScope(e.target.value)}
                        >
                          {selected?.scopes.map((value) => (
                            <option key={value} value={value}>
                              {service(value)}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    )
                  )}
                  <Field
                    label="End date (optional)"
                    hint={
                      role === "platform_admin"
                        ? "Access ends after this day. Advanced powers never last longer than Platform Admin."
                        : "Access ends after this day."
                    }
                  >
                    <Input
                      type="date"
                      min={tomorrow}
                      disabled={busy}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </Field>
                </>
              )}
              <Field
                label="Your authenticator code"
                hint="The 6 digits showing in your app now. Each code works once."
              >
                <CodeInput
                  required
                  disabled={busy}
                  aria-invalid={(formError && target) ? true : undefined}
                  aria-describedby={
                    formError ? "platform-access-form-error" : undefined
                  }
                  value={code}
                  onChange={setCode}
                />
              </Field>
              <div className={styles.actions}>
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
                <Button
                  disabled={busy || blocked || !roles.length}
                  type="submit"
                >
                  {busy ? "Sending…" : "Ask for approval"}
                </Button>
              </div>
            </form>
          </DialogPanel>
        </DialogPortal>
      </Dialog>
    </section>
  );
}
