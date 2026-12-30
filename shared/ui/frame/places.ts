import { CircleUserRound, Megaphone, Shield, Store, Wallet } from 'lucide-react';
import type { FramePlace } from './menu';

type Place = Omit<FramePlace, 'href'>;

/** The places in the switcher, worded the same in every app. Each app adds the address. */
export const PLACES: Record<'advertiser' | 'promoter' | 'billing' | 'account' | 'admin', Place> = {
  advertiser: { id: 'advertiser', label: 'Advertiser Studio', description: 'Run your ads', icon: Megaphone },
  promoter: { id: 'promoter', label: 'Publisher Hub', description: 'Earn from your website', icon: Store },
  billing: { id: 'billing', label: 'Billing', description: 'Wallet, payouts and rewards', icon: Wallet },
  account: { id: 'account', label: 'Account', description: 'Profile and security', icon: CircleUserRound },
  admin: { id: 'admin', label: 'Admin', description: 'Staff only', icon: Shield },
};
