// JED's Google tag, for the two pages below only, after the visitor accepts advertising cookies.
// Google's current install code has no config line.
export const GOOGLE_TAG_ID = 'GTM-NHZKGPKB';
/** The only live pages that may carry the tag. Never add a page that holds a password, a code or a signed-in session. */
const LIVE_PAGES: Record<string, string> = { 'ads.crimfig.com': '/', 'auth.crimfig.com': '/signup/success' };
const SCRIPT_ID = 'google-tag';

/** Adds the tag once per page load. Call it only after consent. Staging and local visits are never counted. */
export function loadGoogleTag(): void {
  const { hostname, pathname } = window.location;
  if (LIVE_PAGES[hostname] !== pathname || document.getElementById(SCRIPT_ID)) return;
  const setup = document.createElement('script');
  setup.textContent = "window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} "
    // Tells Google what the visitor agreed to. The popup asks about advertising only, not analytics.
    + "gtag('consent', 'default', {ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'denied'}); "
    + "gtag('js', new Date());";
  const loader = document.createElement('script');
  loader.id = SCRIPT_ID;
  loader.async = true;
  loader.src = `https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_ID}`;
  document.head.prepend(loader, setup);
}

/** True once this page load has the tag. A full page load, not a route change, is then needed to drop it. */
export const googleTagLoaded = (): boolean => document.getElementById(SCRIPT_ID) !== null;

/** Deletes what Google's advertising tag saved on this site: browser storage, and cookies on whichever parent domain it chose. */
export function clearGoogleAdCookies(): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('_gcl')) localStorage.removeItem(key);
  } catch { /* Storage is blocked, so nothing was saved there. */ }
  const parts = window.location.hostname.split('.');
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0];
    if (!name.startsWith('_gcl')) continue;
    document.cookie = `${name}=; max-age=0; path=/`;
    for (let i = 0; i < parts.length - 1; i += 1) document.cookie = `${name}=; max-age=0; path=/; domain=${parts.slice(i).join('.')}`;
  }
}

/** Makes ordinary links to other pages, and the Back button, load in full, so the tag does not follow the visitor into them. */
export function dropGoogleTagOnLeave(): () => void {
  const onClick = (event: MouseEvent) => {
    if (!googleTagLoaded() || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    if (link.origin !== window.location.origin || link.pathname === window.location.pathname) return;
    // Next.js links leave a click alone once it is prevented.
    event.preventDefault();
    window.location.assign(link.href);
  };
  const landingPath = window.location.pathname;
  const onBack = () => {
    if (googleTagLoaded() && window.location.pathname !== landingPath) window.location.reload();
  };
  window.addEventListener('click', onClick, true);
  window.addEventListener('popstate', onBack);
  return () => {
    window.removeEventListener('click', onClick, true);
    window.removeEventListener('popstate', onBack);
  };
}
