"use client";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { HelpAnswers } from '../help/HelpAnswers';
import { aboutFromAddress, aboutText, titleFrom, type SupportAbout } from './support-about';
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
  sender_name?: string | null;
};

type Ticket = {
  id: string;
  ticket_number: string;
  subject: string;
  category: string;
  status: string;
  created_at: string;
  updated_at: string;
  last_message_at?: string;
  /** False when the customer has not confirmed their email, so nothing can be sent to it. */
  email_updates?: boolean;
  /** The campaign, website, ad slot or payment the message is about. */
  about?: { kind: string; name: string } | null;
  messages?: Message[];
  // Staff only.
  priority?: string;
  assigned_to_staff_id?: string | null;
  assigned_name?: string | null;
  customer_name?: string | null;
  customer_email?: string;
  waiting_since?: string | null;
  audit?: { actor_id: string; actor_name?: string | null; action: string; created_at: string }[];
};
type Draft = { text: string; note: string; internal: boolean };
type Staff = { id: string; name: string };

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
const queues = [
  ['needs_reply', 'Needs a reply'],
  ['mine', 'Mine'],
  ['waiting', 'Replied'],
  ['resolved', 'Solved'],
] as const;
const priorities = ['low', 'medium', 'high', 'urgent'];
const historyText: Record<string, string> = {
  created: 'Wrote to us',
  public_reply: 'Replied',
  reply_and_solved: 'Replied and marked it solved',
  internal_note: 'Added a private note',
  updated: 'Changed the details',
  solved_by_customer: 'Said it is solved',
};
const lastMessage = (t: Ticket) => new Date(t.last_message_at ?? t.updated_at).toLocaleString();
function waitText(since: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 60000));
  const [n, unit] =
    minutes < 60 ? [minutes, 'minute'] : minutes < 2880 ? [Math.floor(minutes / 60), 'hour'] : [Math.floor(minutes / 1440), 'day'];
  return n === 0 ? 'Waiting since just now' : `Waiting ${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** Where a result shows: beside the button or list it belongs to. */
type Place = 'list' | 'new' | 'reply' | 'manage';
const failed: Record<Place, string> = {
  list: 'We could not load the requests. Check your connection and try again.',
  new: 'We could not send your message. What you wrote is still here. Please try again.',
  reply: 'We could not send this. What you wrote is still here. Please try again.',
  manage: 'We could not save the changes. Please try again.',
};
const codeText: Record<string, string> = {
  SUPPORT_LIMIT: 'Confirm your email to send more new messages, or write in one you already have.',
  SUPPORT_CLOSED: 'This request is closed. Please send a new message if you still need help.',
  SUPPORT_NEW_MESSAGE: 'Not sent: the customer has written again. Read the new message, then send.',
  SUPPORT_TAKEN: 'Someone else has taken this request.',
};
function errorText(place: Place, status: number, code = ''): string {
  if (codeText[code]) return codeText[code];
  if (status === 429) return 'You have tried too many times. Wait a minute, then try again.';
  if (status === 403) {
    return 'You do not have access to do this.';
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
  constructor(readonly status: number, readonly code = '') {
    super('Support request failed');
  }
}
const statusOf = (e: unknown) => (e instanceof SupportError ? e.status : 0);
const codeOf = (e: unknown) => (e instanceof SupportError ? e.code : '');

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
  app = 'ads',
  admin = false,
  defaultCategory = 'technical',
  ticketAction,
}: {
  request: Request;
  /** The page address now, from the app's router. It decides which request is open. */
  path: string;
  /** The site this page is on. */
  app?: 'ads' | 'billing' | 'auth';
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

  const [about, setAbout] = useState<SupportAbout | null>(null);
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<SupportCategory>(defaultCategory);
  // Kept for each request, so words written for one person never show under another's.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const [filterCategory, setFilterCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [search, setSearch] = useState('');
  /** The words being searched for now. Typing alone does not search. */
  const [found, setFound] = useState('');
  const [queue, setQueue] = useState<string>('needs_reply');
  const [staff, setStaff] = useState<Staff[]>([]);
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
  // A private note has its own text, so it can never be sent as a reply.
  const draft: Draft = (ticketId && drafts[ticketId]) || { text: '', note: '', internal: false };
  const { internal } = draft;
  const reply = internal ? draft.note : draft.text;
  const setDraft = (change: Partial<Draft>) => {
    if (ticketId) setDrafts((all) => ({ ...all, [ticketId]: { ...draft, ...change } }));
  };
  const statusText = admin ? staffStatus : customerStatus;
  const problem = openProblem && openProblem.id === ticketId ? openProblem.kind : null;
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const shownId = useRef<string | null>(null);

  const base = '/api/v1/auth/support/' + (admin ? 'admin/' : '') + 'tickets';

  const api = useCallback(
    async (path: string, init?: RequestInit) => {
      const res = await request(path, init);
      if (!res.ok) {
        const problem = await res.json().catch(() => null);
        throw new SupportError(res.status, typeof problem?.code === 'string' ? problem.code : '');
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
      const q: Record<string, string> = { offset: String(offset) };
      if (admin) {
        if (priority) q.priority = priority;
        if (filterCategory) q.category = filterCategory;
        if (!found) q.queue = queue;
      }
      // An email address goes in the body, never in the address of the page or request.
      const list = admin && found
        ? await api(base + '/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...q, text: found }),
          })
        : await api(base + '?' + new URLSearchParams(q));
      if (current === generation.current) setTickets(list);
    } catch (e) {
      if (current === generation.current) {
        setTickets([]);
        setError({ place: 'list', text: errorText('list', statusOf(e)) });
      }
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, [api, base, offset, priority, filterCategory, found, queue, admin]);

  useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, [load]);

  useEffect(() => {
    if (!admin) return;
    let active = true;
    // Without the names, staff can still take a request themselves.
    api('/api/v1/auth/support/admin/staff').then((people) => active && setStaff(people), () => {});
    return () => { active = false; };
  }, [admin, api]);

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
      for (const name of ['ticket', 'about', 'topic']) query.delete(name);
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

  // A page with a problem links here with the item, such as `?about=campaign:<id>`, or only the topic.
  useEffect(() => {
    if (admin) return;
    const linked = aboutFromAddress(window.location.search);
    if (!linked) return;
    setCategory(linked.category);
    if (linked.item) setAbout({ kind: linked.kind, item: linked.item });
    // Once the page has its full height, so the form really comes into view.
    const timer = setTimeout(() => {
      formHeading.current?.focus();
      formHeading.current?.scrollIntoView?.();
    }, 0);
    return () => clearTimeout(timer);
  }, [admin]);
  /** Forgets the item, so a refresh or the next message is not about it. */
  const clearAbout = () => {
    setAbout(null);
    const query = new URLSearchParams(window.location.search);
    query.delete('about');
    query.delete('topic');
    window.history.replaceState(null, '', window.location.pathname + (query.size ? '?' + query : ''));
  };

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
      // A request that was just answered may have left this list.
      (Array.from(rows).find((row) => row.dataset.ticket === shownId.current) ?? listHeading.current)?.focus();
      shownId.current = null;
    }
  }, [settled, ticketId]);

  const mutation = async (
    place: Place,
    path: string,
    payload: Record<string, unknown>,
    method: 'POST' | 'PATCH' = 'POST',
    retryKey = method === 'POST',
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
          retryKey ? { ...payload, requestId: key } : payload,
        ),
      });
      keys.current.delete(fingerprint);
      return data;
    } catch (e) {
      setError({ place, text: errorText(place, statusOf(e), codeOf(e)) });
      if (codeOf(e) && ticketId) void open(ticketId);
      return null;
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (body.trim().length < 10) {
      errors.body = 'Tell us what happened in at least 10 characters.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setTimeout(() => summary.current?.focus(), 0);
      return;
    }
    const data = await mutation('new', base, {
      category,
      subject: titleFrom(body),
      body,
      app,
      ...(about ? { about: about.item } : {}),
    });
    if (data) {
      setBody('');
      clearAbout();
      setNotice({
        place: 'new',
        id: data.id,
        text: `Thank you, we have your message. ${
          data.email_updates === false
            ? 'We will look into it. Please come back here to read our reply.'
            : 'We will look into it and email you as soon as we reply.'
        } Your number is ${data.ticket_number}.`,
      });
      window.history.pushState(null, '', address(data.id));
      await load();
    }
  }

  async function sendReply(e: React.SyntheticEvent, solve = false) {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    const data = await mutation('reply', base + '/' + selected.id + '/replies', {
      body: reply,
      ...(admin ? { internal } : {}),
      ...(solve ? { solve, lastSeenMessageId: customerMessages.at(-1)?.id } : {}),
    });
    if (data) {
      setDrafts((all) => ({
        ...all,
        [selected.id]: { ...draft, internal: false, ...(internal ? { note: '' } : { text: '' }) },
      }));
      setNotice({
        place: 'reply',
        id: selected.id,
        text: internal
          ? 'Private note saved.'
          : solve
            ? 'Reply sent and marked solved.'
            : admin
              ? 'Reply sent.'
              : selected.email_updates === false
                ? 'Reply sent. Please come back here to read our answer.'
                : 'Reply sent. We will email you when we reply.',
      });
      await open(selected.id);
      await load();
    }
  }

  async function change(payload: Record<string, unknown>, text: string) {
    if (!selected) return;
    if (await mutation('manage', base + '/' + selected.id, payload, 'PATCH')) {
      setNotice({ place: 'manage', id: selected.id, text });
      await open(selected.id);
      await load();
    }
  }

  async function solved() {
    if (!selected) return;
    if (await mutation('reply', base + '/' + selected.id + '/solved', {}, 'POST', false)) {
      setNotice({ place: 'reply', id: selected.id, text: 'Marked as solved. Write here again if you still need help.' });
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
  const customerMessages = (selected?.messages ?? []).filter((m) => !m.is_staff_reply && !m.is_internal_note);
  const isSolved = !!selected && ['resolved', 'closed'].includes(selected.status);

  /** Help & Support itself, with no message open. */
  const home = !admin && !ticketId;
  const replied = tickets.filter((t) => t.status === 'waiting_on_user');
  const messageForm = (
    <form onSubmit={create} noValidate className={styles.formCard}>
      <h2 ref={formHeading} tabIndex={-1} id="support-message" className={styles.requestHeading}>
        Send us a message
      </h2>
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
      {about && (
        <p className={styles.aboutItem}>
          <span>{`About the ${aboutText[about.kind]} you came from`}</span>
          <button type="button" className={styles.linkButton} disabled={pending} onClick={clearAbout}>
            Remove
          </button>
        </p>
      )}
      {field('body', 'What happened?', body, setBody, 10000, true)}
      <p className={styles.helperText}>{SAFETY}</p>
      {errorAt('new')}
      <button
        disabled={pending}
        type="submit"
        className={styles.primaryButton}
      >
        {pending ? 'Sending...' : 'Send message'}
      </button>
    </form>
  );

  return (
    <section className={ticketId ? `${styles.root} ${styles.oneRequest}` : styles.root} aria-busy={pending}>
      <header className={styles.header}>
        <div>
          <h1>{admin ? 'Support Center' : 'Help & Support'}</h1>
          <p className={styles.subtitle}>
            {admin
              ? 'Reply to customers. They never see private notes.'
              : 'Find an answer, or send us a message.'}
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

      {home && replied.length > 0 && (
        <p className={styles.alertNotice}>
          We replied to you.{' '}
          <a href={listPath + '/' + replied[0].id} onClick={follow(replied[0].id)}>
            {replied[0].subject}
          </a>
          {replied.length > 1 && ` and ${replied.length - 1} more below.`}
        </p>
      )}
      {home && <div className={styles.helpArea}><HelpAnswers messageHref="#support-message" /></div>}

      <div className={styles.layout}>
        {home && <div className={styles.column}>{messageForm}</div>}
        <div ref={list} className={`${styles.column} ${styles.listColumn}`}>
          {admin && (
            <form
              className={styles.filters}
              onSubmit={(e) => {
                e.preventDefault();
                setOffset(0);
                if (search.trim() === found) void load();
                else setFound(search.trim());
              }}
            >
              <label>
                Find by number, full email or title
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  maxLength={255}
                />
              </label>
              <button type="submit" className={styles.primaryButton}>
                Search
              </button>
              <details className={styles.moreFilters}>
                <summary>Topic and priority{filterCategory || priority ? ' (on)' : ''}</summary>
                <label>
                  Topic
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
                        {categoryLabels[s]}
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
                    {priorities.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </details>
            </form>
          )}

          <div className={styles.panel}>
            {admin && !found && (
              <div role="group" aria-label="Show" className={styles.views}>
                {queues.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={queue === key}
                    className={styles.viewButton}
                    onClick={() => {
                      setQueue(key);
                      setOffset(0);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {admin && found && (
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setSearch('');
                  setFound('');
                  setOffset(0);
                }}
              >
                Clear search
              </button>
            )}
            <div className={styles.panelHeader}>
              <h2 ref={listHeading} tabIndex={-1} className={styles.requestHeading}>
                {!admin ? 'Your messages' : found ? 'Search results' : queues.find(([key]) => key === queue)?.[1]}
              </h2>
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
                    ? found || filterCategory || priority
                      ? 'Nothing matches. Check the words, or clear the topic and priority.'
                      : 'Nothing here.'
                    : 'You have no messages yet.'}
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
                        {admin && `${t.customer_name ?? t.customer_email ?? 'No name'} · `}
                        {categoryLabels[t.category] ?? readable(t.category)} ·{' '}
                        {admin && t.waiting_since ? waitText(t.waiting_since) : lastMessage(t)}
                        {admin && t.assigned_to_staff_id && ` · With ${t.assigned_name ?? 'a staff member'}`}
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
        </div>

        {!home && <div className={styles.column}>
          {ticketId && (
            <a href={listPath} className={admin ? `${styles.backLink} ${styles.staffBack}` : styles.backLink} onClick={follow(null)}>
              {admin ? 'Back to requests' : 'Back to Help & Support'}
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
                · Last message:{' '}
                {lastMessage(selected)}
              </p>
              {selected.about && (
                <p className={styles.detailMeta}>
                  {`About the ${aboutText[selected.about.kind] ?? 'item'}${selected.about.name ? `: ${selected.about.name}` : ''}`}
                </p>
              )}
              {admin && (
                <p className={styles.detailMeta}>
                  From {selected.customer_name ?? 'someone with no name saved'} ({selected.customer_email})
                  {selected.waiting_since && ` · ${waitText(selected.waiting_since)}`}
                </p>
              )}
              {admin && selected.email_updates === false && (
                <p className={styles.detailMeta}>
                  This person has not confirmed their email, so we cannot email them. They can read your reply on their Help & Support page.
                </p>
              )}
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
                          ? 'Private note' + (m.sender_name ? ` (${m.sender_name})` : '')
                          : m.is_staff_reply
                            ? 'CrimFig Support' + (admin && m.sender_name ? ` (${m.sender_name})` : '')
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
                  onSubmit={(e) => {
                    e.preventDefault();
                    const now = selected.assigned_to_staff_id ?? '';
                    void change(
                      {
                        // Only what changed, so an older screen does not undo someone else's work.
                        ...(editStatus !== selected.status ? { status: editStatus } : {}),
                        ...(editPriority !== selected.priority ? { priority: editPriority } : {}),
                        ...(assign !== now ? (assign ? { assignedTo: assign } : { unassign: true }) : {}),
                      },
                      'Changes saved.',
                    );
                  }}
                >
                  <h3>Manage request</h3>
                  {!selected.assigned_to_staff_id && (
                    <button
                      type="button"
                      disabled={pending}
                      className={styles.secondaryButton}
                      onClick={() => void change({ take: true }, 'This request is yours.')}
                    >
                      Take this
                    </button>
                  )}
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
                      {priorities.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className={styles.fieldLabel}>Who is helping</span>
                    <select value={assign} onChange={(e) => setAssign(e.target.value)}>
                      <option value="">Nobody yet</option>
                      {assign && !staff.some((person) => person.id === assign) && (
                        <option value={assign}>{selected.assigned_name ?? 'A staff member'}</option>
                      )}
                      {staff.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {errorAt('manage')}
                  {noticeAt('manage')}
                  <button
                    type="submit"
                    disabled={
                      pending ||
                      (editStatus === selected.status &&
                        editPriority === selected.priority &&
                        assign === (selected.assigned_to_staff_id ?? ''))
                    }
                    className={styles.secondaryButton}
                  >
                    Save changes
                  </button>
                </form>
              )}

              {admin || selected.status !== 'closed' ? (
                <form
                  onSubmit={sendReply}
                  className={internal ? `${styles.replyForm} ${styles.noteForm}` : styles.replyForm}
                >
                  {admin && (
                    <div role="group" aria-label="What to write" className={styles.views}>
                      {[false, true].map((note) => (
                        <button
                          key={String(note)}
                          type="button"
                          aria-pressed={internal === note}
                          disabled={pending}
                          className={styles.viewButton}
                          onClick={() => setDraft({ internal: note })}
                        >
                          {note ? 'Private note' : 'Reply'}
                        </button>
                      ))}
                    </div>
                  )}
                  {!admin && isSolved && (
                    <p className={styles.helperText}>This is marked as solved. Still need help? Write here to open it again.</p>
                  )}
                  <label>
                    <span className={styles.fieldLabel}>
                      {internal ? 'Private note, staff only' : admin ? 'Reply to the customer' : 'Your reply'}
                    </span>
                    <textarea
                      value={reply}
                      onChange={(e) => setDraft(internal ? { note: e.target.value } : { text: e.target.value })}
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
                  {admin && !internal && customerMessages.length > 0 && (
                    <button
                      type="button"
                      disabled={pending || !reply.trim()}
                      className={styles.secondaryButton}
                      onClick={(e) => void sendReply(e, true)}
                    >
                      Send and mark solved
                    </button>
                  )}
                  {!admin && !isSolved && (
                    <button
                      type="button"
                      disabled={pending}
                      className={styles.secondaryButton}
                      onClick={() => void solved()}
                    >
                      This is solved
                    </button>
                  )}
                </form>
              ) : (
                <p className={styles.closedNotice}>
                  This request is closed. Still need help?{' '}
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
                        {historyText[a.action] ?? readable(a.action)} · {a.actor_name ?? 'No name'} ·{' '}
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
        </div>}
      </div>
    </section>
  );
}
