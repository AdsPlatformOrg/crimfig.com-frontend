'use client';

import Link from 'next/link';
import { Banknote, ShieldAlert } from 'lucide-react';
import { FinancialPolicyPanel } from '../../components/console/FinancialPolicyPanel';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import css from '../../components/console/AdminPages.module.css';

const links = [
  { href: '/admin/review', title: 'Money to review', text: 'Withdrawals waiting for approval, and earnings that failed a check.', icon: Banknote },
  { href: '/admin/security', title: 'Security', text: 'What is stopped and why, security notifications, and setup steps for approvers.', icon: ShieldAlert },
];
export default function BillingAdminPage() {
  return <>
    <h1 className={css.heading}>Overview</h1>
    <div className={css.cards}>{links.map(({ href, title, text, icon: Icon }) => <Card key={href}>
      <CardHeader><CardTitle className={css.title}><Icon size={20} aria-hidden="true" />{title}</CardTitle></CardHeader>
      <CardContent><p className={css.cardText}>{text}</p><Button asChild variant="outline"><Link href={href}>Open {title}</Link></Button></CardContent></Card>)}</div>
    <FinancialPolicyPanel />
  </>;
}
