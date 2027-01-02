import { useEffect, useState } from 'react';
import { securityBadge, useSecurityWatch } from '../security-alert';
import { adminMenu, type AdminItem, type AdminOrigins } from './admin-menu';

type Request = (url: string, init?: RequestInit) => Promise<Response>;

/** Unread customer messages. Checked every minute, when the window gets focus and after one is read. */
function useSupportUnread(request: Request, enabled: boolean): number {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let running: AbortController | undefined;
    const refresh = () => {
      running?.abort();
      const current = running = new AbortController();
      void request('/api/v1/auth/support/admin/unread', { cache: 'no-store', signal: current.signal }).then(async response => {
        if (!response.ok) return;
        const count = (await response.json()).data?.count;
        if (!current.signal.aborted && Number.isSafeInteger(count) && count >= 0) setUnread(count);
      }).catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    window.addEventListener('crimfig:support-read', refresh);
    return () => {
      running?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('crimfig:support-read', refresh);
    };
  // `request` is the app's own function and never changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  return unread;
}

/** The admin menu with its numbers, the same on every site. `enabled` is false outside Admin, where nothing is asked. */
export function useAdminMenu({ origins, open, request, securityPath, enabled }: {
  origins: AdminOrigins;
  open: string[];
  request: Request;
  /** This site's address for Billing's security status. */
  securityPath: string;
  enabled: boolean;
}) {
  const security = useSecurityWatch(request, securityPath, enabled && open.includes('security'));
  const unread = useSupportUnread(request, enabled && open.includes('admin_support'));
  const items = adminMenu(origins, open)
    // Billing can still refuse. Then neither the link nor the alert bar shows.
    .filter(item => item.id !== 'security' || security.state !== 'none')
    .map((item): AdminItem => item.id === 'security' ? { ...item, ...securityBadge(security.newCount) }
      : item.id === 'admin_support' && unread > 0
        ? { ...item, badge: unread > 99 ? '99+' : unread, badgeLabel: `${unread} unread ${unread === 1 ? 'message' : 'messages'}` }
        : item);
  return { items, security };
}
