/** Every help answer, for the Help page and its search on all three sites (PLAN-0228). Keep each one short, with only what the reader needs. */
export type HelpTopic = 'campaigns' | 'websites' | 'money' | 'account';

export interface HelpAnswer {
  id: string;
  topic: HelpTopic;
  question: string;
  answer: string;
  /** The page where the reader can do it. */
  link?: { label: string; app: 'ads' | 'billing' | 'auth'; path: string };
  /** Other words people may type for it. */
  words?: string;
  /** Shown before a topic is chosen. */
  common?: boolean;
}

export const HELP_TOPICS: readonly { id: HelpTopic; label: string }[] = [
  { id: 'campaigns', label: 'Campaigns' },
  { id: 'websites', label: 'Websites' },
  { id: 'money', label: 'Money' },
  { id: 'account', label: 'Account' },
];

export const HELP_ANSWERS: readonly HelpAnswer[] = [
  {
    id: 'start-advertising', topic: 'campaigns', question: 'How do I advertise on CrimFig?', words: 'begin create new campaign ad advert promote',
    answer: 'Create an account and confirm your email. Then make your campaign, add money and send it to us for review.',
    link: { label: 'See every step, with pictures', app: 'ads', path: '/how-to-use' },
  },
  {
    id: 'campaign-not-showing', topic: 'campaigns', question: 'Why is my campaign not showing?', common: true, words: 'ad ads advert live running views pending review',
    answer: 'We review every campaign first, usually within 1 business day. Open your campaign to see what is happening and what to do next.',
    link: { label: 'Open my campaigns', app: 'ads', path: '/campaigns' },
  },
  {
    id: 'campaign-not-approved', topic: 'campaigns', question: 'My campaign was not approved. What now?', words: 'rejected declined refused resubmit fix',
    answer: 'Open the campaign to read the reason. Choose “Fix and resubmit”, make the changes and send it again.',
    link: { label: 'Open my campaigns', app: 'ads', path: '/campaigns' },
  },
  {
    id: 'smallest-budget', topic: 'campaigns', question: 'What is the smallest budget?', words: 'minimum price cost cheap amount',
    answer: '$5 for each campaign.',
  },
  {
    id: 'how-ads-are-charged', topic: 'campaigns', question: 'How do I pay for my ads?', words: 'cpm cpc price cost charge views clicks impressions',
    answer: 'You choose. Pay for every 1,000 valid views (CPM) or for each valid click (CPC).',
  },
  {
    id: 'invalid-clicks', topic: 'campaigns', question: 'Do I pay for fake clicks?', words: 'invalid bots fraud traffic',
    answer: 'No. We check views and clicks, and you do not pay for invalid ones.',
  },
  {
    id: 'earn-from-website', topic: 'websites', question: 'How do I earn from my website?', common: true, words: 'publisher start make money blog site join',
    answer: 'Add your website, prove it is yours and ask for approval. Then create an ad slot and add its code to your website.',
    link: { label: 'See every step, with pictures', app: 'ads', path: '/how-to-use#publishers' },
  },
  {
    id: 'website-not-approved', topic: 'websites', question: 'My website was not approved. What now?', words: 'rejected declined refused site domain',
    answer: 'Open your website to read the reason. Fix it, then ask for approval again.',
    link: { label: 'Open my websites', app: 'ads', path: '/publisher/websites' },
  },
  {
    id: 'slot-not-showing', topic: 'websites', question: 'Why is no ad showing on my website?', words: 'slot empty blank code installation space ads',
    answer: 'Open the page with your ad code, then press “Check installation” on your ad slot. Paid ads show only after we approve your website.',
    link: { label: 'Open my ad slots', app: 'ads', path: '/publisher/slots' },
  },
  {
    id: 'how-much-can-i-earn', topic: 'websites', question: 'How much can I earn?', words: 'earnings income revenue pay rate',
    answer: 'It depends on your valid views and clicks, and on what each campaign pays. Never click your own ads or ask others to.',
  },
  {
    id: 'adstation', topic: 'websites', question: 'Can I sell ad space to my own sponsors?', words: 'adstation direct deals sponsor',
    answer: 'Yes, with AdStation. Your sponsors’ ads and CrimFig ads can share one ad slot, so you add the code only once.',
    link: { label: 'Open AdStation', app: 'ads', path: '/publisher/adstation' },
  },
  {
    id: 'add-money', topic: 'money', question: 'How do I add money?', words: 'fund wallet deposit pay top up naira card transfer rate',
    answer: 'Confirm your email first. Then choose “Fund Wallet” and an amount in US dollars. You pay in naira, and you see the total before you pay.',
    link: { label: 'Open my wallet', app: 'billing', path: '/dashboard' },
  },
  {
    id: 'payment-not-arrived', topic: 'money', question: 'I paid, but the money is not in my wallet', common: true, words: 'payment missing pending arrive deposit fund debited',
    answer: 'Do not pay again yet. Open Transactions and choose “Check payment”. If it still does not arrive, send us a message from there.',
    link: { label: 'Open my transactions', app: 'billing', path: '/transactions' },
  },
  {
    id: 'withdraw-earnings', topic: 'money', question: 'When can I withdraw my earnings?', common: true, words: 'withdrawal payout bank cash out 72 hours pending available',
    answer: 'Usually 72 hours after you earn them, once our checks are done. Confirm your email and add your bank account first.',
    link: { label: 'Open my payouts', app: 'billing', path: '/payouts' },
  },
  {
    id: 'smallest-withdrawal', topic: 'money', question: 'What is the smallest withdrawal?', words: 'minimum payout withdraw amount',
    answer: '$5.',
  },
  {
    id: 'withdrawal-not-arrived', topic: 'money', question: 'My withdrawal has not arrived', words: 'payout bank missing late delayed waiting approval status',
    answer: 'We check every withdrawal before we send it. Open Payouts to see where yours is.',
    link: { label: 'Open my payouts', app: 'billing', path: '/payouts' },
  },
  {
    id: 'withdraw-added-money', topic: 'money', question: 'Can I withdraw money I added?', words: 'deposit unspent unused back 7 days foreign card',
    answer: 'Yes, what you did not spend, after 7 days. Money from a card outside Nigeria can only go back to that card, in naira, less the card fee.',
  },
  {
    id: 'which-rate', topic: 'money', question: 'Which naira rate do you use?', words: 'exchange dollar conversion currency usd ngn',
    answer: 'The CrimFig rate. You see it before you pay or withdraw. The rate for withdrawals is a little lower than the rate for payments.',
  },
  {
    id: 'refund', topic: 'money', question: 'How do I ask for a refund?', words: 'money back return',
    answer: 'Send us a message. It can take up to 30 days. Approved refunds go to your CrimFig wallet.',
  },
  {
    id: 'forgot-password', topic: 'account', question: 'I forgot my password', common: true, words: 'reset sign in log in login cannot access recover locked',
    answer: 'Ask for a reset link by email. Open the link and choose a new password.',
    link: { label: 'Get a reset link', app: 'auth', path: '/forgot-password' },
  },
  {
    id: 'email-not-arrived', topic: 'account', question: 'Your email did not arrive', words: 'confirm verify verification code link spam missing sign in',
    answer: 'Look in your spam folder and check the address you typed. Then ask for a new email.',
  },
  {
    id: 'authenticator', topic: 'account', question: 'I cannot use my authenticator app', words: '2fa two factor code lost phone backup sign in login',
    answer: 'On the page that asks for the code, choose “I can’t use my authenticator app”. Use a backup code, or ask for a reset.',
  },
  {
    id: 'one-account', topic: 'account', question: 'Do I need more than one account?', words: 'separate login billing ads publisher advertiser both',
    answer: 'No. One account works for advertising, earning and billing.',
  },
  {
    id: 'someone-else', topic: 'account', question: 'I think someone else used my account', words: 'hacked stolen security device unknown sign out',
    answer: 'Change your password, then sign out any device you do not know. Send us a message if anything is still wrong.',
    link: { label: 'See my devices', app: 'auth', path: '/sessions' },
  },
  {
    id: 'personal-details', topic: 'account', question: 'Do you sell my personal details?', words: 'privacy data share information',
    answer: 'No.',
    link: { label: 'Read our privacy policy', app: 'ads', path: '/privacy' },
  },
  {
    id: 'delete-account', topic: 'account', question: 'How do I delete my account?', words: 'close remove leave',
    answer: 'Withdraw your money first, then send us a message. It can take up to 30 days.',
    link: { label: 'Read about deleting your account', app: 'auth', path: '/data-deletion' },
  },
];

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, '').toLowerCase().split(/[^\p{L}\p{N}$]+/u).filter(Boolean);
/** Words that say nothing about the question. */
const SMALL = new Set(plain('a an and are at be can cannot cant did do does dont for from has have help how i if in is it its me my not of on or please still that the this to was we what when where which why will with you your yet'));
const alike = (word: string, typed: string) => word.startsWith(typed) || (word.length > 3 && typed.startsWith(word));

/** Answers for the words typed, best first. Runs on the device, so nothing typed is sent anywhere. */
export function findAnswers(query: string, answers: readonly HelpAnswer[] = HELP_ANSWERS): HelpAnswer[] {
  const all = plain(query), useful = all.filter(word => !SMALL.has(word));
  const typed = useful.length ? useful : all;
  if (!typed.length) return [];
  return answers
    .map(item => {
      const title = plain(item.question), rest = plain(`${item.answer} ${item.words ?? ''} ${item.topic}`);
      const points = typed.map(part => title.some(word => alike(word, part)) ? 3 : rest.some(word => alike(word, part)) ? 2 : 0);
      return { item, found: points.filter(Boolean).length, points: points.reduce<number>((sum, n) => sum + n, 0) };
    })
    // At least half of the words must fit, so one common word does not bring up everything.
    .filter(({ found }) => found * 2 >= typed.length && found > 0)
    .sort((a, b) => b.points - a.points)
    .map(({ item }) => item);
}

/** The topic in a page address, such as `/help#money`. */
export function topicFromHash(hash: string): HelpTopic | null {
  return HELP_TOPICS.find(topic => `#${topic.id}` === hash)?.id ?? null;
}
