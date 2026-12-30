// JED's Google Ads tag, for the public landing page only. Google's current install code has no config line.
export const GOOGLE_TAG_ID = 'AW-972886982';
const LIVE_HOST = 'ads.crimfig.com';
const SCRIPT_ID = 'google-ads-tag';

/** Adds the tag once per page load. Staging and local visits are never counted. */
export function loadGoogleTag(): void {
  if (window.location.hostname !== LIVE_HOST || document.getElementById(SCRIPT_ID)) return;
  const setup = document.createElement('script');
  setup.textContent = "window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date());";
  const loader = document.createElement('script');
  loader.id = SCRIPT_ID;
  loader.async = true;
  loader.src = `https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_ID}`;
  document.head.prepend(loader, setup);
}

/** True once this page load has the tag. A full page load, not a route change, is then needed to drop it. */
export const googleTagLoaded = (): boolean => document.getElementById(SCRIPT_ID) !== null;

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
