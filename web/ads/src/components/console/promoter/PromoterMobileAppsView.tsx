'use client';

import React, { useState, useEffect } from 'react';
import { Smartphone } from 'lucide-react';
import { apiData } from '../../../lib/api-data';
import { EmptyState } from '../../EmptyState';
import { CardSkeleton } from '../../LoadingStates';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { ActionFeedback } from '../../ui/action-feedback';

interface PromoterApp {
  id: string;
  appName: string;
  bundleId: string;
  platform: 'ios' | 'android' | 'both';
  isVerified: boolean;
}

export function PromoterMobileAppsView() {
  const [apps, setApps] = useState<PromoterApp[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadApps();
  }, []);

  const loadApps = async () => {
    try {
      setIsLoading(true); setError(null);
      const res = await apiData<PromoterApp[]>('/api/v1/promoters/apps');
      if (!Array.isArray(res)) throw new Error('Invalid app response');
      setApps(res);
    } catch {
      setError('Registered applications could not be loaded. Please retry.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h3 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
          Registered Mobile Applications
        </h3>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
          Mobile app registration and SDK setup are planned. Existing registered applications remain listed here.
        </p>
      </div>

      <div><Badge variant="outline">Coming Soon</Badge><p>New mobile app registration is not available yet.</p></div>
      {isLoading ? (
        <CardSkeleton count={2} />
      ) : error ? (
        <ActionFeedback variant="destructive" title={error}
          action={<Button type="button" variant="outline" onClick={loadApps}>Retry</Button>} />
      ) : apps.length === 0 ? (
        <EmptyState
          icon={Smartphone}
          title="No Mobile Apps Registered"
          description="Mobile app registration is planned. Check back for availability."
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '20px' }}>
          {apps.map((app) => (
            <div key={app.id} className="theme-card" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{app.appName}</span>
                <span style={{ fontSize: '12px', color: 'var(--color-success)', fontWeight: 600 }}>{app.isVerified ? 'Verified' : 'Awaiting verification'}</span>
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>{app.bundleId}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
