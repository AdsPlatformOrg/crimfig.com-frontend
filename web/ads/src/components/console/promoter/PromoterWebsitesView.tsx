'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {
  Globe,
  Plus,
  Code2,
  XCircle,
  Check,
  ExternalLink,
  Sparkles,
  Search,
  Filter,
  ArrowRight,
  ShieldAlert,
  Clock,
} from 'lucide-react';
import { apiData } from '../../../lib/api-data';
import { loadWebsites, registerWebsite } from '../../../lib/campaigns-api';
import { useDialog } from '../../../lib/use-dialog';
import { EmptyState } from '../../EmptyState';
import { TableSkeleton } from '../../LoadingStates';
import { Button } from '../../ui/button';
import { Field } from '../../ui/field';
import { Input } from '../../ui/input';
import { RadioGroup } from '../../ui/radio-group';
import { Badge } from '../../ui/badge';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '../../ui/table';

export interface PromoterWebsite {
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
  isVerified: boolean;
  lastPingAt: string;
  impressionCount?: string;
  clickCount?: string;
  ownershipChecks?: Partial<Record<'html_meta' | 'dns_txt', { status: 'verified' | 'not_verified' | 'expired' }>>;
}

function formatWebsiteCount(value?: string) {
  return typeof value === 'string' && /^\d+$/.test(value) ? BigInt(value).toLocaleString() : '—';
}

export function PromoterWebsitesView() {
  const router=useRouter();
  const [websites, setWebsites] = useState<PromoterWebsite[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'unverified' | 'policy_approved' | 'policy_pending'>('all');

  // Modals
  const [isAddWebsiteOpen, setIsAddWebsiteOpen] = useState(false);
  const [newWebDomain, setNewWebDomain] = useState('');
  const [newWebMethod, setNewWebMethod] = useState<'html_file_and_meta_tag' | 'dns_txt'>('html_file_and_meta_tag');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingReview, setSubmittingReview] = useState<string | null>(null);
  const [reviewMessage, setReviewMessage] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const closeRegistration = () => {
    if (isSubmitting) return;
    setRegistrationError(null);
    setIsAddWebsiteOpen(false);
  };
  const registrationDialog = useDialog(isAddWebsiteOpen, closeRegistration);

  useEffect(() => {
    const panel = registrationDialog.current;
    if (registrationError && panel && !panel.contains(document.activeElement)) {
      panel.querySelector<HTMLInputElement>('#promoter-website-domain')?.focus();
    }
  }, [registrationError, registrationDialog]);

  // Ad Spaces Modal

  useEffect(() => {
    fetchWebsites();
    if (new URLSearchParams(window.location.search).get('action') === 'new') setIsAddWebsiteOpen(true);
  }, []);

  const fetchWebsites = async () => {
    try {
      setIsLoading(true);
      const data = await loadWebsites();
      setWebsites(data || []);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load websites.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWebDomain) return;

    try {
      setIsSubmitting(true);
      setRegistrationError(null);
      await registerWebsite(newWebDomain, newWebMethod);
      setIsAddWebsiteOpen(false);
      setNewWebDomain('');
      fetchWebsites();
    } catch (err) {
      setRegistrationError(err instanceof Error ? err.message : 'Website registration could not be confirmed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitReview = async (id: string) => {
    if (submittingReview) return;
    setSubmittingReview(id);
    setActionError(null);
    setReviewMessage('');
    try {
      await apiData('/api/v1/promoters/websites/' + id + '/submit-review', { method: 'POST' });
      setReviewMessage('Website sent for review.');
      await fetchWebsites();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Review submission unavailable');
    } finally {
      setSubmittingReview(null);
    }
  };

  const filteredWebsites = useMemo(() => {
    return websites.filter((site) => {
      const matchesSearch =
        searchQuery === '' ||
        site.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
        site.url.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      if (statusFilter === 'verified') return site.isVerified;
      if (statusFilter === 'unverified') return !site.isVerified;
      if (statusFilter === 'policy_approved') return site.policyStatus === 'approved';
      if (statusFilter === 'policy_pending') return site.policyStatus === 'pending_approval' || site.policyStatus === 'testing';

      return true;
    });
  }, [websites, searchQuery, statusFilter]);



  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {reviewMessage && <ActionFeedback variant="success" title={reviewMessage} />}
      {actionError && <ActionFeedback variant="destructive" title={actionError} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 className="cf-page-title">
            Registered Websites &amp; Ad Slots
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
            Verify that you own your website, then request approval for paid ads. Websites in testing earn no $cfig.
          </p>
        </div>
        <Button
          type="button"
          onClick={event => { event.currentTarget.focus(); setIsAddWebsiteOpen(true); }}
        >
          <Plus style={{ width: 16, height: 16 }} /> Add Website
        </Button>
      </div>

      {/* Search and Filters Bar */}
      <div
        className="theme-card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '12px 16px',
          borderRadius: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 260px', maxWidth: '420px', position: 'relative' }}>
          <Search style={{ width: 16, height: 16, color: 'var(--text-muted)', position: 'absolute', insetInlineStart: 12 }} />
          <Input
            type="search"
            aria-label="Search registered websites"
            placeholder="Search registered domain..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingInlineStart: '36px' }}
          />
        </div>

        <div role="group" aria-label="Status" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Filter style={{ width: 14, height: 14 }} /> Status:
          </span>
          {(
            [
              { id: 'all', label: `All (${websites.length})` },
              { id: 'verified', label: `Verified (${websites.filter((w) => w.isVerified).length})` },
              { id: 'unverified', label: `Unverified (${websites.filter((w) => !w.isVerified).length})` },
              { id: 'policy_approved', label: 'Policy Approved' },
              { id: 'policy_pending', label: 'Policy Pending' },
            ] as const
          ).map((filter) => {
            const active = statusFilter === filter.id;
            return (
              <Button
                key={filter.id}
                type="button"
                size="sm"
                variant={active ? 'default' : 'outline'}
                aria-pressed={active}
                onClick={() => setStatusFilter(filter.id)}
              >
                {filter.label}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Main Content: Table or Empty/Loading State */}
      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : websites.length === 0 ? (
        <EmptyState
          icon={Globe}
          title="No Websites Registered Yet"
          description="Register your domain and complete ownership verification to generate ad space embed codes."
          actionLabel="+ Add Your First Website"
          onAction={() => setIsAddWebsiteOpen(true)}
        />
      ) : filteredWebsites.length === 0 ? (
        <div
          className="theme-card"
          style={{
            padding: '36px 20px',
            textAlign: 'center',
            borderRadius: '12px',
          }}
        >
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
            No websites match your current search or filter criteria.
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
            }}
            style={{ marginTop: '8px', fontSize: '12px', color: 'var(--color-crimson)' }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <Table scrollLabel="Registered websites">
          <TableHeader>
            <TableRow>
              <TableHead style={{ minWidth: '220px' }}>Website Domain</TableHead>
              <TableHead style={{ minWidth: '150px' }}>Ownership Status</TableHead>
              <TableHead style={{ minWidth: '140px' }}>Policy Status</TableHead>
              <TableHead style={{ minWidth: '110px' }}><abbr title="Impressions" style={{ textDecoration: 'none' }}>Impr</abbr> | Clicks</TableHead>
              <TableHead style={{ minWidth: '160px' }}>Verification</TableHead>
              <TableHead style={{ minWidth: '180px', textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredWebsites.map((site) => {
              const ownershipCurrent = site.isVerified;
              const policyStatusUpper = (site.policyStatus || (site.isVerified ? 'testing' : 'unverified')).toUpperCase();

              return (
                <TableRow key={site.id} className="hover:bg-muted/50 transition-colors">
                  <TableCell>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <Link
                        href={`/publisher/websites/${site.id}${site.isVerified ? "" : "#ownership-verification"}`}
                        style={{
                          fontWeight: 700,
                          fontSize: '14px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          color: 'var(--color-crimson)',
                          textDecoration: 'none',
                        }}
                        className="hover:underline"
                        title="View website inspection and ad space details"
                      >
                        <Globe style={{ width: 15, height: 15 }} />
                        {site.domain}
                        <ArrowRight style={{ width: 13, height: 13, opacity: 0.7 }} />
                      </Link>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {site.url || `https://${site.domain}`}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          width: 'fit-content',
                          backgroundColor: site.isVerified ? 'var(--color-success-bg, #ECFDF5)' : 'var(--color-warning-bg, #FFFBEB)',
                          color: site.isVerified ? 'var(--color-success, #059669)' : 'var(--color-warning, #D97706)',
                        }}
                      >
                        {site.isVerified ? 'Verified Domain' : 'Verification Required'}
                      </span>
                      {!site.isVerified && site.verificationErrorMessage && (
                        <span style={{ fontSize: '11px', color: 'var(--color-error, #DC2626)', maxWidth: '240px', lineHeight: 1.2 }}>
                          {site.verificationErrorMessage}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <Badge
                        variant={site.policyStatus === 'approved' ? 'secondary' : 'destructive'}
                        style={{
                          width: 'fit-content',
                          fontSize: '11px',
                          ...(site.policyStatus === 'approved' ? {
                            color: 'var(--color-success)',
                            backgroundColor: 'var(--color-success-bg)',
                          } : {}),
                        }}
                      >
                        {policyStatusUpper}
                      </Badge>
                      {site.isVerified && !site.isSuspended && site.policyStatus === 'rejected' && (
                        <Button asChild size="sm" variant="outline"><Link href={`/publisher/websites/${site.id}`}>See the reason</Link></Button>
                      )}
                      {site.isVerified && site.policyStatus === 'testing' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={Boolean(submittingReview)}
                          loading={submittingReview === site.id}
                          onClick={() => void submitReview(site.id)}
                        >
                          {submittingReview === site.id ? 'Submitting…' : 'Submit for policy review'}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatWebsiteCount(site.impressionCount)} | {formatWebsiteCount(site.clickCount)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 12px' }}>
                      {([
                        ['html_meta', 'HTML', 'html_file_and_meta_tag'],
                        ['dns_txt', 'DNS TXT', 'dns_txt'],
                      ] as const).map(([method, label, registeredMethod]) => {
                        const status = site.ownershipChecks?.[method]?.status ??
                          (site.isVerified && site.verificationMethod === registeredMethod ? 'verified' : 'not_verified');
                        const verified = status === 'verified';
                        const description = status === 'expired' ? 'Expired' : verified ? 'Verified' : 'Not verified';
                        const Icon = verified ? Check : XCircle;
                        return (
                          <span key={method} title={description} aria-label={`${label}: ${description}`} role="img"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', fontSize: 12 }}>
                            {label}
                            <Icon size={14} aria-hidden="true" style={{ color: verified ? 'var(--color-success)' : 'var(--text-muted)' }} />
                          </span>
                        );
                      })}
                    </div>
                  </TableCell>
                  <TableCell style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-end' }}>
                      {ownershipCurrent && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => router.push('/publisher/websites/'+site.id+'/slots')}
                        >
                          <Code2 style={{ width: 13, height: 13 }} />
                          Embed Code
                        </Button>
                      )}
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/publisher/websites/${site.id}${ownershipCurrent ? '' : '#ownership-verification'}`}>
                          {ownershipCurrent ? 'View' : 'Verification steps'}
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {/* Modal: Add Website */}
      {isAddWebsiteOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(4px)',
            padding: '16px',
          }}
        >
          <div
            ref={registrationDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="register-website-title"
            tabIndex={-1}
            className="theme-card"
            style={{
              width: '100%',
              maxWidth: '480px',
              maxHeight: 'calc(100dvh - 32px)',
              overflowY: 'auto',
              boxSizing: 'border-box',
              padding: '28px',
              borderRadius: '16px',
              boxShadow: 'var(--shadow-xl)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <h3 id="register-website-title" style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Register Website Property
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={closeRegistration}
                disabled={isSubmitting}
                aria-label="Close website registration"
                style={{ fontSize: '20px' }}
              >
                ×
              </Button>
            </div>

            <form onSubmit={handleAddWebsite} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {registrationError && <ActionFeedback variant="destructive" title={registrationError} />}
              <Field
                label="Website Domain or Root URL"
                hint="Must be an HTTPS website domain without query parameters or sub-paths."
              >
                <Input
                  id="promoter-website-domain"
                  type="text"
                  placeholder="e.g. example.com or news.portal.org"
                  value={newWebDomain}
                  onChange={(e) => setNewWebDomain(e.target.value)}
                  required
                />
              </Field>

              <RadioGroup
                legend="Verification Method"
                name="verification-method"
                value={newWebMethod}
                onValueChange={(method) => setNewWebMethod(method as typeof newWebMethod)}
                options={[
                  { value: 'html_file_and_meta_tag', label: 'HTML Meta Tag', hint: 'Add tag to <head>' },
                  { value: 'dns_txt', label: 'DNS TXT Record', hint: 'Add TXT record in DNS' },
                ]}
              />

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '12px' }}>
                <Button type="button" variant="outline" onClick={closeRegistration} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  loading={isSubmitting}
                  disabled={isSubmitting || !newWebDomain}
                >
                  {isSubmitting ? 'Registering...' : 'Register Website'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

          </div>
  );
}
