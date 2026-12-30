// Lets the public pages offer "Open dashboard" without starting a session there: the home page can carry
// the Google tag, so it must never hold sign-in details. The hint only picks links. Every dashboard page
// still checks the real session.
const KEY = 'cf-signed-in';

export function saveSignedInHint(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch { /* Storage may be unavailable. */ }
}

export function readSignedInHint(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

export function watchSignedInHint(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}
