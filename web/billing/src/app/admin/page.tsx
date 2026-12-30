'use client';

import Link from 'next/link';
import { Banknote, ShieldAlert } from 'lucide-react';
import { FinancialPolicyPanel } from '../../components/console/FinancialPolicyPanel';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';

const links = [
  { href: '/admin/review', title: 'Money to review', text: 'Withdrawals waiting for approval, and earnings that failed a check.', icon: Banknote },
  { href: '/admin/security', title: 'Security', text: 'What is stopped and why, security notifications, and setup steps for approvers.', icon: ShieldAlert },
];
export default function BillingAdminPage() {
  return <>
    <h1 style={{ margin: '0 0 16px', fontSize: 20, fontWeight: 700 }}>Overview</h1>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16, marginBottom: 24 }}>{links.map(({ href, title, text, icon: Icon }) => <Card key={href}>
      <CardHeader><CardTitle style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Icon size={20} aria-hidden="true" />{title}</CardTitle></CardHeader>
      <CardContent><p style={{ margin: '0 0 12px' }}>{text}</p><Button asChild variant="outline"><Link href={href}>Open {title}</Link></Button></CardContent></Card>)}</div>
    <FinancialPolicyPanel />
  </>;
}
