'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { START_PLACES, startPlace } from '../../lib/start-place';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Skeleton } from '../ui/skeleton';
import styles from './StartHere.module.css';

/** Opens the place last used. Asks a new person once, because opening either place is remembered as the answer. */
export function FirstChoice() {
  const router = useRouter();
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    let active = true;
    void startPlace().then(place => {
      if (!active) return;
      if (place) router.replace(START_PLACES[place]);
      else setAsk(true);
    });
    return () => { active = false; };
  }, [router]);

  if (!ask) return <div role="status"><span className="tw:sr-only">Opening your dashboard…</span><Skeleton className={styles.loading} /></div>;
  return (
    <div className={styles.start}>
      <Card className={styles.card}>
        <h1>What would you like to do first?</h1>
        <p>You can do both later with the same account.</p>
        <div className={styles.choices}>
          <Button asChild><Link href={START_PLACES.advertiser}>Advertise</Link></Button>
          <Button asChild variant="outline"><Link href={START_PLACES.promoter}>Earn from my website</Link></Button>
          <Button asChild variant="ghost"><Link href={START_PLACES.advertiser}>Skip</Link></Button>
        </div>
      </Card>
    </div>
  );
}
