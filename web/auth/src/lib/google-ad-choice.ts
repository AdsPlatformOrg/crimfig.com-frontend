import { readSharedCookieChoice } from '../../../../shared/ui/cookie-choice';
import { clearGoogleAdCookies } from '../../../../shared/ui/google-tag';

/** Someone who said no on CrimFig Ads, or whose yes has expired, keeps nothing from Google on this site either. */
export function clearRefusedGoogleAdCookies(): void {
  if (readSharedCookieChoice() !== 'accepted') clearGoogleAdCookies();
}
