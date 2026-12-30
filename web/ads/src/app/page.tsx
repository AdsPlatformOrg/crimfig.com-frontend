'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LandingPage } from '../components/landing/LandingPage';
import { CookieConsent } from '../components/landing/CookieConsent';

export default function AdsRootPage() {
  const router = useRouter();

  // Backward compatibility: handle legacy ?view=console queries gracefully
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'console') {
      router.replace('/dashboard');
    }
  }, [router]);

  return (
    <>
    <CookieConsent />
    <LandingPage />
    </>
  );
}
