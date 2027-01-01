'use client';

import { useEffect, useState } from 'react';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';

/** Shown only to someone who came from a CrimFig page, so it never leads off our sites. */
export function BackLink() {
  const [cameFromUs, setCameFromUs] = useState(false);
  useEffect(() => {
    const ours = [
      window.location.origin,
      ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL),
      ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL),
    ];
    setCameFromUs(window.history.length > 1 && ours.some((origin) => document.referrer.startsWith(`${origin}/`)));
  }, []);
  if (!cameFromUs) return null;
  return <button type="button" className="cf-button cf-button--outline cf-button--sm" onClick={() => window.history.back()}>Back</button>;
}
