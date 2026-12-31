'use client';

import { useSyncExternalStore } from 'react';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { readSignedInHint, watchSignedInHint } from '../../lib/signed-in-hint';

/** Where the public buttons go. New people create an account, then land on the page they chose. */
export function useEntryLinks() {
  const { locale } = useLanguage();
  const signedIn = useSyncExternalStore(watchSignedInHint, readSignedInHint, () => false);
  const authOrigin = ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL);
  const adsOrigin = ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL, process.env.NEXT_PUBLIC_AUTH_WEB_URL);
  const signUp = (path: string) => {
    const url = new URL('/signup', authOrigin);
    url.searchParams.set('return_to', adsOrigin + path);
    if (locale === 'fr' || locale === 'es') url.searchParams.set('lang', locale);
    return url.href;
  };
  return {
    signedIn,
    dashboard: '/start',
    // Sends signed-out people to the sign-in page, then opens the place they used last or asks what they want to do.
    signIn: '/start',
    signUp: signUp('/start'),
    advertise: signedIn ? '/dashboard' : signUp('/dashboard'),
    earn: signedIn ? '/publisher' : signUp('/publisher'),
  };
}
