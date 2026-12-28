'use client';

import { ActionFeedback } from '@/components/ui/action-feedback';
import reflow from '@/components/console/WorkspaceReflow.module.css';

import React, { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Globe,
  ArrowLeft,
  ShieldAlert,
  Copy,
  Check,
  Code2,
  ExternalLink,
  Loader2,
  Sparkles,
  Plus,
  Layers,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  X,
  FileCode,
} from 'lucide-react';
import { loadWebsites, verifyWebsite, type WebsiteProofMethod } from '@/lib/campaigns-api';
import { sessionFetch } from '@/lib/session';
import { apiData } from '@/lib/api-data';
import { houseRewardEligibility } from '@/lib/cfig-format';
import {
  generateCrimFigVerifyMetaTag,
} from '@/components/CrimFigAdSlot';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { WordPressConnection } from '@/components/console/WordPressConnection';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { DateTime } from '../../../../../../../../shared/ui/datetime/DateTime';

const successBadge = { color: 'var(--color-success)', backgroundColor: 'var(--color-success-bg)' };

interface PromoterWebsite {
  ownershipChecks?:Partial<Record<WebsiteProofMethod,{status:'verified'|'not_verified'|'expired';checkedAt?:string|null}>>;
  id: string;
  domain: string;
  url: string;
  verificationToken: string;
  verificationMethod: 'html_file_and_meta_tag' | 'dns_txt';
  verificationStatus?: string;
  verificationExpiresAt?: string;
  isSuspended?: boolean;
  isActive?: boolean;
  verificationErrorMessage?: string | null;
  policyStatus?: string;
  policyRevision?: number;
  isVerified: boolean;
  lastPingAt: string;
  activePlacementCount: number;
}

interface PublisherSlot {
  id: string;
  websiteId: string;
  name: string;
  slotType: 'network' | 'consideration' | 'direct' | 'hybrid';
  format?: string;
  width?: number;
  height?: number;
  lifecycleStatus?: string;
  installationStatus?: string;
  isActive?: boolean;
}

export default function PromoterWebsiteDetailPage({
  params,
}: {
  params: Promise<{ websiteId: string }>;
}) {
  const { websiteId } = use(params);
  return <WebsiteDetail key={websiteId} websiteId={websiteId} />;
}

function WebsiteDetail({ websiteId }: { websiteId: string }) {
  const router = useRouter();
  const detailRequest = useRef(0);
  const slotRequest = useRef(0);
  const copyRequest = useRef(0);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [copyFallback, setCopyFallback] = useState<string | null>(null);
  const [slotState, setSlotState] = useState<'loading' | 'ready' | 'failed'>('loading');

  const [website, setWebsite] = useState<PromoterWebsite | null>(null);
  const [slots, setSlots] = useState<PublisherSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Verification & Copy actions
  const verificationInFlight = useRef(false);
  const [verifying, setVerifying] = useState<WebsiteProofMethod | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [verificationResultDialog, setVerificationResultDialog] = useState<{
    open: boolean;
    isVerified: boolean;
    message: string;
  }>({ open: false, isVerified: false, message: '' });

  // Policy Review submission
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccessMessage, setReviewSuccessMessage] = useState<string | null>(null);

  // Embed Code Modal

  const loadSlots = async () => {
    const request = ++slotRequest.current;
    setSlots([]);
    setSlotState('loading');
    try {
      const response = await sessionFetch(`/api/v1/publisher/websites/${encodeURIComponent(websiteId)}/slots`);
      if (!response.ok) throw new Error('Slots unavailable');
      const { data } = await response.json();
      if (!Array.isArray(data)) throw new Error('Invalid slots response');
      if (request !== slotRequest.current) return;
      setSlots(data);
      setSlotState('ready');
    } catch {
      if (request === slotRequest.current) setSlotState('failed');
    }
  };

  const loadData = async () => {
    const request = ++detailRequest.current;
    setLoading(true);
    setError(null);
    try {
      const sites = await loadWebsites();
      if (request !== detailRequest.current) return;
      const currentSite = sites.find((site) => site.id === websiteId);
      if (!currentSite) {
        setError('Website not found.');
        return;
      }
      setWebsite(currentSite);
      void loadSlots();
    } catch (err) {
      if (request === detailRequest.current) {
        setError(err instanceof Error ? err.message : 'Failed to load website details.');
      }
    } finally {
      if (request === detailRequest.current) setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    return () => {
      detailRequest.current++;
      slotRequest.current++;
      copyRequest.current++;
      clearTimeout(copyTimer.current);
    };
    // The keyed detail view remounts when the website changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopy = async (text: string, id: string) => {
    const request = ++copyRequest.current;
    clearTimeout(copyTimer.current);
    setCopiedToken(null);
    setCopyFallback(null);
    try {
      await navigator.clipboard.writeText(text);
      if (request !== copyRequest.current) return;
      setCopiedToken(id);
      copyTimer.current = setTimeout(() => setCopiedToken(null), 2500);
    } catch {
      if (request === copyRequest.current) setCopyFallback(text);
    }
  };

  const handleTriggerVerification = async (method: WebsiteProofMethod) => {
    if (!website || verificationInFlight.current) return;
    verificationInFlight.current = true;
    setVerifying(method);
    const methodLabel = method === 'dns_txt' ? 'DNS TXT' : 'HTML Meta Tag';
    try {
      const outcome = await verifyWebsite(website.id, method);
      const isOk = outcome.isVerified === true;
      const msg = isOk
        ? `Domain ownership for "${website.domain}" was verified successfully!`
        : outcome.error || 'Verification check failed. Ensure the DNS TXT record or HTML meta tag is correctly published and publicly accessible.';

      setVerificationResultDialog({
        open: true,
        isVerified: isOk,
        message: `${methodLabel}: ${msg}`,
      });

      await loadData();
    } catch (err) {
      setVerificationResultDialog({
        open: true,
        isVerified: false,
        message: `${methodLabel}: ${err instanceof Error ? err.message : 'Verification check could not be completed.'}`,
      });
    } finally {
      verificationInFlight.current = false;
      setVerifying(null);
    }
  };

  const handleSubmitForReview = async () => {
    if (!website || submittingReview) return;
    setSubmittingReview(true);
    setReviewSuccessMessage(null);
    try {
      await apiData(`/api/v1/promoters/websites/${website.id}/submit-review`, { method: 'POST' });
      setReviewSuccessMessage('Website sent for review.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit website for review.');
    } finally {
      setSubmittingReview(false);
    }
  };


  if (loading) {
    return (
      <div style={{ padding: '24px 0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Loading website details...</p>
      </div>
    );
  }

  if (error || !website) {
    return (
      <div style={{ padding: '24px 0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Button variant="ghost" size="sm" onClick={() => router.push('/promoter/websites')} style={{ width: 'fit-content', paddingLeft: 0 }}>
          <ArrowLeft style={{ width: 16, height: 16, marginRight: 6 }} /> Back to Registered Websites
        </Button>
        <div
          role="alert"
          style={{
            padding: '16px',
            borderRadius: '8px',
            backgroundColor: 'var(--color-error-bg)',
            color: 'var(--color-error)',
            fontSize: '14px',
            border: '1px solid rgba(220, 38, 38, 0.25)',
          }}
        >
          {error || 'Website not found.'}
        </div>
      </div>
    );
  }

  const renewalDue = Boolean(website.verificationExpiresAt && Date.parse(website.verificationExpiresAt) <= Date.now());
  const isOwnershipVerified = website.isVerified;
  const htmlStatus=(website.ownershipChecks?.html_meta?.status??(isOwnershipVerified&&website.verificationMethod==='html_file_and_meta_tag'?'verified':'not_verified'));
  const dnsStatus=(website.ownershipChecks?.dns_txt?.status??(isOwnershipVerified&&website.verificationMethod==='dns_txt'?'verified':'not_verified'));

  return (
    <div className={reflow.content} style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '40px' }}>
      {copyFallback !== null && (
        <label style={{ display: 'grid', gap: 6 }} role="alert">
          Copy manually
          <textarea readOnly value={copyFallback} rows={3} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
      {/* Navigation header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/promoter/websites')}
          style={{ paddingLeft: 0, marginBottom: '8px', color: 'var(--text-secondary)' }}
        >
          <ArrowLeft style={{ width: 15, height: 15, marginRight: 6 }} /> Back to Registered Websites
        </Button>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ minWidth: 0, maxWidth: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Globe aria-hidden="true" style={{ width: 24, height: 24, flexShrink: 0, color: 'var(--color-crimson)' }} />
              <h1 className="cf-page-title" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {website.domain}
              </h1>
              <a
                href={website.url || `https://${website.domain}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}
                aria-label="Open domain in new tab"
              >
                <ExternalLink style={{ width: 16, height: 16 }} />
              </a>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '4px 0 0', overflowWrap: 'anywhere' }}>
              {website.url || `https://${website.domain}`}
            </p>
            <details>
              <summary>Website details</summary>
              <p>Website ID <code style={{ overflowWrap: 'anywhere' }}>{website.id}</code></p>
              <Button type="button" variant="outline" size="sm" onClick={() => void handleCopy(website.id, 'copy-website-id')}>
                Copy website ID
              </Button>
              {copiedToken === 'copy-website-id' && <ActionFeedback variant="success" title="Website ID copied" />}
            </details>
          </div>

        </div>
      </div>

      {reviewSuccessMessage && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: '8px',
            backgroundColor: 'var(--color-success-bg, #ECFDF5)',
            color: 'var(--color-success, #059669)',
            fontSize: '13px',
            border: '1px solid rgba(16, 185, 129, 0.25)',
          }}
        >
          {reviewSuccessMessage}
        </div>
      )}

      {isOwnershipVerified && website.verificationErrorMessage && (
        <ActionFeedback variant="warning" title="The last ownership check could not be confirmed"
          action={<a href="#ownership-verification">Review verification methods</a>}>
          {website.verificationErrorMessage} Your previous verification is still in effect.
        </ActionFeedback>
      )}

      {/* Snapshot Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
        <div className="theme-card" style={{ padding: '20px', borderRadius: '12px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
            Domain Ownership
          </span>
          <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: '9999px',
                backgroundColor: isOwnershipVerified ? 'var(--color-success-bg, #ECFDF5)' : 'var(--color-warning-bg, #FFFBEB)',
                color: isOwnershipVerified ? 'var(--color-success)' : website.verificationStatus === 'failed' ? 'var(--color-error)' : 'var(--color-warning)',
              }}
            >
              {isOwnershipVerified ? 'Verified Domain' : 'Verification Required'}
            </span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px', margin: 0 }}>
            {isOwnershipVerified
              ? renewalDue ? 'Ownership confirmed. An automatic recheck is due.' : website.verificationExpiresAt ? <>Recheck by <DateTime value={website.verificationExpiresAt} /></> : 'Website ownership confirmed.'
              : 'Verify that you own this website.'}
          </p>
        </div>

        <div className="theme-card" style={{ padding: '20px', borderRadius: '12px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
            Paid ad approval
          </span>
          <div style={{ marginTop: '8px' }}>
            <Badge
              variant={website.policyStatus === 'suspended' || website.policyStatus === 'rejected' ? 'destructive' : 'secondary'}
              style={website.policyStatus === 'approved' ? successBadge : undefined}
            >
              {{ approved: 'Approved', pending_approval: 'Waiting for review', testing: 'Testing only', rejected: 'Not approved', suspended: 'Suspended' }[website.policyStatus ?? ''] ?? 'Approval needed'}
            </Badge>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px', margin: 0 }}>
            {website.policyStatus === 'approved'
              ? 'This website is approved for paid ads.'
              : website.policyStatus === 'pending_approval'
              ? 'Waiting for review.'
              : 'This website needs approval to show paid ads.'}
          </p>
        </div>

        <div className="theme-card" style={{ padding: '20px', borderRadius: '12px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
            Promo ad rewards
          </span>
          <div style={{ marginTop: '8px' }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
              {houseRewardEligibility(website)}
            </p>
          </div>
          {!isOwnershipVerified
            ? <a href="#ownership-verification">Verify ownership</a>
            : website.policyStatus === 'testing' && !website.isSuspended && website.isActive !== false
              ? <a href="#paid-ad-approval">Request paid ad approval</a>
              : <a href="/promoter/rewards">View rewards</a>}
        </div>

        <div className="theme-card" style={{ padding: '20px', borderRadius: '12px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
            Ad slots
          </span>
          <div style={{ marginTop: '8px', display: 'flex', alignItems: 'baseline', gap: '6px' }}>
            <span style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)' }}>
              {slotState === 'ready' ? slots.length : slotState === 'failed' ? 'Unavailable' : 'Loading…'}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {slotState === 'ready' && `(${slots.filter((s) => s.isActive !== false).length} active)`}
            </span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px', margin: 0 }}>
            An active slot still needs to be installed before ads can run.
          </p>
        </div>
      </div>

      {/* Domain Ownership Verification Proof Instructions */}
      <div id="ownership-verification" className="theme-card" style={{ padding: '24px', borderRadius: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Verify you own this website
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              Publish either the HTML Head Meta Tag or the DNS TXT Record on your website host to prove ownership.
            </p>
          </div>
          <Badge variant="outline">
            Either method can verify ownership
          </Badge>
        </div>

        {website.verificationErrorMessage && !isOwnershipVerified && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-error-bg)',
              color: 'var(--color-error)',
              fontSize: '13px',
              marginBottom: '16px',
              border: '1px solid rgba(220, 38, 38, 0.25)',
            }}
          >
            {website.verificationErrorMessage}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '20px' }}>
          {/* Option A: HTML Head Meta Tag */}
          <div aria-label="HTML meta verification"
            style={{
              padding: '16px',
              borderRadius: '8px',
              border: htmlStatus==='verified' ? '2px solid var(--color-success)' : '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface, #F8FAFC)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: '10px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase' }}>
                Option 1: HTML Head Meta Tag
              </span>
              <Badge variant="outline" style={htmlStatus==='verified'?successBadge:undefined}>
                {htmlStatus==='verified'?'Verified':htmlStatus==='expired'?'Expired':'Not verified'}
              </Badge>
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '0 0 10px' }}>
              Add this meta tag anywhere inside the root <code>&lt;head&gt;</code> section of <code style={{ overflowWrap: 'anywhere' }}>https://{website.domain}/</code>:
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) auto',
                gap: '8px',
                alignItems: 'center',
                fontSize: '12px',
                backgroundColor: 'var(--bg-page)',
                padding: '10px',
                borderRadius: '6px',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <code style={{ fontFamily: 'monospace', color: 'var(--text-primary)', wordBreak: 'break-all', fontSize: '11px' }}>
                {generateCrimFigVerifyMetaTag(website.verificationToken)}
              </code>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleCopy(generateCrimFigVerifyMetaTag(website.verificationToken), 'copy-meta')}
                style={{ height: '30px', padding: '0 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                title="Copy HTML Meta Tag"
              >
                {copiedToken === 'copy-meta' ? (
                  <>
                    <Check style={{ width: 12, height: 12, color: 'var(--color-success)' }} /> Copied
                  </>
                ) : (
                  <>
                    <Copy style={{ width: 12, height: 12 }} /> Copy
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Option B: DNS TXT Record */}
          <div aria-label="DNS TXT verification"
            style={{
              padding: '16px',
              borderRadius: '8px',
              border: dnsStatus==='verified' ? '2px solid var(--color-success)' : '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface, #F8FAFC)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: '10px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase' }}>
                Option 2: DNS TXT Record
              </span>
              <Badge variant="outline" style={dnsStatus==='verified'?successBadge:undefined}>
                {dnsStatus==='verified'?'Verified':dnsStatus==='expired'?'Expired':'Not verified'}
              </Badge>
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '0 0 10px' }}>
              Add a DNS TXT record at your domain registrar or DNS hosting provider:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 80px) minmax(0, 1fr) auto',
                  gap: '8px',
                  alignItems: 'center',
                  fontSize: '12px',
                  backgroundColor: 'var(--bg-page)',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Host / Name:</span>
                <code style={{ fontFamily: 'monospace', color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>@ (or {website.domain})</code>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label="Copy DNS host"
                  onClick={() => handleCopy('@', 'copy-dns-host')}
                  style={{ height: '26px', padding: '0 6px' }}
                >
                  {copiedToken === 'copy-dns-host' ? <Check style={{ width: 12, height: 12, color: 'var(--color-success)' }} /> : <Copy style={{ width: 12, height: 12 }} />}
                </Button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 80px) minmax(0, 1fr) auto',
                  gap: '8px',
                  alignItems: 'center',
                  fontSize: '12px',
                  backgroundColor: 'var(--bg-page)',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Value:</span>
                <code style={{ fontFamily: 'monospace', color: 'var(--text-primary)', wordBreak: 'break-all', fontSize: '11px' }}>
                  crimfig-site-verification={website.verificationToken}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label="Copy DNS verification value"
                  onClick={() => handleCopy(`crimfig-site-verification=${website.verificationToken}`, 'copy-dns-val')}
                  style={{ height: '26px', padding: '0 6px' }}
                >
                  {copiedToken === 'copy-dns-val' ? <Check style={{ width: 12, height: 12, color: 'var(--color-success)' }} /> : <Copy style={{ width: 12, height: 12 }} />}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
          <Button type="button" variant="outline" disabled={Boolean(verifying)}
            onClick={() => void handleTriggerVerification('html_meta')}>
            {verifying === 'html_meta' ? 'Checking HTML Meta Tag…' : 'Verify Ownership via HTML'}
          </Button>
          <Button type="button" variant="outline" disabled={Boolean(verifying)}
            onClick={() => void handleTriggerVerification('dns_txt')}>
            {verifying === 'dns_txt' ? 'Checking DNS TXT…' : 'Verify Ownership via DNS TXT'}
          </Button>
          <Button type="button" variant="secondary" disabled={!isOwnershipVerified}
            aria-describedby={!isOwnershipVerified ? 'embed-ownership-required' : undefined}
            onClick={() => router.push('/promoter/websites/' + websiteId + '/slots')}>
            <Code2 aria-hidden="true" size={16} /> Get Embed Code
          </Button>
        </div>
        <WordPressConnection key={websiteId} websiteId={websiteId} />

        {!isOwnershipVerified && (
          <p id="embed-ownership-required" style={{ margin: '8px 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Verify ownership with either method to unlock the embed code.
          </p>
        )}
      </div>

      {/* Associated Ad Slots */}
      <div className="theme-card" style={{ padding: '24px', borderRadius: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Associated Ad Spaces &amp; Slots{slotState === 'ready' && ` (${slots.length})`}
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              Ad spaces configured on this website property.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={!isOwnershipVerified}
            aria-describedby={!isOwnershipVerified ? 'slot-ownership-required' : undefined}
            onClick={() => router.push('/promoter/websites/'+websiteId+'/slots')}
            style={{
              backgroundColor: 'var(--color-crimson)',
              color: '#FFFFFF',
              fontWeight: 600,
              fontSize: '12px',
              borderRadius: '8px',
              border: 'none',
            }}
          >
            <Plus style={{ width: 14, height: 14, marginRight: 4 }} /> Setup Ad Space
          </Button>
        </div>

        {!isOwnershipVerified && (
          <p id="slot-ownership-required" style={{ margin: '0 0 16px', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Verify website ownership to set up ad spaces and get embed code.
          </p>
        )}

        {slotState === 'failed' ? (
          <div role="alert">
            <p>Ad slots could not be loaded.</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void loadSlots()}>Retry loading ad slots</Button>
          </div>
        ) : slotState === 'loading' ? (
          <p role="status">Loading ad slots…</p>
        ) : slots.length === 0 ? (
          <div
            style={{
              padding: '32px 16px',
              textAlign: 'center',
              backgroundColor: 'var(--bg-surface, #F8FAFC)',
              borderRadius: '8px',
              border: '1px dashed var(--border-subtle)',
            }}
          >
            <Layers style={{ width: 32, height: 32, color: 'var(--text-muted)', margin: '0 auto 8px' }} />
            <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
              No ad slots configured on this website yet.
            </p>
            <p style={{ margin: '4px 0 12px', fontSize: '12px', color: 'var(--text-muted)' }}>
              Generate placement embed codes to monetize traffic on this domain.
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!isOwnershipVerified}
              aria-describedby={!isOwnershipVerified ? 'slot-ownership-required' : undefined}
              onClick={() => router.push('/promoter/websites/'+websiteId+'/slots')}
            >
              <Code2 style={{ width: 14, height: 14, marginRight: 6 }} /> Get Embed Snippet
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Slot Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Format</TableHead>
                <TableHead>Status</TableHead>
                <TableHead style={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slots.map((slot) => (
                <TableRow key={slot.id}>
                  <TableCell>
                    <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>
                      {slot.name}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{slot.slotType}</Badge>
                  </TableCell>
                  <TableCell>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {slot.format || (slot.width && slot.height ? `${slot.width}x${slot.height}` : 'Responsive')}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={slot.lifecycleStatus === 'suspended' ? 'destructive' : 'secondary'}
                      style={slot.isActive !== false && slot.lifecycleStatus === 'active' ? successBadge : undefined}>
                      {slot.lifecycleStatus || (slot.isActive !== false ? 'Active' : 'Draft')}
                    </Badge>
                  </TableCell>
                  <TableCell style={{ textAlign: 'right' }}>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={!isOwnershipVerified}
                      aria-describedby={!isOwnershipVerified ? 'slot-ownership-required' : undefined}
                      onClick={() => router.push('/promoter/websites/'+websiteId+'/slots')}
                      style={{ fontSize: '12px' }}
                    >
                      <Code2 style={{ width: 13, height: 13, marginRight: 4 }} /> Embed Code
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Suitability Review Banner */}
      {isOwnershipVerified && website.policyStatus === 'testing' && !website.isSuspended && website.isActive !== false && (
        <div
          id="paid-ad-approval"
          className="theme-card"
          style={{
            padding: '20px',
            borderRadius: '12px',
            borderLeft: '4px solid var(--color-crimson)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              Ready to show paid ads?
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              Your ownership is verified. Send your website to Crimfig for approval to show paid ads.
            </p>
          </div>
          <Button
            type="button"
            disabled={submittingReview}
            onClick={handleSubmitForReview}
            style={{
              backgroundColor: 'var(--color-crimson)',
              color: '#FFFFFF',
              fontWeight: 700,
              fontSize: '12px',
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            {submittingReview ? 'Submitting…' : 'Request paid ad approval'}
          </Button>
        </div>
      )}

      {/* Dialog: Verification Check Result Confirmation */}
      <Dialog.Root
        open={verificationResultDialog.open}
        onOpenChange={(open) => setVerificationResultDialog((prev) => ({ ...prev, open }))}
      >
        <Dialog.Portal>
          <Dialog.Overlay
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.6)',
              backdropFilter: 'blur(4px)',
              zIndex: 1000,
            }}
          />
          <Dialog.Content
            style={{
              position: 'fixed',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: '90%',
              maxWidth: '460px',
              backgroundColor: 'var(--bg-surface, #FFFFFF)',
              padding: '24px',
              borderRadius: '16px',
              boxShadow: 'var(--shadow-xl)',
              zIndex: 1001,
              border: '1px solid var(--border-subtle, #E2E8F0)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              {verificationResultDialog.isVerified ? (
                <CheckCircle2 style={{ width: 22, height: 22, color: 'var(--color-success, #059669)' }} />
              ) : (
                <XCircle style={{ width: 22, height: 22, color: 'var(--color-error, #DC2626)' }} />
              )}
              <Dialog.Title style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)' }}>
                {verificationResultDialog.isVerified ? 'Ownership Verified' : 'Verification Incomplete'}
              </Dialog.Title>
            </div>
            <Dialog.Description style={{ margin: '0 0 20px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {verificationResultDialog.message}
            </Dialog.Description>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                type="button"
                onClick={() => setVerificationResultDialog((prev) => ({ ...prev, open: false }))}
                style={{
                  backgroundColor: verificationResultDialog.isVerified ? 'var(--color-success, #059669)' : 'var(--color-crimson)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '12px',
                  borderRadius: '8px',
                  border: 'none',
                }}
              >
                Done
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

          </div>
  );
}
