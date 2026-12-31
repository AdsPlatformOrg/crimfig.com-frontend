"use client";

import { ecosystemOrigin } from '../../../../shared/ui/origins';
import { supportedLocale } from '../../../../shared/ui/localization/locale';

import { clearCampaignDrafts } from "./campaign-draft";
import { createSessionClient } from "@crimfig/session";
import { saveSignedInHint } from "./signed-in-hint";

let client: ReturnType<typeof createSessionClient> | undefined;
export function dashboardSession() {
  if (typeof window === "undefined")
    throw new Error("Dashboard sessions require a browser");
  if (client) return client;
  client = createSessionClient({
    authOrigin: ecosystemOrigin('auth',process.env.NEXT_PUBLIC_AUTH_WEB_URL),
    apiOrigins: [window.location.origin],
    crossTabSignOut: true,
    allowLocalHttp: process.env.NODE_ENV !== "production",
  });
  client.subscribe(() => {
    const snapshot = client!.getSnapshot();
    if (snapshot.signOut || snapshot.status === "anonymous") saveSignedInHint(false);
    else if (snapshot.status === "authenticated") saveSignedInHint(true);
    // A session that only ran out keeps the unfinished campaign. The same person can sign in and carry on.
    if (snapshot.signOut) {
      try {
        clearCampaignDrafts(localStorage);
      } catch {
        /* Storage may be unavailable. */
      }
    }
  });
  return client;
}

/** First-party same-origin Next proxy only. Cookies belong solely to Auth refresh/logout. */
export function sessionFetch(input: string | URL, init?: RequestInit) {
  return dashboardSession().request(
    new URL(input, window.location.origin),
    init,
  );
}

export function loginUrl() {
  const auth = ecosystemOrigin('auth',process.env.NEXT_PUBLIC_AUTH_WEB_URL);
  const url = new URL("/login", auth);
  const back = new URL(window.location.href);
  back.searchParams.set("view", "console");
  back.hash = "";
  url.searchParams.set("return_to", back.href);
  const locale = supportedLocale(back.searchParams.get('lang') ?? window.document?.documentElement.lang);
  if (locale && locale !== 'en') url.searchParams.set('lang', locale);
  return url.href;
}
