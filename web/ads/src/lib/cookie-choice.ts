// The visitor's answer to the cookie popup. Advertising cookies stay off until it is "accepted".
export type CookieChoice = 'accepted' | 'rejected';
const KEY = 'crimfig-cookie-choice';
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
}
