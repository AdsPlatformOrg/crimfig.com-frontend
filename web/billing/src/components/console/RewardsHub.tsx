'use client';

import React, { useState, useEffect } from 'react';
import {
  Coins,
  Gift,
  Sparkles,
  Award,
  TrendingUp,
  AlertCircle,
  Loader2,
  Lock,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Input } from '../ui/input';
import {
  fetchRewardsData,
  redeemRewardsPoints,
  RewardsMeData,
} from '../../lib/rewards-api';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';

interface RewardsHubProps {
  onReturnToWallet?: () => void;
  onRefreshWalletBalance?: () => void;
}

export function RewardsHub({ onReturnToWallet, onRefreshWalletBalance }: RewardsHubProps) {
  const [rewards, setRewards] = useState<RewardsMeData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Redemption state
  const [redeemPointsAmount, setRedeemPointsAmount] = useState<number>(1000);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [redeemSuccess, setRedeemSuccess] = useState<string | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      setRewards(await fetchRewardsData());
    } catch (err: any) {
      setError(err?.message || 'Failed to load rewards details.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleRedeem = async () => {
    if (!rewards) return;
    if (rewards.availablePoints < redeemPointsAmount) {
      setRedeemError(`Insufficient points. You have ${rewards.availablePoints.toLocaleString()} available.`);
      return;
    }
    if (redeemPointsAmount < 1000) {
      setRedeemError('Minimum redemption is 1,000 points ($10.00 USD).');
      return;
    }

    setIsRedeeming(true);
    setRedeemError(null);
    setRedeemSuccess(null);

    try {
      const idempotencyKey = `red-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
      const res = await redeemRewardsPoints(redeemPointsAmount, idempotencyKey);
      setRedeemSuccess(`Successfully redeemed ${res.pointsRedeemed.toLocaleString()} points for $${(res.creditedUsdCents / 100).toFixed(2)} USD cash credit in your wallet!`);
      await loadData();
      if (onRefreshWalletBalance) onRefreshWalletBalance();
    } catch (err: any) {
      setRedeemError(err?.message || 'Redemption request failed.');
    } finally {
      setIsRedeeming(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ padding: '60px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
        <Loader2 style={{ width: 28, height: 28, color: 'var(--color-crimson)', animation: 'spin 0.75s linear infinite' }} />
        <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Loading your rewards…</span>
      </div>
    );
  }

  if (error || !rewards) {
    return (
      <Card style={{ padding: '32px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', textAlign: 'center' }}>
        <AlertCircle style={{ width: 32, height: 32, color: 'var(--color-crimson)' }} />
        <Alert variant="destructive"><AlertDescription>{error || 'Your rewards could not be loaded.'}</AlertDescription></Alert>
        <Button
          type="button"
          onClick={loadData}
          loading={isLoading}
        >
          Retry
        </Button>
      </Card>
    );
  }

  const availableUsd = (rewards.availablePoints / 100).toFixed(2);
  const pendingUsd = (rewards.pendingPoints / 100).toFixed(2);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px', maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
      {/* Header Banner */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            Redeemable Points
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px', maxWidth: '640px' }}>
            Turn the points you earn into money in your wallet. 100 points = $1.00.
          </p>
        </div>

        <Button
          type="button"
          onClick={loadData}
          variant="outline"
        >
          <RefreshCw style={{ width: 14, height: 14 }} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Rewards Status Alert (if paused/suspended) */}
      {rewards.isSuspended && (
        <Alert variant="warning">
          <Lock style={{ width: 18, height: 18 }} />
          <AlertDescription>Account rewards activity is under review. You cannot earn or redeem points until the review ends.</AlertDescription>
        </Alert>
      )}

      {/* Primary Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
        {/* Available Points */}
        <Card
          className="theme-card"
          style={{
            padding: '24px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Available to Redeem</span>
            <Coins style={{ width: 18, height: 18, color: 'var(--color-crimson)' }} />
          </div>
          <div>
            <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--color-crimson)' }}>
              {rewards.availablePoints.toLocaleString()} <span style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-muted)' }}>pts</span>
            </div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '2px' }}>
              ≈ ${availableUsd} USD redemption value
            </div>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: 'auto' }}>
            {rewards.isSuspended ? 'Rewards account suspended.' : rewards.paidEarningEnabled === false ? 'Paid ad earning is paused.' : 'Redeem eligible points through Billing.'}
          </div>
        </Card>

        {/* Pending Points (72h hold) */}
        <Card
          className="theme-card"
          style={{
            padding: '24px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Waiting for checks (72 hours)</span>
            <ShieldCheck style={{ width: 18, height: 18, color: 'var(--text-muted)' }} />
          </div>
          <div>
            <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--text-primary)' }}>
              {rewards.pendingPoints.toLocaleString()} <span style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-muted)' }}>pts</span>
            </div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '2px' }}>
              ≈ ${pendingUsd} USD after checks
            </div>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: 'auto' }}>
            Pending points become available after the required checks clear.
          </div>
        </Card>

        {/* Lifetime Earned & Redeemed */}
        <Card
          className="theme-card"
          style={{
            padding: '24px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Lifetime Activity</span>
            <TrendingUp style={{ width: 18, height: 18, color: 'var(--color-success)' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Lifetime Earned:</span>
              <strong style={{ color: 'var(--text-primary)' }}>{rewards.lifetimeEarned.toLocaleString()} pts</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Lifetime Redeemed:</span>
              <strong style={{ color: 'var(--text-primary)' }}>{rewards.lifetimeRedeemed.toLocaleString()} pts</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Prestige Badges:</span>
              <strong style={{ color: 'var(--color-crimson)' }}>{rewards.badges.length} Unlocked</strong>
            </div>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: 'auto' }}>
            Points expire after 365 days of inactivity. Prestige badges are permanent.
          </div>
        </Card>
      </div>

      {/* Redeem Card */}
      <Card
        className="theme-card"
        style={{
          padding: '24px',
          borderRadius: '16px',
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Gift style={{ width: 20, height: 20, color: 'var(--color-crimson)' }} />
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Redeem Points to Cash Wallet
          </h3>
        </div>
        <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>
          Turn your available points into money you can spend or withdraw. You need at least 1,000 points.
        </p>

        {redeemSuccess && (
          <Alert variant="success">
            <CheckCircle2 style={{ width: 16, height: 16 }} />
            <AlertDescription>{redeemSuccess}</AlertDescription>
          </Alert>
        )}

        {redeemError && (
          <Alert variant="destructive"><AlertDescription>{redeemError}</AlertDescription></Alert>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label htmlFor="billing-rewards-redemption-amount" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
            Points to redeem (in steps of 100)
          </label>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <Input
              id="billing-rewards-redemption-amount"
              type="number"
              step="100"
              min="1000"
              max={rewards.availablePoints || 1000}
              value={redeemPointsAmount}
              onChange={(e) => setRedeemPointsAmount(parseInt(e.target.value, 10) || 1000)}
              disabled={rewards.availablePoints < 1000 || isRedeeming}
              style={{ flex: 1, fontWeight: 600 }}
            />
            <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', minWidth: '70px' }}>
              = ${(redeemPointsAmount / 100).toFixed(2)} USD
            </span>
          </div>
        </div>

        <Button
          type="button"
          disabled={rewards.availablePoints < 1000 || isRedeeming || rewards.isSuspended}
          loading={isRedeeming}
          onClick={handleRedeem}
        >
          {isRedeeming ? <Loader2 style={{ width: 16, height: 16, animation: 'spin 0.75s linear infinite' }} /> : <Sparkles style={{ width: 16, height: 16 }} />}
          <span>{isRedeeming ? 'Redeeming...' : 'Confirm Redemption to Wallet'}</span>
        </Button>
      </Card>

      {/* Prestige Badges Showcase */}
      <Card
        className="theme-card"
        style={{
          padding: '24px',
          borderRadius: '16px',
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Milestone badges
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              Badges for the ad views you reach. You keep them forever.
            </p>
          </div>
        </div>

        {rewards.badges.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', backgroundColor: 'var(--bg-page)', borderRadius: '12px', border: '1px dashed var(--border-subtle)' }}>
            <Award style={{ width: 28, height: 28, color: 'var(--text-muted)', margin: '0 auto 8px' }} />
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>No milestone badges unlocked yet</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Start sharing ads or running campaigns to unlock your first Bronze Pioneer badge!
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '14px' }}>
            {rewards.badges.map((b) => (
              <div
                key={b.id}
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                }}
              >
                <div style={{ fontSize: '24px' }}>{b.badgeIcon}</div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>{b.badgeTitle}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Tier {b.tier ?? '—'} • <DateTime value={b.achievedAt} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Rewards Ledger History */}
      <Card
        className="theme-card"
        style={{
          padding: '24px',
          borderRadius: '16px',
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '16px' }}>
          Points history
        </h3>

        {rewards.recentLedger.length === 0 ? (
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center', padding: '24px' }}>
            No points yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {rewards.recentLedger.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: item.deltaPoints > 0 ? 'var(--color-success-bg)' : 'rgba(212,20,58,0.08)',
                      color: item.deltaPoints > 0 ? 'var(--color-success)' : 'var(--color-crimson)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Coins style={{ width: 16, height: 16 }} />
                  </div>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {item.activityCode}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      <DateTime value={item.createdAt} time /> • State: {item.state}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      color: item.deltaPoints > 0 ? 'var(--color-success)' : 'var(--color-crimson)',
                    }}
                  >
                    {item.deltaPoints > 0 ? `+${item.deltaPoints.toLocaleString()}` : item.deltaPoints.toLocaleString()} pts
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    ≈ ${(Math.abs(item.deltaPoints) / 100).toFixed(2)} USD
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
