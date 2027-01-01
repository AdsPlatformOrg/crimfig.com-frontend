"use client";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import styles from './SupportCenter.module.css';

export const SUPPORT_EMAIL = 'support@crimfig.com';

type Request = (url: string, init?: RequestInit) => Promise<Response>;
export type SupportCategory = 'technical' | 'billing' | 'campaign_moderation' | 'account' | 'other';

type Message = {
  id: string;
  body: string;
  is_staff_reply: boolean;
  is_internal_note: boolean;
  created_at: string;
};

type Ticket = {
  id: string;
  ticket_number: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
  assigned_to_staff_id?: string;
  messages?: Message[];
  audit?: { actor_id: string; action: string; created_at: string }[];
};

const statuses = ['open', 'in_progress', 'waiting_on_user', 'resolved', 'closed'] as const;
const categories: readonly SupportCategory[] = [
  'technical',
  'billing',
  'campaign_moderation',
  'account',
  'other',
];

const categoryLabels: Record<string, string> = {
  technical: 'Ads or websites not working',
  billing: 'Money and payments',
  campaign_moderation: 'Campaign and ad reviews',
  account: 'Account and sign-in',
  other: 'Something else',
};

const customerStatus: Record<string, string> = {
  open: 'Waiting for us',
  in_progress: 'Waiting for us',
  waiting_on_user: 'We replied',
  resolved: 'Solved',
  closed: 'Solved',
};
const staffStatus: Record<string, string> = {
  open: 'New',
  in_progress: 'In progress',
  waiting_on_user: 'Waiting for customer',
  resolved: 'Solved',
  closed: 'Closed',
};
const queueLabels = { new: 'New', assigned: 'Assigned to me', waiting: 'Waiting for customer', resolved: 'Solved' };

/** Where a result shows: beside the button or list it belongs to. */
type Place = 'list' | 'new' | 'reply' | 'manage';
const failed: Record<Place, string> = {
  list: 'We could not load the requests. Check your connection and try again.',
  new: 'We could not send your message. What you wrote is still here. Please try again.',
  reply: 'We could not send this. What you wrote is still here. Please try again.',
  manage: 'We could not save the changes. Please try again.',
};
function errorText(place: Place, status: number): string {
  if (status === 429) return 'You have tried too many times. Wait a minute, then try again.';
  if (status === 403) {
    return place === 'new'
      ? `We could not send your message. If you have not confirmed your email yet, do that first, or write to ${SUPPORT_EMAIL}.`
      : 'You do not have access to do this.';
  }
  if (status === 409 && place !== 'list') return 'This request has changed. Refresh the page, then try again.';
  return failed[place];
}

const TICKET_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const SAFETY = 'Never send passwords, codes or card details.';

type OpenProblem = 'missing' | 'denied' | 'failed';
const problemText: Record<OpenProblem, { title: string; text: string }> = {
  missing: {
    title: 'We could not find this request',
    text: 'The link may be wrong, or the request may belong to another account.',
  },
  denied: {
    title: 'You do not have access to this request',
    text: 'Sign in with the account that can open it, or go back to your requests.',
  },
  failed: {
    title: 'We could not open this request',
    text: 'Check your connection and try again.',
  },
};

class SupportError extends Error {
  constructor(readonly status: number) {
    super('Support request failed');
  }
}
const statusOf = (e: unknown) => (e instanceof SupportError ? e.status : 0);

const readable = (s?: string) => (s ?? '').replaceAll('_', ' ');

function statusBadgeClass(status: string, admin: boolean): string {
  switch (status) {
    case 'resolved':
    case 'closed':
      return styles.badgeSuccess;
    case 'waiting_on_user':
      return styles.badgeWarning;
    case 'in_progress':
      return admin ? styles.badgeInfo : styles.badgeOpen;
    default:
      return styles.badgeOpen;
  }
}

export function SupportCenter({
  request,
  path,
  admin = false,
  defaultCategory = 'technical',
  ticketAction,
}: {
  request: Request;
  /** The page address now, from the app's router. It decides which request is open. */
  path: string;
  admin?: boolean;
  defaultCategory?: SupportCategory;
  /** One more staff action on the open ticket, supplied by the app. */
  ticketAction?: (ticket: { id: string; created_at: string }) => React.ReactNode;
}) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [opened, setOpened] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ place: Place; text: string } | null>(null);
  const [notice, setNotice] = useState<{ place: Place; id: string; text: string } | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [openProblem, setOpenProblem] = useState<{ id: string; kind: OpenProblem } | null>(null);
  const [linkStatus, setLinkStatus] = useState('');

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<SupportCategory>(defaultCategory);
  // Kept for each request, so words written for one person never show under another's.
  const [drafts, setDrafts] = useState<Record<string, { text: string; internal: boolean }>>({});

  const [filterCategory, setFilterCategory] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [search, setSearch] = useState('');
  const [queue, setQueue] = useState('');
  const [offset, setOffset] = useState(0);

  const [assign, setAssign] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editPriority, setEditPriority] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const summary = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const keys = useRef(new Map<string, string>());
  const generation = useRef(0);

  const listPath = admin ? '/admin/support' : '/support';
  const ticketId = path.startsWith(listPath + '/')
    ? path.slice(listPath.length + 1).replace(/\/+$/, '').toLowerCase() || null
    : null;
  // Only what belongs to the address shows, so one request never appears under another's link.
  const selected = opened && opened.id === ticketId ? opened : null;
  const { text: reply, internal } = (ticketId && drafts[ticketId]) || { text: '', internal: false };
  const setDraft = (change: Partial<{ text: string; internal: boolean }>) => {
    if (ticketId) setDrafts((all) => ({ ...all, [ticketId]: { text: reply, internal, ...change } }));
  };
  const statusText = admin ? staffStatus : customerStatus;
  const problem = openProblem && openProblem.id === ticketId ? openProblem.kind : null;
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const shownId = useRef<string | null>(null);

  const base = '/api/v1/auth/support/' + (admin ? 'admin/' : '') + 'tickets';

  const api = useCallback(
    async (path: string, init?: RequestInit) => {
      const res = await request(path, init);
      if (!res.ok) {
        throw new SupportError(res.status);
      }
      return (await res.json()).data;
    },
    [request],
  );

  const load = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);
    setError((now) => (now?.place === 'list' ? null : now));
    try {
      const q = new URLSearchParams({ offset: String(offset) });
      if (admin) {
        if (status) q.set('status', status);
        if (priority) q.set('priority', priority);
        if (filterCategory) q.set('category', filterCategory);
        if (search) q.set('search', search);
        if (queue) q.set('queue', queue);
      }
      const list = await api(base + '?' + q);
      if (current === generation.current) setTickets(list);
    } catch (e) {
      if (current === generation.current) {
        setTickets([]);
        setError({ place: 'list', text: errorText('list', statusOf(e)) });
      }
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, [api, base, offset, status, priority, filterCategory, search, queue, admin]);

  useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, [load]);

  const openRequest = useRef(0);
  useEffect(() => () => { openRequest.current++; }, []);
  const open = useCallback(
    async (id: string) => {
      const current = ++openRequest.current;
      setOpenProblem(null);
      try {
        const ticket = await api(base + '/' + id);
        if (current !== openRequest.current) return;
        setOpened(ticket);
        setEditStatus(ticket.status);
        setEditPriority(ticket.priority);
        setAssign(ticket.assigned_to_staff_id || '');
        if (admin && Array.isArray(ticket.messages)) {
          const messageIds = (ticket.messages as NonNullable<Ticket['messages']>)
            .filter(message => !message.is_staff_reply && !message.is_internal_note)
            .map(message => message.id);
          if (messageIds.length) {
            void (async () => {
              for (let start = 0; start < messageIds.length; start += 500) {
                await api(base + '/' + id + '/read', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ messageIds: messageIds.slice(start, start + 500) }),
                });
              }
              window.dispatchEvent(new window.Event('crimfig:support-read'));
            })().catch(() => {});
          }
        }
      } catch (e) {
        if (current !== openRequest.current) return;
        const code = statusOf(e);
        setOpened(null);
        setOpenProblem({ id, kind: code === 404 || code === 400 ? 'missing' : code === 403 ? 'denied' : 'failed' });
      }
    },
    [admin, api, base],
  );

  // Keeps the rest of the address, such as the Ads workspace, and drops the old `?ticket=`.
  const address = useCallback(
    (id: string | null) => {
      const query = new URLSearchParams(window.location.search);
      query.delete('ticket');
      return listPath + (id ? '/' + id : '') + (query.size ? '?' + query : '');
    },
    [listPath],
  );
  const show = (id: string | null) => {
    if (id === ticketId) return;
    setNotice(null);
    setError((now) => (now?.place === 'list' ? now : null));
    window.history.pushState(null, '', address(id));
  };
  const follow = (id: string | null) => (e: React.MouseEvent) => {
    // A new tab or window opens the link itself.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    show(id);
  };

  // Emails sent before requests had their own address use `?ticket=`.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('ticket');
    if (ticketId || !id || !TICKET_ID.test(id)) return;
    // The router starts watching the address just after the first render.
    const timer = setTimeout(() => window.history.replaceState(null, '', address(id)), 0);
    return () => clearTimeout(timer);
  }, [address, ticketId]);

  useEffect(() => {
    openRequest.current++;
    setOpened(null);
    setOpenProblem(null);
    setLinkStatus('');
    if (!ticketId) return;
    if (TICKET_ID.test(ticketId)) void open(ticketId);
    else setOpenProblem({ id: ticketId, kind: 'missing' });
  }, [open, ticketId]);

  // Move to the request once it shows, and back to its row in the list after that.
  const settled = !!selected || !!problem;
  useEffect(() => {
    if (ticketId && settled && shownId.current !== ticketId) {
      shownId.current = ticketId;
      heading.current?.focus();
    } else if (!ticketId && shownId.current) {
      const rows = list.current?.querySelectorAll<HTMLElement>('a[data-ticket]') ?? [];
      Array.from(rows).find((row) => row.dataset.ticket === shownId.current)?.focus();
      shownId.current = null;
    }
  }, [settled, ticketId]);

  const mutation = async (
    place: Place,
    path: string,
    payload: Record<string, unknown>,
    method = 'POST',
  ) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    setNotice(null);
    const fingerprint = path + JSON.stringify(payload);
    let key = keys.current.get(fingerprint);
    if (!key) {
      key = crypto.randomUUID();
      keys.current.set(fingerprint, key);
    }
    try {
      const data = await api(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          method === 'PATCH' ? payload : { ...payload, requestId: key },
        ),
      });
      keys.current.delete(fingerprint);
      return data;
    } catch (e) {
      setError({ place, text: errorText(place, statusOf(e)) });
      return null;
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (subject.trim().length < 3) {
      errors.subject = 'Write a short title of at least 3 characters.';
    }
    if (body.trim().length < 10) {
      errors.body = 'Tell us what happened in at least 10 characters.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setTimeout(() => summary.current?.focus(), 0);
      return;
    }
    const data = await mutation('new', base, { category, subject, body });
    if (data) {
      setSubject('');
      setBody('');
      setNotice({
        place: 'new',
        id: data.id,
        text: `Thank you, we have your message. We will look into it and email you as soon as we reply. Your number is ${data.ticket_number}.`,
      });
      window.history.pushState(null, '', address(data.id));
      await load();
    }
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    const data = await mutation('reply', base + '/' + selected.id + '/replies', {
      body: reply,
      ...(admin ? { internal } : {}),
    });
    if (data) {
      setDrafts((all) => ({ ...all, [selected.id]: { text: '', internal } }));
      setNotice({
        place: 'reply',
        id: selected.id,
        text: internal ? 'Private note saved.' : admin ? 'Reply sent.' : 'Reply sent. We will email you when we reply.',
      });
      await open(selected.id);
      await load();
    }
  }

  async function copySupportEmail() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(SUPPORT_EMAIL);
      }
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      setCopiedEmail(false);
    }
  }

  async function copyLink(id: string) {
    try {
      await navigator.clipboard.writeText(window.location.origin + listPath + '/' + id);
      setLinkStatus('Link copied');
    } catch {
      setLinkStatus('Could not copy. Copy the address from your browser.');
    }
  }

  const field = (
    name: string,
    label: string,
    value: string,
    onChange: (s: string) => void,
    max: number,
    multiline = false,
  ) => {
    const props = {
      id: 'support-' + name,
      value,
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => onChange(e.target.value),
      maxLength: max,
      required: true,
      'aria-invalid': !!fieldErrors[name],
      'aria-describedby': fieldErrors[name]
        ? 'support-error-' + name
        : undefined,
      disabled: pending,
    };
    return (
      <label>
        <span className={styles.fieldLabel}>{label}</span>
        {multiline ? <textarea {...props} rows={5} /> : <input {...props} />}
        {fieldErrors[name] && (
          <span id={'support-error-' + name} className={styles.fieldError}>
            {fieldErrors[name]}
          </span>
        )}
      </label>
    );
  };

  const errorAt = (place: Place) =>
    error?.place === place && (
      <div role="alert" className={styles.alertError}>
        <p>{error.text}</p>
        {place === 'list' && (
          <button type="button" className={styles.secondaryButton} onClick={() => void load()}>
            Try again
          </button>
        )}
      </div>
    );
  const noticeAt = (...places: Place[]) =>
    notice && notice.id === ticketId && places.includes(notice.place) && (
      <p role="status" className={styles.alertNotice}>
        {notice.text}
      </p>
    );
  const listFailed = error?.place === 'list';

  return (
    <section className={ticketId ? `${styles.root} ${styles.oneRequest}` : styles.root} aria-busy={pending}>
      <header className={styles.header}>
        <div>
          <h1>{admin ? 'Support Center' : 'Help & Support'}</h1>
          <p className={styles.subtitle}>
            {admin
              ? 'Reply to customers. They never see private notes.'
              : 'Send us a message and read our replies here.'}
          </p>
        </div>
        <div className={styles.contactCard}>
          <div className={styles.contactMeta}>
            <span className={styles.contactLabel}>
              {admin ? 'Support email' : 'Or email us'}
            </span>
            <a href={`mailto:${SUPPORT_EMAIL}`} className={styles.contactEmail}>
              {SUPPORT_EMAIL}
            </a>
          </div>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => void copySupportEmail()}
            aria-label="Copy support email address"
          >
            {copiedEmail ? 'Copied' : 'Copy email'}
          </button>
        </div>
      </header>

      <div className={styles.layout}>
        <div ref={list} className={`${styles.column} ${styles.listColumn}`}>
          {admin && (
            <form
              className={styles.filters}
              onSubmit={(e) => {
                e.preventDefault();
                setOffset(0);
                void load();
              }}
            >
              <label>
                Ticket number
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="#01"
                  maxLength={40}
                />
              </label>
              <label>
                Queue
                <select
                  value={queue}
                  onChange={(e) => {
                    setQueue(e.target.value);
                    setOffset(0);
                  }}
                >
                  <option value="">All</option>
                  {Object.entries(queueLabels).map(([s, label]) => (
                    <option key={s} value={s}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setOffset(0);
                  }}
                >
                  <option value="">All</option>
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {staffStatus[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select
                  value={filterCategory}
                  onChange={(e) => {
                    setFilterCategory(e.target.value);
                    setOffset(0);
                  }}
                >
                  <option value="">All</option>
                  {categories.map((s) => (
                    <option key={s} value={s}>
                      {categoryLabels[s] ?? readable(s)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Priority
                <select
                  value={priority}
                  onChange={(e) => {
                    setPriority(e.target.value);
                    setOffset(0);
                  }}
                >
                  <option value="">All</option>
                  {['low', 'medium', 'high', 'urgent'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className={styles.primaryButton}>
                Search
              </button>
            </form>
          )}

          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2>{admin ? 'Requests' : 'My requests'}</h2>
              <span className={styles.countMeta}>
                {loading || listFailed ? '' : `${tickets.length} shown`}
              </span>
            </div>

            {errorAt('list')}
            {loading ? (
              <p role="status" className={styles.mutedText}>
                Loading requests...
              </p>
            ) : listFailed ? null : tickets.length === 0 ? (
              <p className={styles.emptyState}>
                {offset > 0
                  ? 'There are no more requests.'
                  : admin
                    ? 'No requests match these filters.'
                    : 'You have no requests yet. Write to us below.'}
              </p>
            ) : (
              <ul className={styles.list}>
                {tickets.map((t) => (
                  <li key={t.id}>
                    <a
                      href={listPath + '/' + t.id}
                      data-ticket={t.id}
                      aria-current={ticketId === t.id ? 'page' : undefined}
                      className={
                        ticketId === t.id
                          ? `${styles.ticketLink} ${styles.ticketLinkActive}`
                          : styles.ticketLink
                      }
                      onClick={follow(t.id)}
                    >
                      <div className={styles.ticketTop}>
                        <strong className={styles.ticketTitle}>
                          <span className={styles.ticketRef}>
                            {t.ticket_number}
                          </span>{' '}
                          {t.subject}
                        </strong>
                        <span
                          className={`${styles.badge} ${statusBadgeClass(t.status, admin)}`}
                        >
                          {statusText[t.status] ?? readable(t.status)}
                        </span>
                      </div>
                      <span className={styles.ticketMeta}>
                        {categoryLabels[t.category] ?? readable(t.category)} ·{' '}
                        {new Date(t.updated_at).toLocaleString()}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}

            {(offset > 0 || tickets.length === 50) && (
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  disabled={offset === 0 || loading}
                  onClick={() => setOffset((n) => Math.max(0, n - 50))}
                >
                  Previous
                </button>
                <span className={styles.mutedText}>Page {offset / 50 + 1}</span>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  disabled={tickets.length < 50 || loading}
                  onClick={() => setOffset((n) => n + 50)}
                >
                  Next
                </button>
              </div>
            )}
          </div>

          {!admin && (
            <form onSubmit={create} noValidate className={styles.formCard}>
              <h2>New request</h2>
              {Object.keys(fieldErrors).length > 0 && (
                <div
                  ref={summary}
                  tabIndex={-1}
                  role="alert"
                  className={styles.alertError}
                >
                  {Object.entries(fieldErrors).map(([key, message]) => (
                    <p key={key}>
                      <a href={'#support-' + key}>{message}</a>
                    </p>
                  ))}
                </div>
              )}
              <label>
                <span className={styles.fieldLabel}>What do you need help with?</span>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as SupportCategory)
                  }
                  disabled={pending}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {categoryLabels[c] ?? readable(c)}
                    </option>
                  ))}
                </select>
              </label>
              {field('subject', 'Short title', subject, setSubject, 200)}
              {field('body', 'What happened?', body, setBody, 10000, true)}
              <p className={styles.helperText}>{SAFETY} We will email you when we reply.</p>
              {errorAt('new')}
              <button
                disabled={pending}
                type="submit"
                className={styles.primaryButton}
              >
                {pending ? 'Sending...' : 'Send message'}
              </button>
            </form>
          )}
        </div>

        <div className={styles.column}>
          {ticketId && (
            <a href={listPath} className={styles.backLink} onClick={follow(null)}>
              {admin ? 'Back to requests' : 'Back to my requests'}
            </a>
          )}
          {!selected && noticeAt('new', 'reply', 'manage')}
          {selected ? (
            <article className={styles.detailCard}>
              <div className={styles.detailHeader}>
                <h2 ref={heading} tabIndex={-1} className={styles.requestHeading}>
                  <span className={styles.ticketRef}>
                    {selected.ticket_number}
                  </span>{' '}
                  {selected.subject}
                </h2>
                <span
                  className={`${styles.badge} ${statusBadgeClass(selected.status, admin)}`}
                >
                  {statusText[selected.status] ?? readable(selected.status)}
                </span>
              </div>
              {noticeAt('new')}
              <p className={styles.detailMeta}>
                {categoryLabels[selected.category] ??
                  readable(selected.category)}{' '}
                · Last update:{' '}
                {new Date(selected.updated_at).toLocaleString()}
              </p>
              <div className={styles.linkRow}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => void copyLink(selected.id)}
                >
                  Copy link
                </button>
                <span role="status" className={styles.mutedText}>
                  {linkStatus}
                </span>
              </div>

              <ol className={styles.thread}>
                {selected.messages?.map((m) => (
                  <li
                    key={m.id}
                    className={
                      m.is_internal_note
                        ? styles.note
                        : m.is_staff_reply
                          ? styles.staffMessage
                          : styles.message
                    }
                  >
                    <div className={styles.messageHeader}>
                      <strong>
                        {m.is_internal_note
                          ? 'Private note'
                          : m.is_staff_reply
                            ? 'CrimFig Support'
                            : admin
                              ? 'Customer'
                              : 'You'}
                      </strong>
                      <time dateTime={m.created_at}>
                        {new Date(m.created_at).toLocaleString()}
                      </time>
                    </div>
                    <p>{m.body}</p>
                  </li>
                ))}
              </ol>

              {admin && (
                <form
                  className={styles.manageForm}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const data = await mutation(
                      'manage',
                      base + '/' + selected.id,
                      {
                        status: editStatus,
                        priority: editPriority,
                        ...(assign ? { assignedTo: assign } : { unassign: true }),
                      },
                      'PATCH',
                    );
                    if (data) {
                      setNotice({ place: 'manage', id: selected.id, text: 'Changes saved.' });
                      await open(selected.id);
                      await load();
                    }
                  }}
                >
                  <h3>Manage request</h3>
                  <label>
                    <span className={styles.fieldLabel}>Status</span>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                    >
                      {statuses.map((s) => (
                        <option value={s} key={s}>
                          {staffStatus[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className={styles.fieldLabel}>Priority</span>
                    <select
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value)}
                    >
                      {['low', 'medium', 'high', 'urgent'].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className={styles.fieldLabel}>
                      Assigned staff UUID (blank to unassign)
                    </span>
                    <input
                      value={assign}
                      onChange={(e) => setAssign(e.target.value)}
                    />
                  </label>
                  {errorAt('manage')}
                  {noticeAt('manage')}
                  <button
                    type="submit"
                    disabled={pending}
                    className={styles.secondaryButton}
                  >
                    Save changes
                  </button>
                </form>
              )}

              {admin || !['resolved', 'closed'].includes(selected.status) ? (
                <form onSubmit={sendReply} className={styles.replyForm}>
                  {admin && (
                    <label>
                      <span className={styles.fieldLabel}>
                        Who can see this
                      </span>
                      <select
                        value={internal ? 'internal' : 'public'}
                        onChange={(e) =>
                          setDraft({ internal: e.target.value === 'internal' })
                        }
                      >
                        <option value="public">
                          Reply to the customer
                        </option>
                        <option value="internal">
                          Private note, staff only
                        </option>
                      </select>
                    </label>
                  )}
                  <label>
                    <span className={styles.fieldLabel}>
                      {internal ? 'Private note' : 'Your reply'}
                    </span>
                    <textarea
                      value={reply}
                      onChange={(e) => setDraft({ text: e.target.value })}
                      maxLength={10000}
                      required
                      rows={5}
                      disabled={pending}
                    />
                  </label>
                  {!admin && <p className={styles.helperText}>{SAFETY}</p>}
                  {errorAt('reply')}
                  {noticeAt('reply')}
                  <button
                    type="submit"
                    disabled={pending || !reply.trim()}
                    className={styles.primaryButton}
                  >
                    {pending
                      ? 'Sending...'
                      : internal
                        ? 'Save private note'
                        : 'Send reply'}
                  </button>
                </form>
              ) : (
                <p className={styles.closedNotice}>
                  This request is solved. Still need help?{' '}
                  <a href={listPath} onClick={follow(null)}>Send a new message</a> or email{' '}
                  <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
                </p>
              )}

              {admin && ticketAction?.(selected)}

              {admin && (
                <details className={styles.auditDetails}>
                  <summary>History</summary>
                  <ul>
                    {selected.audit?.map((a, i) => (
                      <li key={i}>
                        {a.action} · {a.actor_id} ·{' '}
                        {new Date(a.created_at).toLocaleString()}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </article>
          ) : problem ? (
            <div className={styles.detailPlaceholder}>
              <h2 ref={heading} tabIndex={-1} className={styles.requestHeading}>
                {problemText[problem].title}
              </h2>
              <p className={styles.mutedText}>{problemText[problem].text}</p>
              {problem === 'failed' && ticketId && (
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => void open(ticketId)}
                >
                  Try again
                </button>
              )}
            </div>
          ) : ticketId ? (
            <div className={styles.detailPlaceholder}>
              <p role="status" className={styles.mutedText}>
                Opening request...
              </p>
            </div>
          ) : (
            <div className={styles.detailPlaceholder}>
              <h2>Conversation</h2>
              <p className={styles.mutedText}>
                Choose a request to read it and reply.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
