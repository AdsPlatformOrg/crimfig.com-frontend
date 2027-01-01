// The visitor's answer to the cookie popup. Advertising cookies stay off until it is "accepted".
export type CookieChoice = 'accepted' | 'rejected';
const KEY = 'crimfig-cookie-choice';
/** Staging shares the parent domain, so only the live Ads site may write the shared copy. */
const LIVE_HOST = 'ads.crimfig.com';
/** Ask again after about six months. */
const ASK_AGAIN_AFTER = 182 * 24 * 60 * 60 * 1000;

/** null means the visitor has not answered, the answer is old, or it cannot be read. */
export function readCookieChoice(now = Date.now()): CookieChoice | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (typeof saved !== 'object' || saved === null) return null;
    const { choice, savedAt } = saved as { choice?: unknown; savedAt?: unknown };
    if (choice !== 'accepted' && choice !== 'rejected') return null;
    if (typeof savedAt !== 'number' || savedAt > now || now - savedAt > ASK_AGAIN_AFTER) return null;
    return choice;
  } catch {
    return null;
  }
}

/** When storage is blocked the answer still holds for this page, and the popup asks again next time. */
export function saveCookieChoice(choice: CookieChoice, now = Date.now()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ choice, savedAt: now }));
  } catch { /* Nothing to do: see above. */ }
  shareCookieChoice(choice, now, now);
}

function shareCookieChoice(choice: CookieChoice, savedAt: number, now: number): void {
  if (window.location.hostname !== LIVE_HOST) return;
  const seconds = Math.floor((savedAt + ASK_AGAIN_AFTER - now) / 1000);
  document.cookie = `${KEY}=${choice}; path=/; domain=crimfig.com; max-age=${seconds}; secure; samesite=lax`;
}

/** Copies an answer given before the shared copy existed. With no current answer, removes the copy. */
export function syncSharedCookieChoice(now = Date.now()): void {
  const choice = readCookieChoice(now);
  if (choice) shareCookieChoice(choice, (JSON.parse(localStorage.getItem(KEY)!) as { savedAt: number }).savedAt, now);
  else if (window.location.hostname === LIVE_HOST) document.cookie = `${KEY}=; path=/; domain=crimfig.com; max-age=0; secure; samesite=lax`;
}

/** The answer given on CrimFig Ads, for the other crimfig.com sites. It holds only yes or no, and expires with the answer. */
export function readSharedCookieChoice(): CookieChoice | null {
  const value = document.cookie.split('; ').find((cookie) => cookie.startsWith(`${KEY}=`))?.slice(KEY.length + 1);
  return value === 'accepted' || value === 'rejected' ? value : null;
}
