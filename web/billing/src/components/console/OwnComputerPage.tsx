'use client';

import React, { useEffect, useState, type ReactNode } from 'react';
import { loadComputers } from '../../lib/approval-computers';
import { ComputerRegistration } from './ComputerRegistration';
import css from './AdminPages.module.css';
import styles from './BillingAdminShell.module.css';

/** The Security page for a Platform Admin without Billing access: only their own computer. Everyone else sees `denied`. */
export function OwnComputerPage({ denied }: { denied: ReactNode }) {
  const [admin, setAdmin] = useState<boolean | null>(null);
  useEffect(() => { let active = true; loadComputers().then(() => { if (active) setAdmin(true); }, () => { if (active) setAdmin(false); }); return () => { active = false; }; }, []);
  if (admin === null) return <p role="status">Checking your access…</p>;
  if (!admin) return <>{denied}</>;
  return <div className={styles.page}><h1 className={css.heading}>Security</h1>
      <p className={css.lead}>You can register your own device here. The rest of this page needs Billing access.</p>
      <ComputerRegistration ownOnly /></div>;
}
