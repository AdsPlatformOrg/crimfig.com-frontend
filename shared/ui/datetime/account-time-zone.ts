import { useEffect, useState } from 'react';

type ProfileSession = {
  getSnapshot: () => { status: string; signOut: unknown; identityVersion?: number };
  subscribe: (listener: () => void) => () => void;
  getProfile: () => Promise<{ timeZone?: string | null }>;
};

function knownZone(zone: string | null | undefined) {
  if (!zone) return null;
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return zone;
  } catch {
    return null; // An older browser may not know a newer zone.
  }
}

/** The zone chosen in the signed-in account, or null for "Automatic (this device)". */
export function useAccountTimeZone(getSession?: () => ProfileSession): string | null {
  const [zone, setZone] = useState<string | null>(null);
  useEffect(() => {
    if (!getSession) return;
    const session = getSession();
    let latest = 0;
    let identity: string | undefined;
    const load = () => {
      const { status, signOut } = session.getSnapshot();
      if (status !== 'authenticated' || signOut) return;
      const request = ++latest;
      session.getProfile().then(profile => { if (request === latest) setZone(knownZone(profile.timeZone)); }, () => {});
    };
    const restore = () => {
      const { status, signOut, identityVersion } = session.getSnapshot();
      const next = `${status}:${identityVersion ?? 0}:${signOut ?? ''}`;
      if (next === identity) return;
      identity = next;
      latest++;
      setZone(null);
      load();
    };
    const unsubscribe = session.subscribe(restore);
    window.addEventListener('crimfig-profile-updated', load);
    restore();
    return () => {
      latest = -1;
      unsubscribe();
      window.removeEventListener('crimfig-profile-updated', load);
    };
  }, [getSession]);
  return zone;
}
