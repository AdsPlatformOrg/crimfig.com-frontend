import { ecosystemOrigin } from '../../../../shared/ui/origins';
import { safeReturnUrl } from '@crimfig/session';

export function allowedLoginReturnOrigins(): string[] {
  return [
    ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL || process.env.NEXT_PUBLIC_ADS_URL),
    ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL || process.env.NEXT_PUBLIC_BILLING_URL),
  ];
}

// Signed-in areas of this site. Sign-in, code, consent and one-time link pages are left out on purpose:
// returning to one of those would loop, or carry its token.
const ACCOUNT_AREAS = /^\/(?:dashboard|profile|security|sessions|apps|org|support|admin)(?:\/|$)/;
const ONE_TIME_PAGES = /^\/org\/accept-invite(?:\/|$)/;

function safeAccountReturnUrl(value: string): string | null {
  const href = safeReturnUrl(value, [ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL)]);
  if (!href) return null;
  const { pathname } = new URL(href);
  return ACCOUNT_AREAS.test(pathname) && !ONE_TIME_PAGES.test(pathname) ? href : null;
}

/** Ads opens the place last used from here, or asks a new person what they want to do. */
export function defaultAdsDashboardUrl(): string {
  const adsOrigin = ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL || process.env.NEXT_PUBLIC_ADS_URL);
  return `${adsOrigin}/start`;
}

export function safeExplicitLoginReturnUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  return safeReturnUrl(value, allowedLoginReturnOrigins()) || safeAccountReturnUrl(value);
}

export function loginDestination(params: URLSearchParams): string {
  if (params.get('client_id') && params.get('redirect_uri')) {
    const oauth = new URLSearchParams(params);
    oauth.delete('token');
    oauth.delete('return_to');
    return `/consent?${oauth.toString()}`;
  }
  return safeExplicitLoginReturnUrl(params.get('return_to')) || defaultAdsDashboardUrl();
}
