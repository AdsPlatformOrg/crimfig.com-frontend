import type { SupportCategory } from './SupportCenter';

/** The campaign, website, ad slot or payment a message is about. The server keeps it only if the person owns it. */
export interface SupportAbout { kind: string; item: string }

/** What people call each item. */
export const aboutText: Record<string, string> = { campaign: 'campaign', website: 'website', slot: 'ad slot', transaction: 'payment or withdrawal' };

const TOPIC: Record<string, SupportCategory> = { campaign: 'campaign_moderation', website: 'technical', slot: 'technical', transaction: 'billing' };
const TOPICS = ['technical', 'billing', 'campaign_moderation', 'account', 'other'];
const ITEM = /^(campaign|website|slot|transaction):[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Reads `?about=campaign:<id>` or `?topic=account`. Anything else is ignored. */
export function aboutFromAddress(search: string): { category: SupportCategory; kind: string; item: string } | null {
  const query = new URLSearchParams(search);
  const item = ITEM.exec(query.get('about') ?? '');
  if (item) return { category: TOPIC[item[1]], kind: item[1], item: item[0] };
  const topic = query.get('topic') ?? '';
  return TOPICS.includes(topic) ? { category: topic as SupportCategory, kind: '', item: '' } : null;
}

const TITLE = 60;
/** The first words of the message, so nobody has to think of a title. */
export function titleFrom(body: string): string {
  const text = body.trim().replace(/\s+/g, ' ');
  const letters = Array.from(text);
  if (letters.length <= TITLE) return text;
  const cut = letters.slice(0, TITLE).join('');
  const space = cut.lastIndexOf(' ');
  return `${space > 20 ? cut.slice(0, space) : cut}…`;
}
