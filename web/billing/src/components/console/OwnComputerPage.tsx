'use client';

import React, { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { loadComputers } from '../../lib/approval-computers';
import { Button } from '../ui/button';
import { ComputerRegistration } from './ComputerRegistration';
import css from './AdminPages.module.css';
import styles from './BillingAdminShell.module.css';

/** The Security page for a Platform Admin without Billing access: only their own computer. Everyone else sees `denied`. */
export function OwnComputerPage({ denied }: { denied: ReactNode }) {
  const [admin, setAdmin] = useState<boolean | null>(null);
  useEffect(() => { let active = true; loadComputers().then(() => { if (active) setAdmin(true); }, () => { if (active) setAdmin(false); }); return () => { active = false; }; }, []);
  if (admin === null) return <main className={styles.page}><p role="status">Checking your access…</p></main>;
  if (!admin) return <>{denied}</>;
  return <><header className={styles.head}><div className={styles.top}><p className={styles.title}>Billing administration</p>
    <Button asChild variant="outline" size="sm"><Link href="/dashboard"><ArrowLeft size={16} aria-hidden="true" />Exit admin</Link></Button></div></header>
    <main className={styles.page}><h1 className={css.heading}>Security</h1>
      <p className={css.lead}>You can register your own computer here. The rest of this page needs Billing access.</p>
      <ComputerRegistration ownOnly /></main></>;
}
