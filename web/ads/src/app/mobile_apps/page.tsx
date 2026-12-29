'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function MobileAppsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/publisher/mobile-apps');
  }, [router]);

  return null;
}
