'use client';

import React, { use, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sessionFetch } from '@/lib/session';
import { WebsitePolicyReview } from '@/components/console/WebsitePolicyReview';
import { DeliveryReadinessPanel } from '@/components/console/DeliveryReadinessPanel';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ArrowLeft,
  ExternalLink,
  Globe,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Layers,
  History,
  CheckCircle2,
  XCircle,
  X,
} from 'lucide-react';
import { DateTime } from '../../../../../../../../../shared/ui/datetime/DateTime';

export default function AdminWebsiteDetailPage({
  params,
}: {
  params: Promise<{ websiteId: string }>;
}) {
  const router = useRouter();
  const { websiteId } = use(params);

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const [checkingSlotId, setCheckingSlotId] = useState<string | null>(null);
  const [slotCheckMessage, setSlotCheckMessage] = useState<{ id: string; text: string; ok: boolean } | null>(null);

  const [checkingOwnership, setCheckingOwnership] = useState(false);
  const [ownershipResult, setOwnershipResult] = useState<{
    websiteId: string;
    text: string;
    isVerified?: boolean;
    method?: 'dns_txt' | 'html_meta';
    checkedAt?: string;
  } | null>(null);
  const [ownershipDialogOpen, setOwnershipDialogOpen] = useState(false);
  const [pendingRefreshAfterDialog, setPendingRefreshAfterDialog] = useState(false);
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number>(0);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  useEffect(() => {
    const lastAttempt = data?.website?.lastVerificationAttemptAt
      ? new Date(data.website.lastVerificationAttemptAt).getTime()
      : 0;
    if (Number.isFinite(lastAttempt) && lastAttempt > 0) {
      const nextUntil = lastAttempt + 10000;
      if (nextUntil > Date.now()) {
        setCooldownUntilMs((prev) => Math.max(prev, nextUntil));
      }
    }
  }, [data?.website?.lastVerificationAttemptAt]);

  useEffect(() => {
    const sync = () => {
      const remaining = Math.max(0, Math.ceil((cooldownUntilMs - Date.now()) / 1000));
      setCooldownSeconds(remaining);
    };
    sync();
    if (cooldownUntilMs <= Date.now()) return;
    const timer = window.setInterval(sync, 250);
    return () => window.clearInterval(timer);
  }, [cooldownUntilMs]);

  async function checkOwnership(method: 'dns_txt' | 'html_meta') {
    if (checkingOwnership || cooldownSeconds > 0) return;
    setCheckingOwnership(true);
    setOwnershipResult(null);
    try {
      const response = await sessionFetch(`/api/v1/admin/ads/websites/${websiteId}/ownership-retest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method }),
      });
      const result = await response.json();
      if (!response.ok || result.status !== 'success' || typeof result.data?.isVerified !== 'boolean') {
        if (response.status === 429) {
          const secondsMatch = typeof result.message === 'string' ? /wait (\d+) second/i.exec(result.message) : null;
          const waitSeconds = secondsMatch ? Math.min(10, Math.max(1, Number(secondsMatch[1]))) : 10;
          setCooldownUntilMs(Date.now() + waitSeconds * 1000);
        }
        throw new Error(typeof result.message === 'string' ? result.message : 'Ownership check unavailable.');
      }
      setCooldownUntilMs(Date.now() + 10000);
      const isVerified = result.data.isVerified === true;
      const text = isVerified
        ? 'Domain ownership verified and recorded for 30 days.'
        : result.data.errorMessage || 'The verification record did not match.';
      if (result.data.website) {
        setData((prev: any) => (prev ? { ...prev, website: { ...prev.website, ...result.data.website } } : prev));
      }
      setOwnershipResult({ websiteId, text, isVerified, method, checkedAt: result.data.checkedAt });
      setPendingRefreshAfterDialog(true);
      setOwnershipDialogOpen(true);
    } catch (err) {
      setOwnershipResult({
        websiteId,
        text: err instanceof Error ? err.message : 'Ownership check unavailable.',
        isVerified: false,
        method,
      });
      setOwnershipDialogOpen(true);
    } finally {
      setCheckingOwnership(false);
    }
  }

  function handleDismissOwnershipDialog() {
    setOwnershipDialogOpen(false);
    if (pendingRefreshAfterDialog) {
      setPendingRefreshAfterDialog(false);
      setRefreshCount((value) => value + 1);
    }
  }

  async function handleCheckSlot(slotId: string) {
    setCheckingSlotId(slotId);
    setSlotCheckMessage(null);
    try {
      const res = await sessionFetch(`/api/v1/admin/ads/slots/${slotId}/check-installation`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || `Check failed with HTTP ${res.status}`);
      }
      setSlotCheckMessage({
        id: slotId,
        text: json.data?.diagnostic || `Status: ${json.data?.installationStatus}`,
        ok: json.data?.isInstalled === true || json.data?.installationStatus === 'verified',
      });
      setRefreshCount((v) => v + 1);
    } catch (err) {
      setSlotCheckMessage({
        id: slotId,
        text: err instanceof Error ? err.message : 'Failed to verify slot installation',
        ok: false,
      });
    } finally {
      setCheckingSlotId(null);
    }
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    sessionFetch(`/api/v1/admin/ads/websites/${websiteId}`)
      .then(async res => {
        if (!res.ok) throw new Error(`Failed to load website inspection data (HTTP ${res.status}).`);
        const json = await res.json();
        if (json.status !== 'success' || !json.data) throw new Error('Invalid website payload.');
        if (active) {
          setData(json.data);
          setLoading(false);
        }
      })
      .catch(err => {
        if (active) {
          setError(err.message || 'Could not load website inspection.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [websiteId, refreshCount]);

  // A refresh keeps the current details on screen.
  if (loading && !data) {
    return (
      <section className="cf-moderation" aria-label="Loading website inspection">
        <p role="status">Loading website review details…</p>
      </section>
    );
  }

  if (error || !data?.website) {
    return (
      <section className="cf-moderation" aria-label="Website error">
        <header>
          <Button variant="ghost" size="sm" onClick={() => router.back()} style={{ paddingLeft: 0 }}>
            <ArrowLeft style={{ width: 16, height: 16, marginRight: 6 }} />
            Back to Website Approvals
          </Button>
          <h1 style={{ color: 'var(--color-crimson)' }}>Website Unavailable</h1>
          <p>{error || 'Website not found.'}</p>
        </header>
      </section>
    );
  }

  const { website, slots, history, readiness } = data;
  const renewalDue = website.verificationExpiresAt ? new Date(website.verificationExpiresAt).getTime() <= Date.now() : false;
  const isOwnershipVerified = website.verificationStatus === 'verified' && Boolean(website.verificationExpiresAt);
  const isPolicyApproved = website.policyStatus === 'approved' && website.isActive && !website.isSuspended;
  const hasReadySlot = slots.some((slot: { isActive: boolean; lifecycleStatus: string; installationStatus: string }) =>
    slot.isActive && slot.lifecycleStatus === 'active' && slot.installationStatus === 'verified');
  const paidBlock = website.isSuspended ? 'Website deactivated'
    : !isOwnershipVerified ? 'Current domain ownership proof required'
    : !isPolicyApproved ? 'Staff suitability approval required'
    : !hasReadySlot ? 'No active slot with verified code'
    : null;

  return (
    <section className="cf-moderation" aria-label="Website review and approval">
      <header style={{ marginBottom: '24px' }}>
        <div style={{ marginBottom: '12px' }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/admin/websites/review')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              paddingLeft: 0,
              color: 'var(--text-secondary, #475569)',
              fontWeight: 500,
            }}
          >
            <ArrowLeft style={{ width: 16, height: 16 }} />
            Back to Website Approvals Directory
          </Button>
        </div>

        <p className="cf-mod-eyebrow">Advertising operations · Supply Policy Inspection</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div>
            <h1 style={{ margin: '4px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Globe style={{ width: 24, height: 24, color: 'var(--color-crimson)' }} />
              {website.domain}
            </h1>
            <p style={{ margin: 0, color: 'var(--text-muted, #64748B)', fontFamily: 'monospace', fontSize: '13px' }}>
              URL: {website.url} · Publisher: {website.promoterEmail || website.promoterId}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link
              href={`/admin/websites/${website.id}/performance`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--color-crimson, #D4143A)',
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid var(--border-subtle, #E2E8F0)',
                backgroundColor: 'var(--bg-surface, #F8FAFC)',
                textDecoration: 'none',
              }}
            >
              <span>View Traffic Performance</span>
              <ExternalLink style={{ width: 12, height: 12 }} />
            </Link>
          </div>
        </div>
      </header>

      {/* Overview Status Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '28px' }}>
        <div style={{ padding: '16px', backgroundColor: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #64748B)', fontWeight: 500 }}>Domain Ownership</div>
          <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            {isOwnershipVerified ? <CheckCircle2 size={18} color="var(--color-success, #10B981)" /> : <XCircle size={18} color="var(--color-error, #EF4444)" />}
            <span style={{ fontWeight: 700, fontSize: '15px', color: isOwnershipVerified ? 'var(--color-success)' : 'var(--color-error)' }}>
              {isOwnershipVerified ? 'Verified' : 'Unverified'}
            </span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            {isOwnershipVerified ? renewalDue ? 'Ownership confirmed. An automatic recheck is due.' : 'Domain ownership confirmed.' : 'Requires publisher DNS/HTML token.'}
          </div>
        </div>

        <div style={{ padding: '16px', backgroundColor: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #64748B)', fontWeight: 500 }}>Suitability Policy</div>
          <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            {isPolicyApproved ? <ShieldCheck size={18} color="var(--color-success, #10B981)" /> : <Clock size={18} color="var(--color-warning, #D97706)" />}
            <span style={{ fontWeight: 700, fontSize: '15px', textTransform: 'capitalize' }}>
              {website.isSuspended ? 'Deactivated' : ['testing', 'pending_approval', 'unverified'].includes(website.policyStatus) ? 'Pending' : website.policyStatus.replaceAll('_', ' ')}
            </span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Policy Revision {website.policyRevision}
          </div>
        </div>

        <div style={{ padding: '16px', backgroundColor: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #64748B)', fontWeight: 500 }}>Paid Ad Eligibility</div>
          <div style={{ marginTop: '6px', fontWeight: 700, fontSize: '15px', color: !paidBlock ? 'var(--color-success)' : 'var(--color-warning)' }}>
            {!paidBlock ? 'Website checks passed' : 'Blocked'}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            {paidBlock || 'Delivery evaluates the remaining gates per request.'}
          </div>
        </div>

        <div style={{ padding: '16px', backgroundColor: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #64748B)', fontWeight: 500 }}>Configured Ad Slots</div>
          <div style={{ marginTop: '6px', fontWeight: 700, fontSize: '15px' }}>
            {slots.length} Slots
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            {slots.filter((s: any) => s.isActive).length} active · {slots.filter((s: any) => s.installationStatus === 'verified').length} verified code
          </div>
        </div>
      </div>

      {/* Section 1: Domain Ownership Proof Details */}
      <div style={{ padding: '20px', backgroundColor: 'var(--bg-surface)', borderRadius: '12px', border: '1px solid var(--border-subtle)', marginBottom: '24px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, margin: '0 0 12px 0' }}>Domain Ownership Verification Evidence</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <Button type="button" variant="outline" disabled={checkingOwnership || cooldownSeconds > 0} onClick={() => void checkOwnership('dns_txt')}>
            {cooldownSeconds > 0 ? `Check TXT (${cooldownSeconds}s)` : 'Check TXT'}
          </Button>
          <Button type="button" variant="outline" disabled={checkingOwnership || cooldownSeconds > 0} onClick={() => void checkOwnership('html_meta')}>
            {cooldownSeconds > 0 ? `Check HTML meta (${cooldownSeconds}s)` : 'Check HTML meta'}
          </Button>
        </div>
        <p role="status" className="cf-muted">
          {checkingOwnership
            ? 'Checking website ownership…'
            : ownershipResult?.websiteId === websiteId
              ? ownershipResult.text
              : cooldownSeconds > 0
                ? `Verification cooldown active. Wait ${cooldownSeconds} second${cooldownSeconds === 1 ? '' : 's'} before checking again.`
                : null}
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '16px', fontSize: '13px' }}>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>Verification Method:</span>
            <div style={{ fontWeight: 600, marginTop: '2px' }}>{website.verificationMethod === 'dns_txt' ? 'DNS TXT Record' : 'HTML Meta Tag'}</div>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>Verification Token:</span>
            <div style={{ fontFamily: 'monospace', fontWeight: 600, marginTop: '2px', wordBreak: 'break-all' }}>{website.verificationToken}</div>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>Verified At:</span>
            <div style={{ marginTop: '2px' }}>{website.verifiedAt ? <DateTime value={website.verifiedAt} time /> : 'Never verified'}</div>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>Token Expiry:</span>
            <div style={{ marginTop: '2px', color: renewalDue ? 'var(--color-error)' : 'inherit' }}>
              {website.verificationExpiresAt ? <DateTime value={website.verificationExpiresAt} time /> : 'No recheck date recorded'}
              {renewalDue && ' (RECHECK DUE)'}
            </div>
          </div>
        </div>
      </div>

      <Dialog.Root
        open={ownershipDialogOpen && ownershipResult?.websiteId === websiteId}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) handleDismissOwnershipDialog();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.55)',
              backdropFilter: 'blur(2px)',
              zIndex: 1000,
            }}
          />
          <Dialog.Content
            style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: 'min(92vw, 480px)',
              boxSizing: 'border-box',
              maxHeight: 'calc(100dvh - 32px)',
              overflowY: 'auto',
              overflowWrap: 'anywhere',
              backgroundColor: 'var(--bg-surface, #FFFFFF)',
              color: 'var(--text-primary, #0F172A)',
              borderRadius: '14px',
              border: '1px solid var(--border-subtle, #E2E8F0)',
              boxShadow: 'var(--shadow-lg, 0 20px 25px -5px rgba(0, 0, 0, 0.15))',
              padding: '24px',
              zIndex: 1001,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {ownershipResult?.isVerified ? (
                  <CheckCircle2 size={22} color="var(--color-success, #10B981)" />
                ) : (
                  <XCircle size={22} color="var(--color-error, #EF4444)" />
                )}
                <Dialog.Title style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
                  {ownershipResult?.isVerified ? 'Domain Ownership Verified' : 'Domain Ownership Check Failed'}
                </Dialog.Title>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close check results dialog"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-muted, #64748B)',
                    padding: '4px',
                    borderRadius: '6px',
                  }}
                >
                  <X size={18} />
                </button>
              </Dialog.Close>
            </div>

            <Dialog.Description
              style={{
                margin: '0 0 16px 0',
                fontSize: '14px',
                lineHeight: 1.5,
                color: ownershipResult?.isVerified ? 'var(--color-success, #10B981)' : 'var(--color-error, #EF4444)',
                fontWeight: 600,
              }}
            >
              {ownershipResult?.text}
            </Dialog.Description>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-elevated, #F8FAFC)',
                border: '1px solid var(--border-subtle, #E2E8F0)',
                fontSize: '12px',
                display: 'grid',
                gap: '8px',
                marginBottom: '20px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'var(--text-muted, #64748B)' }}>Domain:</span>
                <span style={{ fontWeight: 600 }}>{website.domain}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'var(--text-muted, #64748B)' }}>Check Method:</span>
                <span style={{ fontWeight: 600 }}>
                  {ownershipResult?.method === 'dns_txt' ? 'DNS TXT Record' : 'HTML Meta Tag'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'var(--text-muted, #64748B)' }}>Expected Token:</span>
                <code style={{ fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all' }}>{website.verificationToken}</code>
              </div>
              {ownershipResult?.checkedAt && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: 'var(--text-muted, #64748B)' }}>Checked At:</span>
                  <span><DateTime value={ownershipResult.checkedAt} time /></span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="button" onClick={handleDismissOwnershipDialog}>
                Confirm &amp; Close
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Section 2: The only place staff approve, reject or suspend a website */}
      <div style={{ marginBottom: '28px' }}>
        <WebsitePolicyReview
          websiteId={website.id}
          currentPolicy={website.policyStatus}
          policyRevision={website.policyRevision}
          ownershipVerified={isOwnershipVerified}
          onSaved={() => setRefreshCount(v => v + 1)}
        />
      </div>

      {/* Section 3: Associated Ad Slots */}
      <div style={{ marginBottom: '28px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px' }}>Associated Ad Slots ({slots.length})</h2>
        {slots.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No ad slots configured on this website yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Slot Name & Tag</TableHead>
                <TableHead>Format & Dimensions</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Installation Status</TableHead>
                <TableHead>Lifecycle</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slots.map((slot: any) => (
                <TableRow key={slot.id}>
                  <TableCell>
                    <div style={{ fontWeight: 600 }}>{slot.name}</div>
                    <div style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--text-muted)' }}>{slot.slotTagId}</div>
                  </TableCell>
                  <TableCell>
                    <div style={{ textTransform: 'capitalize' }}>{slot.format}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {slot.responsive ? 'Responsive' : `${slot.width} × ${slot.height} px`}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span style={{ fontSize: '12px', textTransform: 'capitalize' }}>{slot.slotType}</span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      style={{
                        fontSize: '11px',
                        backgroundColor: slot.installationStatus === 'verified' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                        color: slot.installationStatus === 'verified' ? 'var(--color-success)' : 'var(--color-warning)',
                      }}
                    >
                      {slot.installationStatus.toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span style={{ fontSize: '12px', textTransform: 'capitalize' }}>{slot.lifecycleStatus}</span>
                  </TableCell>
                  <TableCell className="text-right space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={checkingSlotId === slot.id}
                      onClick={() => handleCheckSlot(slot.id)}
                      style={{ fontSize: '11px', height: '28px', padding: '0 8px' }}
                    >
                      {checkingSlotId === slot.id ? 'Checking...' : 'Check Install'}
                    </Button>
                    <Link
                      href={`/admin/ad-slots/${slot.id}`}
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: 'var(--color-crimson)',
                        textDecoration: 'none',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-subtle)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    >
                      Inspect Slot
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {slotCheckMessage && (
          <div
            style={{
              marginTop: '12px',
              padding: '10px 14px',
              borderRadius: '6px',
              fontSize: '12px',
              backgroundColor: slotCheckMessage.ok ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
              border: `1px solid ${slotCheckMessage.ok ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
              color: slotCheckMessage.ok ? 'var(--color-success)' : 'var(--color-danger, #ef4444)',
            }}
          >
            <strong>Slot Verification Result:</strong> {slotCheckMessage.text}
          </div>
        )}
      </div>

      {/* Section 4: Paid Delivery Readiness Gates */}
      {readiness && (
        <div style={{ marginBottom: '28px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px' }}>Paid Delivery Readiness Assessment</h2>
          <DeliveryReadinessPanel report={readiness} canAct={false} />
        </div>
      )}

      {/* Section 5: Immutable Audit Ledger */}
      <div>
        <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px' }}>Policy Decision Audit History ({history.length})</h2>
        {history.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No recorded state transitions for this website.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor / Role</TableHead>
                <TableHead>Transition</TableHead>
                <TableHead>Reviewer Note / Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((entry: any) => (
                <TableRow key={entry.id}>
                  <TableCell style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <DateTime value={entry.createdAt} time />
                  </TableCell>
                  <TableCell style={{ fontSize: '12px' }}>
                    <div style={{ fontWeight: 500 }}>{entry.actorRole || 'staff'}</div>
                    <div style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                      {entry.actorId ? String(entry.actorId).slice(0, 8) + '…' : 'system'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span style={{ fontSize: '12px', fontFamily: 'monospace' }}>
                      {entry.fromState || 'initial'} → <strong style={{ color: 'var(--color-crimson)' }}>{entry.toState}</strong>
                    </span>
                  </TableCell>
                  <TableCell style={{ fontSize: '12px', maxWidth: '300px' }}>
                    {entry.reason || 'No note recorded'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </section>
  );
}

