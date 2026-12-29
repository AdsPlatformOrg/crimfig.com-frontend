'use client';

import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { sessionFetch } from '@/lib/session';
import { ReasonFields, emptyReason, reasonText } from './ReasonFields';
import { PlayCircle, PauseCircle, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react';

interface SlotLifecycleProps {
  slotId: string;
  currentLifecycle: string;
  installationStatus: string;
  websitePolicy: string;
  onUpdated?: () => void;
}

const SLOT_REASONS = [
  'The owner asked for this',
  'Checking a problem with the slot',
  'The slot breaks our ad policies',
  'The slot has invalid or suspicious traffic',
] as const;

export function SlotLifecycleManagement({
  slotId,
  currentLifecycle,
  installationStatus,
  websitePolicy,
  onUpdated,
}: SlotLifecycleProps) {
  const [target, setTarget] = useState<'active' | 'testing' | 'paused' | 'suspended' | null>(null);
  const [reason, setReason] = useState(emptyReason);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isInstalled = installationStatus === 'verified';
  const isPolicyApproved = websitePolicy === 'approved';
  const canActivate = isInstalled && isPolicyApproved;

  async function handleTransition(lifecycle: 'active' | 'testing' | 'paused' | 'suspended') {
    const text = reasonText(reason);
    if (lifecycle !== 'active' && !text) return;

    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await sessionFetch(`/api/v1/admin/ads/slots/${slotId}/lifecycle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetLifecycle: lifecycle,
          reason: lifecycle === 'active' ? undefined : text,
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.message || `HTTP ${res.status}`);
      }

      setSuccessMessage(body.data?.message || `Slot transitioned to ${lifecycle}`);
      setTarget(null);
      setReason(emptyReason);
      if (onUpdated) onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to update slot lifecycle.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="tw:border-[var(--border-subtle)] tw:bg-[var(--bg-surface)]">
      <CardHeader className="tw:p-4 tw:pb-2 tw:border-b tw:border-[var(--border-subtle)]">
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
          <div>
            <CardTitle className="tw:text-base tw:font-semibold tw:flex tw:items-center tw:gap-2">
              <span>Slot Lifecycle Management</span>
              <Badge
                variant={currentLifecycle === 'active' ? 'success' : 'outline'}
                style={{
                  textTransform: 'uppercase',
                  fontWeight: 700,
                  fontSize: '11px',
                }}
              >
                {currentLifecycle}
              </Badge>
            </CardTitle>
            <CardDescription className="tw:text-xs tw:text-[var(--text-muted)] tw:mt-1">
              Authorized staff transitions. Slot activation unlocks paid campaign delivery and logs an immutable audit event.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent style={{ padding: "1rem" }} className="tw:grid tw:gap-[1rem]">
        {/* Prerequisite status checklist */}
        <div className="tw:grid tw:gap-[0.625rem] tw:p-[0.875rem] tw:bg-[var(--bg-surface)] tw:border tw:border-[var(--border-subtle)] tw:rounded-lg tw:text-xs">
          <div className="tw:font-semibold tw:text-[var(--text-primary)]">Activation Prerequisites Check:</div>
          <div className="tw:grid tw:grid-cols-1 tw:sm:grid-cols-2 tw:gap-2">
            <div className="tw:flex tw:items-center tw:gap-2">
              {isPolicyApproved ? (
                <CheckCircle2 size={14} className="tw:text-emerald-500" />
              ) : (
                <AlertTriangle size={14} className="tw:text-amber-500" />
              )}
              <span>Website Policy: <strong>{websitePolicy.toUpperCase()}</strong> ({isPolicyApproved ? 'Approved' : 'Pending Approval'})</span>
            </div>
            <div className="tw:flex tw:items-center tw:gap-2">
              {isInstalled ? (
                <CheckCircle2 size={14} className="tw:text-emerald-500" />
              ) : (
                <AlertTriangle size={14} className="tw:text-amber-500" />
              )}
              <span>Installation: <strong>{installationStatus.toUpperCase()}</strong> ({isInstalled ? 'Verified Embed' : 'Missing Telemetry'})</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          {currentLifecycle !== 'active' ? (
            <Button
              size="sm"
              disabled={!canActivate || submitting}
              onClick={() => void handleTransition('active')}
              className="tw:bg-emerald-600 tw:hover:bg-emerald-700 tw:text-white tw:flex tw:items-center tw:gap-1.5"
            >
              <PlayCircle size={14} />
              <span>Activate Slot</span>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={() => { setTarget('testing'); setReason(emptyReason); }}
              className="tw:flex tw:items-center tw:gap-1.5 tw:text-amber-600 tw:border-amber-300 tw:hover:bg-amber-50"
            >
              <PauseCircle size={14} />
              <span>Put in Testing Mode</span>
            </Button>
          )}

          {currentLifecycle !== 'paused' && (
            <Button
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={() => { setTarget('paused'); setReason(emptyReason); }}
            >
              Pause Delivery
            </Button>
          )}

          {currentLifecycle !== 'suspended' && (
            <Button
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={() => { setTarget('suspended'); setReason(emptyReason); }}
              className="tw:text-red-600 tw:border-red-200 tw:hover:bg-red-50"
            >
              <ShieldAlert size={14} />
              <span>Suspend Slot</span>
            </Button>
          )}
        </div>

        {!canActivate && currentLifecycle !== 'active' && (
          <p className="tw:text-xs tw:text-amber-600 tw:[[data-theme=dark]_&]:text-amber-400">
            * To activate this slot for paid delivery, verified installation telemetry (serves and render beacons) and website policy approval are required.
          </p>
        )}

        {/* Confirmation Form Sheet */}
        {target && (
          <div className="tw:mt-3 tw:p-3 tw:border tw:border-emerald-300 tw:[[data-theme=dark]_&]:border-emerald-800 tw:bg-emerald-50/40 tw:[[data-theme=dark]_&]:bg-emerald-950/20 tw:rounded-md tw:space-y-3">
            <div className="tw:text-xs tw:font-semibold tw:text-emerald-900 tw:[[data-theme=dark]_&]:text-emerald-200">
              Confirm Transition to: <span className="tw:uppercase">{target}</span>
            </div>
            <ReasonFields options={SLOT_REASONS} value={reason} onChange={setReason} />
            <div className="tw:flex tw:items-center tw:gap-2">
              <Button
                size="sm"
                disabled={submitting || !reasonText(reason)}
                onClick={() => handleTransition(target)}
                className="tw:bg-emerald-600 tw:hover:bg-emerald-700 tw:text-white"
              >
                {submitting ? 'Executing Transition...' : `Confirm & Transition to ${target.toUpperCase()}`}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={submitting}
                onClick={() => { setTarget(null); setReason(emptyReason); setError(null); }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {successMessage && (
          <div className="tw:p-3 tw:bg-emerald-50 tw:border tw:border-emerald-200 tw:text-emerald-800 tw:rounded-md tw:text-xs">
            {successMessage}
          </div>
        )}

        {error && (
          <div className="tw:p-3 tw:bg-red-50 tw:border tw:border-red-200 tw:text-red-800 tw:rounded-md tw:text-xs">
            {error}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
