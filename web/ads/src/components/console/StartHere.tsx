'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Circle, CircleHelp } from 'lucide-react';
import { nextStep, type StartStep } from '../../lib/start-steps';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Skeleton } from '../ui/skeleton';
import styles from './StartHere.module.css';

/** What a new person has done and what comes next. Shows `children`, the reports, once there is nothing left to set up. */
export function StartHere({ title, load, help, children }: {
  title: string; load: () => Promise<StartStep[] | null>; help: string; children: ReactNode;
}) {
  const [steps, setSteps] = useState<StartStep[] | null>();

  useEffect(() => {
    let active = true;
    const check = () => { void load().then(
      result => { if (active) setSteps(result); },
      // Nothing is known, so the reports stay. After a first good check, keep what we knew.
      () => { if (active) setSteps(current => current ?? null); },
    ); };
    check();
    // Email links and payments often finish in another tab.
    window.addEventListener('focus', check);
    window.addEventListener('crimfig-profile-updated', check);
    return () => {
      active = false;
      window.removeEventListener('focus', check);
      window.removeEventListener('crimfig-profile-updated', check);
    };
  }, [load]);

  if (steps === undefined) return <div role="status"><span className="tw:sr-only">Checking your progress…</span><Skeleton className={styles.loading} /></div>;
  if (!steps) return <>{children}</>;
  const next = nextStep(steps);

  return (
    <div className={styles.start}>
      <header>
        <h1>{title}</h1>
        <p>Your reports appear here once your ads are running.</p>
      </header>
      <Card className={styles.card}>
        <h2>Start here</h2>
        <ol className={styles.steps}>
          {steps.map(step => {
            const Icon = step.done ? Check : step.done === null ? CircleHelp : Circle;
            return (
              <li key={step.label} aria-current={step === next ? 'step' : undefined} data-done={step.done === true || undefined}>
                <Icon size={20} aria-hidden="true" />
                <div className={styles.text}>
                  <strong>{step.label}{step.done && <span className="tw:sr-only"> (done)</span>}</strong>
                  {step.done === null ? <p>We could not check this. Refresh the page to try again.</p> : step.note && <p>{step.note}</p>}
                </div>
                {step === next && step.action && <Button asChild><Link href={step.action.href}>{step.action.label}</Link></Button>}
              </li>
            );
          })}
        </ol>
        <p className={styles.help}>Need more detail? <Link href={help}>See How to Use</Link></p>
      </Card>
    </div>
  );
}
