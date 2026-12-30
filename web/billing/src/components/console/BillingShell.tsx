'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CircleHelp, Clock, CreditCard, Headphones, Landmark, Plus, Trophy, Wallet } from 'lucide-react';
import { AccountMenu } from '../../../../../shared/ui/account-menu';
import { AppFrame } from '../../../../../shared/ui/frame/AppFrame';
import { FrameTabs } from '../../../../../shared/ui/frame/FrameTabs';
import { customerPages } from '../../../../../shared/ui/frame/pages';
import { PLACES } from '../../../../../shared/ui/frame/places';
import type { FrameItem } from '../../../../../shared/ui/frame/menu';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { publishedLocales } from '../../../../../shared/ui/localization/locale';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';
import { billingData } from '../../lib/billing-api';
import { getBillingNavCopy } from '../../lib/billing-copy';
import { TAB_PATHS, type BillingTab } from '../../lib/billing-tabs';
import { dashboardSession } from '../../lib/session';
import { CrimFigLogo } from '../CrimFigLogo';
import { ThemeSwitcher } from '../ThemeSwitcher';
import { Button } from '../ui/button';

/** Billing's menu and page title, in the shared frame. */
export function BillingShell({ children, tab, onAddMoney, subscriptions = false }: { children: React.ReactNode; tab: BillingTab; onAddMoney: () => void; /** Shows the Subscriptions tab. */ subscriptions?: boolean }) {
  const { locale } = useLanguage();
  const copy = getBillingNavCopy(locale);
  const auth = ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL);
  const ads = ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL, auth);
  // Only decides whether the Admin link shows. The admin page and its API check access themselves.
  const [isStaff, setIsStaff] = useState(false);
  useEffect(() => {
    let active = true;
    billingData<{ isStaff: boolean }>('/api/v1/ecosystem/staff-status')
      .then(status => { if (active) setIsStaff(status?.isStaff === true); })
      .catch(() => { /* The link stays hidden. */ });
    return () => { active = false; };
  }, []);

  const items: FrameItem[] = [
    { id: 'overview', label: copy.wallet, shortLabel: copy.short?.wallet, href: TAB_PATHS.overview, icon: Wallet },
    { id: 'transactions', label: copy.transactions, shortLabel: copy.short?.transactions, href: TAB_PATHS.transactions, icon: Clock },
    { id: 'bank_accounts', label: copy.payouts, href: TAB_PATHS.bank_accounts, icon: Landmark },
    { id: 'rewards', label: copy.rewards, shortLabel: copy.short?.rewards, href: TAB_PATHS.rewards, icon: Trophy },
    { id: 'payment_methods', label: copy.paymentMethods, shortLabel: copy.short?.paymentMethods, href: TAB_PATHS.cards, icon: CreditCard },
    { id: 'support', label: copy.support, href: TAB_PATHS.support, icon: Headphones, low: true },
    { id: 'help', label: copy.help, href: `${ads}/faq`, icon: CircleHelp, low: true },
  ];
  const activeId = tab === 'cards' || tab === 'subscriptions' ? 'payment_methods' : tab;

  return (
    <AppFrame
      Link={Link}
      logo={<CrimFigLogo variant="brand" app="Billing" href="/" />}
      places={[
        { ...PLACES.advertiser, href: `${ads}/dashboard` },
        { ...PLACES.promoter, href: `${ads}/publisher` },
        { ...PLACES.billing, href: TAB_PATHS.overview },
        { ...PLACES.account, href: `${auth}/profile` },
        ...(isStaff ? [{ ...PLACES.admin, href: '/admin' }] : []),
      ]}
      placeId="billing"
      items={items}
      activeId={activeId}
      find={[
        ...customerPages({ ads, billing: '', account: auth }),
        ...(isStaff ? [{ id: 'admin', label: PLACES.admin.label, pages: [{ label: 'Admin home', href: '/admin', words: 'staff' }] }] : []),
      ]}
      action={tab === 'overview' || tab === 'cards' ? undefined
        : <Button type="button" variant="secondary" size="sm" onClick={onAddMoney}><Plus size={16} aria-hidden="true" />{copy.fundWallet}</Button>}
      tools={<>
        {publishedLocales.length > 1 && <LanguagePicker publishedOnly />}
        <AccountMenu session={dashboardSession()} links={[{ label: 'Profile & Avatar', href: `${auth}/profile` }, { label: 'Account Security', href: `${auth}/security` }]} />
      </>}
      footer={<div className="tw:mx-auto tw:flex tw:max-w-[1200px] tw:flex-wrap tw:items-center tw:justify-between tw:gap-4 tw:text-caption tw:text-ink-secondary">
        <span><strong className="tw:font-semibold tw:text-ink">CrimFig Billing</strong> © {new Date().getFullYear()} CrimFig Ecosystem</span>
        <ThemeSwitcher showLabel labelPrefix="Theme:" />
      </div>}
    >
      {/* The Support page has its own title. */}
      {tab !== 'support' && <h1 className="tw:m-0 tw:text-title tw:font-bold tw:text-ink">{items.find(item => item.id === activeId)?.label}</h1>}
      {activeId === 'payment_methods' && subscriptions && <FrameTabs Link={Link} label={copy.paymentMethods} activeId={tab} tabs={[
        { id: 'cards', label: copy.savedCards, href: TAB_PATHS.cards },
        { id: 'subscriptions', label: copy.subscriptions, href: TAB_PATHS.subscriptions },
      ]} />}
      {children}
    </AppFrame>
  );
}
