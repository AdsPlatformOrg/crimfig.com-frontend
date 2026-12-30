'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LandingPage } from '../components/landing/LandingPage';
import { dropGoogleTagOnLeave, googleTagLoaded, loadGoogleTag } from '../lib/google-tag';

export default function AdsRootPage() {
  const router = useRouter();

  // Backward compatibility: handle legacy ?view=console queries gracefully
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'console') {
      router.replace('/dashboard');
      return;
    }
    loadGoogleTag();
    return dropGoogleTagOnLeave();
  }, [router]);

  const open = (path: string) => {
    if (googleTagLoaded()) window.location.assign(path);
    else router.push(path);
  };

  return (
    <LandingPage
      onLaunchConsole={(role, section) => {
        if (role === 'promoter') {
          if (section === 'individuals') open('/publisher/individuals');
          else if (section === 'mobile_apps') open('/publisher/mobile-apps');
          else open('/publisher');
        } else {
          open('/dashboard');
        }
      }}
    />
  );
}
