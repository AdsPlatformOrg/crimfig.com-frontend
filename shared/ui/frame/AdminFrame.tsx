'use client';

import * as React from 'react';
import { useAdminAccess } from '../admin-access';
import { SecurityAlertBar, type SecurityWatch } from '../security-alert';
import { adminHome, adminPageAt } from './admin-menu';
import { AppFrame, type AppFrameProps } from './AppFrame';
import { FrameTabs } from './FrameTabs';
import { customerPages, staffPages } from './pages';
import { PLACES } from './places';
import { useAdminMenu } from './use-admin-menu';

/** Admin pages in Billing and Account, with the same full menu as in Ads (PLAN-0235). Use inside AdminAccessProvider, for staff only. */
export function AdminFrame({ site, origins, pathname, request, securityPath, children, ...frame }: Pick<AppFrameProps, 'Link' | 'logo' | 'tools' | 'footer'> & {
  site: 'billing' | 'account';
  /** '' for this site. */
  origins: Record<'ads' | 'billing' | 'account', string>;
  pathname: string;
  request: (url: string, init?: RequestInit) => Promise<Response>;
  securityPath: string;
  children: React.ReactNode | ((security: SecurityWatch) => React.ReactNode);
}) {
  const { access: { open } } = useAdminAccess();
  const { items, security } = useAdminMenu({ origins, open, request, securityPath, enabled: true });
  const page = adminPageAt(site, pathname);
  const section = items.find(item => item.id === page || item.tabs?.some(tab => tab.id === page));
  const { ads, billing, account } = origins;
  return <>
    <SecurityAlertBar watch={security} href={`${billing}/admin/security`} here={page === 'security'} />
    <AppFrame {...frame}
      places={[
        { ...PLACES.advertiser, href: `${ads}/dashboard` },
        { ...PLACES.promoter, href: `${ads}/publisher` },
        { ...PLACES.billing, href: `${billing}/dashboard` },
        { ...PLACES.account, href: `${account}/profile` },
        { ...PLACES.admin, href: adminHome(site, origins, open) ?? pathname },
      ]}
      placeId="admin"
      items={items}
      activeId={section?.id}
      find={[...customerPages(origins), ...staffPages(origins, open)]}>
      {section?.tabs && section.tabs.length > 1 && <FrameTabs Link={frame.Link} label={section.label} tabs={section.tabs} activeId={page} />}
      <div className="tw:w-full tw:min-w-0">{typeof children === 'function' ? children(security) : children}</div>
    </AppFrame>
  </>;
}
