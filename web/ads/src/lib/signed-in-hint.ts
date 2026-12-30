// Remembers that someone signed in on this browser. The public pages use it to offer "Open dashboard" without
// starting a session there: the home page can carry the Google tag, so it must never hold sign-in details.
// The dashboard uses it to choose what to show while it checks the session. It never grants access.
const KEY = 'cf-signed-in';
const listeners = new Set<() => void>();

export function saveSignedInHint(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch { /* Storage may be unavailable. */ }
  listeners.forEach((listener) => listener());
}

export function readSignedInHint(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

export function watchSignedInHint(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener('storage', onChange); // Another tab signed in or out.
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
}
