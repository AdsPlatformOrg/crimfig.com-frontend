'use client';

import { ActionFeedback } from '@/components/ui/action-feedback';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Award, Coins, Trophy } from 'lucide-react';
import { sessionFetch } from '../../lib/session';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Checkbox } from '../ui/checkbox';
import styles from './AdvertiserMilestonesCard.module.css';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';

interface MilestoneDefinition {
  tier: string;
  title: string;
  requirement: string;
  state: string;
  claimed?: boolean;
  isPrestige?: boolean;
  cumulativeSpendTargetCents?: number;
  bonusCreditCents?: number;
}

interface Rewards {
  policyVersion: string;
  evaluatedAt: string;
  monetaryProgram: {
    status: string;
    bonusClaimsEnabled?: boolean;
    bonusDeliveryEnabled?: boolean;
    reason: string;
  };
  progress: {
    totalCampaigns: number;
    completedCampaignsAwaitingVerification: number;
    verifiedCompletedCampaigns: number | null;
    eligibleClearedSpendCents: number | null;
    tenureMonths?: number;
    complianceClean?: boolean;
    explanation: string;
  };
  definitions: MilestoneDefinition[];
  badges?: { id: string; tier: string; achievedAt: string; state: string }[];
  bonusWallet?: {
    availableBonusCreditCents: number;
    reservedBonusCreditCents: number;
    consumedBonusCreditCents: number;
    lifetimeClaimedCents: number;
    claims: {
      id: string;
      milestoneId: string;
      creditCents: number;
      remainingCreditCents: number;
      reservedCreditCents: number;
      consumedCreditCents: number;
      state: string;
      claimedAt: string;
    }[];
  };
  achievements: {
    id: string;
    badgeTitle: string;
    achievedAt: string;
    bonusCreditCents: number;
    bonusCreditRemainingCents: number;
    creditExpiresAt: string | null;
    isClawedBack: boolean;
    status: string;
  }[];
}

const usd = (cents: number) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
  }).format(cents / 100);

const milestoneStates: Record<string, string> = {
  CLAIMED: 'Credit claimed',
  CLAIMABLE: 'Ready to claim',
  WAITING: 'You can claim this soon',
  EARNED: 'Earned Badge',
  QUALIFIED: 'Qualification verified',
  IN_PROGRESS: 'In Progress',
  PENDING_CLEARANCE: 'Pending verification',
  UNDER_INVESTIGATION: 'Under review',
  LOCKED: 'Locked',
};

const creditStates: Record<string, string> = { available: 'Available', exhausted: 'Used up' };

/** A campaign needs at least this much credit. */
const MIN_CAMPAIGN_CREDIT_CENTS = 500;

const completedStates = ['CLAIMED', 'CLAIMABLE', 'WAITING', 'EARNED', 'QUALIFIED'];

/** Only spend is measured here. A milestone can still need account age or a clean record after its target is reached. */
function SpendProgress({ title, spend, target }: { title: string; spend: number | null; target: number }) {
  if (spend === null) return null;
  return (
    <div className={styles.progress}>
      <progress aria-label={`${title}: counted ad spend`} value={Math.min(spend, target)} max={target} />
      <span>{spend < target ? `${usd(spend)} of ${usd(target)}` : 'Spend target reached'}</span>
    </div>
  );
}

export function AdvertiserMilestonesCard() {
  const [rewards, setRewards] = useState<Rewards>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [claimingTier, setClaimingTier] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);
  const [claimWaiting, setClaimWaiting] = useState(false);
  const claimRequestIds = useRef<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    setFailed(false);
    async function loadRewards() {
      try {
        const response = await sessionFetch('/api/v1/advertiser/milestones');
        if (!response.ok) throw new Error('Rewards request failed');
        const result = await response.json();
        const data = result.data;
        if (
          result.status !== 'success' ||
          !data?.progress ||
          !Array.isArray(data.definitions) ||
          !Array.isArray(data.achievements) ||
          !data.monetaryProgram
        ) {
          throw new Error('Rewards unavailable');
        }
        if (active) setRewards(data);
      } catch {
        if (active) setFailed(true);
      }
    }
    void loadRewards();
    return () => {
      active = false;
    };
  }, [attempt]);

  async function handleClaim(milestoneId: string) {
    if (!acceptTerms) {
      setClaimError('Please confirm the non-withdrawable Bonus Ad Credit terms above before claiming.');
      return;
    }
    setClaimError(null);
    setClaimSuccess(null);
    setClaimWaiting(false);
    setClaimingTier(milestoneId);
    const requestId =
      claimRequestIds.current[milestoneId] ??
      (claimRequestIds.current[milestoneId] = crypto.randomUUID());

    try {
      const response = await sessionFetch('/api/v1/advertiser/milestones/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestoneId, requestId, acceptTerms: true }),
      });
      const result = await response.json().catch(() => null);
      if (result?.code === 'CLAIM_WAITING') {
        setClaimWaiting(true);
        setRewards(current => current && { ...current, definitions: current.definitions.map(item => item.tier === milestoneId ? { ...item, state: 'WAITING' } : item) });
        return;
      }
      if (!response.ok || result?.status !== 'success' || !result.data) {
        throw new Error(result?.message || `Claim failed (${response.status})`);
      }
      const updated: Rewards = result.data;
      setRewards(updated);
      const amount = updated.bonusWallet?.claims?.find(claim => claim.milestoneId === milestoneId)?.creditCents;
      setClaimSuccess(amount === undefined ? 'Your credit never expires.' : `${usd(amount)} claimed. Your credit never expires.`);
    } catch (e) {
      setClaimError(e instanceof Error ? e.message : 'Unable to claim bonus credit');
    } finally {
      setClaimingTier(null);
    }
  }

  return (
    <section className={styles.rewards} aria-labelledby="advertiser-rewards-heading">
      <header className={styles.header}>
        <div>
          <h1 id="advertiser-rewards-heading">Advertiser Rewards</h1>
          <p>Earn Bonus Ad Credit and badges as your eligible ad spend grows.</p>
        </div>
      </header>

      {failed && (
        <ActionFeedback
          variant="destructive"
          title="Rewards status is temporarily unavailable"
          action={<Button variant="outline" size="sm" onClick={() => setAttempt(value => value + 1)}>Try again</Button>}
        />
      )}
      {!rewards && !failed && <p role="status">Loading rewards status…</p>}

      {rewards && (
        <>
          <Card>
            <CardContent className={styles.content}>
              <h2>Progress</h2>
              <dl className={styles.summary}>
                <div>
                  <dt>Campaigns</dt>
                  <dd>{rewards.progress.totalCampaigns}</dd>
                </div>
                <div>
                  <dt>Completed campaigns under review</dt>
                  <dd>{rewards.progress.completedCampaignsAwaitingVerification}</dd>
                </div>
                <div>
                  <dt>Verified completed campaigns</dt>
                  <dd>{rewards.progress.verifiedCompletedCampaigns ?? 'Pending verification'}</dd>
                </div>
                <div>
                  <dt>Ad spend that counts toward rewards</dt>
                  <dd>
                    {rewards.progress.eligibleClearedSpendCents === null
                      ? 'Pending verification'
                      : usd(rewards.progress.eligibleClearedSpendCents)}
                  </dd>
                </div>
              </dl>
              <p>{rewards.progress.explanation}</p>
            </CardContent>
          </Card>

          {rewards.bonusWallet && (
            <Card>
              <CardContent className={styles.content}>
                <h2>Bonus credit</h2>
                <dl className={styles.summary}>
                  <div>
                    <dt>Available Bonus Ad Credit</dt>
                    <dd>{usd(rewards.bonusWallet.availableBonusCreditCents)}</dd>
                  </div>
                  <div>
                    <dt>Set aside for bonus campaigns</dt>
                    <dd>{usd(rewards.bonusWallet.reservedBonusCreditCents)}</dd>
                  </div>
                  <div>
                    <dt>Total Bonus Ad Credit claimed</dt>
                    <dd>{usd(rewards.bonusWallet.lifetimeClaimedCents)}</dd>
                  </div>
                </dl>
                {rewards.bonusWallet.availableBonusCreditCents >= MIN_CAMPAIGN_CREDIT_CENTS ? (
                  <Button asChild><Link href="/campaigns/new?credit=1">Use it on a campaign</Link></Button>
                ) : rewards.bonusWallet.availableBonusCreditCents > 0 && (
                  <p>A campaign needs at least {usd(MIN_CAMPAIGN_CREDIT_CENTS)} of credit.</p>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className={styles.content}>
              <h2>How Bonus Ad Credit works</h2>
              <p>{rewards.monetaryProgram.reason}</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className={styles.content}>
              <h2>Reward milestones</h2>
              <p>Each milestone offers a one-time credit. Prestige milestones also earn a permanent badge.</p>
              {rewards.definitions.some(({ state }) => state === 'CLAIMABLE') && (
                <Checkbox
                  className={styles.terms}
                  checked={acceptTerms}
                  onChange={event => setAcceptTerms(event.target.checked)}
                  label="I accept that claimed credit never expires. I can use it for ads in eligible space left after paid campaigns. I can’t withdraw or transfer it."
                  hint="Accept these terms to claim a credit."
                />
              )}
              {claimError && (
                <ActionFeedback variant="destructive" title="Could not claim Bonus Ad Credit">{claimError}</ActionFeedback>
              )}
              {claimSuccess && (
                <ActionFeedback variant="success" title="Bonus Ad Credit claimed">{claimSuccess}</ActionFeedback>
              )}
              {claimWaiting && (
                <ActionFeedback variant="info" title="You can claim this soon">We saved your place and will email you when it is ready.</ActionFeedback>
              )}
              <ul className={styles.list} role="list">
                {rewards.definitions.map(({
                  tier,
                  title,
                  requirement,
                  state,
                  isPrestige,
                  bonusCreditCents,
                  cumulativeSpendTargetCents,
                }) => (
                  <li key={tier} className={styles.trophy}>
                    <span className={styles.emblem}>
                      {isPrestige || tier.startsWith('PRESTIGE') ? (
                        <Trophy size={24} aria-hidden="true" />
                      ) : (
                        <Award size={24} aria-hidden="true" />
                      )}
                    </span>
                    <div className={styles.details}>
                      <h3>{title}</h3>
                      <p>{requirement}</p>
                      {typeof bonusCreditCents === 'number' && <p>Bonus Ad Credit {usd(bonusCreditCents)}</p>}
                      {!completedStates.includes(state) && !!cumulativeSpendTargetCents && (
                        <SpendProgress title={title} spend={rewards.progress.eligibleClearedSpendCents} target={cumulativeSpendTargetCents} />
                      )}
                    </div>
                    <div className={styles.actions}>
                      <Badge variant={state === 'CLAIMED' || state === 'EARNED' ? 'success' : 'outline'}>
                        {milestoneStates[state] ?? 'Unavailable'}
                      </Badge>
                      {state === 'CLAIMABLE' && (
                        <Button
                          size="sm"
                          loading={claimingTier === tier}
                          disabled={claimingTier !== null || !acceptTerms}
                          onClick={() => void handleClaim(tier)}
                        >
                          <Coins size={14} aria-hidden="true" />
                          {claimingTier === tier
                            ? 'Claiming…'
                            : `Claim ${typeof bonusCreditCents === 'number' ? usd(bonusCreditCents) : 'Credit'}`}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {!!rewards.bonusWallet?.claims?.length && (
            <Card>
              <CardContent className={styles.content}>
                <h2>Claimed Bonus Ad Credits</h2>
                <ul className={styles.list}>
                  {rewards.bonusWallet.claims.map(claim => (
                    <li key={claim.id} className={styles.history}>
                      <div className={styles.details}>
                        <h3>
                          {rewards.definitions.find(d => d.tier === claim.milestoneId)?.title ?? claim.milestoneId}
                        </h3>
                        <p>
                          Claimed <DateTime value={claim.claimedAt} /> · Total {usd(claim.creditCents)} · Remaining{' '}
                          {usd(claim.remainingCreditCents)} · Reserved {usd(claim.reservedCreditCents)} · Used{' '}
                          {usd(claim.consumedCreditCents)} · No expiry
                        </p>
                      </div>
                      <Badge variant="outline">{creditStates[claim.state] ?? 'Under review'}</Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {!!rewards.badges?.length && (
            <Card>
              <CardContent className={styles.content}>
                <h2>Earned badges</h2>
                <ul className={styles.list}>
                  {rewards.badges.map(badge => (
                    <li key={badge.id} className={styles.history}>
                      <div className={styles.details}>
                        <h3>
                          {rewards.definitions.find(definition => definition.tier === badge.tier)?.title ??
                            'Advertiser achievement'}
                        </h3>
                        <p>First earned <DateTime value={badge.achievedAt} /></p>
                      </div>
                      <Badge variant="outline">
                        {badge.state === 'qualified'
                          ? 'Earned Badge'
                          : badge.state === 'revoked'
                            ? 'Eligibility revoked'
                            : 'Under review'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {rewards.achievements.length > 0 && (
            <Card>
              <CardContent className={styles.content}>
                <h2>Legacy recorded awards</h2>
                <ul className={styles.list}>
                  {rewards.achievements.map(award => (
                    <li key={award.id} className={styles.history}>
                      <div className={styles.details}>
                        <h3>{award.badgeTitle}</h3>
                        <p>
                          <DateTime value={award.achievedAt} /> · Recorded award {usd(award.bonusCreditCents)}
                        </p>
                        <p>
                          Recorded remaining credit {usd(award.bonusCreditRemainingCents)}
                          {award.creditExpiresAt ? <> · Expires <DateTime value={award.creditExpiresAt} /></> : ''}
                        </p>
                      </div>
                      <Badge variant="outline">{award.isClawedBack ? 'Reversed · Review required' : 'Under review'}</Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          <p>Updated <DateTime value={rewards.evaluatedAt} time /></p>
        </>
      )}
    </section>
  );
}
