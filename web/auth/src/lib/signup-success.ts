import { supportedLocale, type Locale } from '../../../../shared/ui/localization/locale';
import { authEntryLink } from './auth-entry';

// What the sign-up form hands to the success page, in this tab only. It keeps the return address out of the page
// address, because Google can see that page's address.
const KEY = 'crimfig-signup-success';
type Arrival = { counted: boolean; signInLink: string; locale?: Locale };

/** Opens the success page after the service confirmed a new account. False means this browser cannot hand over. */
export function openSignupSuccess(search: string, locale: Locale): boolean {
  const arrival: Arrival = { counted: false, signInLink: authEntryLink('/login', search), locale };
  try { sessionStorage.setItem(KEY, JSON.stringify(arrival)); } catch { return false; }
  // A plain link loads the page in full, and hides the form's address, which can hold a return address.
  const link = document.createElement('a');
  link.href = '/signup/success';
  link.rel = 'noreferrer';
  document.body.append(link);
  link.click();
  link.remove();
  return true;
}

/** Null when nobody signed up in this tab. `isNew` is true once per account, however often the page is opened. */
export function takeSignupSuccess(): { isNew: boolean; signInLink: string; locale?: Locale } | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<Arrival> | null;
    if (!saved || typeof saved.signInLink !== 'string' || !/^\/login(\?|$)/.test(saved.signInLink)) return null;
    const { signInLink } = saved;
    // Saved before the tag loads, so a page that cannot remember the count never counts.
    if (saved.counted === false) sessionStorage.setItem(KEY, JSON.stringify({ ...saved, counted: true }));
    return { isNew: saved.counted === false, signInLink, locale: supportedLocale(saved.locale) };
  } catch {
    return null;
  }
}
