import { loadCampaigns, loadWebsites } from './campaigns-api';
import { dashboardSession } from './session';

export const START_PLACES = { advertiser: '/dashboard', promoter: '/publisher' } as const;
export type StartPlace = keyof typeof START_PLACES;

const key = (userId: string) => `crimfig:last-place:${userId}`;

/** The place a page belongs to. Shared pages such as Settings, and the staff pages, belong to neither. */
export function placeOf(pathname: string): StartPlace | null {
  if (/^\/publisher(\/|$)/.test(pathname)) return 'promoter';
  return /^\/(dashboard|campaigns)(\/|$)/.test(pathname) ? 'advertiser' : null;
}

export async function rememberPlace(place: StartPlace): Promise<void> {
  try {
    const { userId } = await dashboardSession().getProfile();
    if (userId) localStorage.setItem(key(userId), place);
  } catch { /* Without the account or storage, the next sign-in works the place out again. */ }
}

/** Where a sign-in should open: the place last used on this device, then the one with something in it. `null` means ask. */
export async function startPlace(): Promise<StartPlace | null> {
  try {
    const { userId } = await dashboardSession().getProfile();
    let saved: string | null = null;
    try { saved = localStorage.getItem(key(userId)); } catch { /* Storage can be blocked. */ }
    if (saved === 'advertiser' || saved === 'promoter') return saved;
    const [campaigns, websites] = await Promise.all([loadCampaigns(true), loadWebsites()]);
    return campaigns.length ? 'advertiser' : websites.length ? 'promoter' : null;
  } catch { return 'advertiser'; }
}
