"use client";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Badge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui";
import {
  BarChart3,
  Calendar,
  Layers,
  RefreshCw,
  SlidersHorizontal,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  CheckCircle2,
  Clock,
  Filter,
  CheckCheck,
  AlertCircle,
} from "lucide-react";
import { sessionFetch } from "@/lib/session";
import reflow from "./WorkspaceReflow.module.css";
import { DeliveryReadinessPanel, ReadinessOperations, SlotAuctionEvidence, StaffCampaignLookup, type Readiness } from "./DeliveryReadinessPanel";
import { WebsitePolicyReview } from "./WebsitePolicyReview";
import { SlotLifecycleManagement } from "./SlotLifecycleManagement";
import { DateTime } from "../../../../../shared/ui/datetime/DateTime";
import { formatDay } from "../../../../../shared/ui/datetime/dates";
import { useLanguage } from "../../../../../shared/ui/localization/LocalizationProvider";

type Kind =
  | "house"
  | "creative"
  | "websites"
  | "website"
  | "slots"
  | "slot"
  | "promoter";

type Row = {
  id?: string;
  label?: string;
  promoterId?: string;
  websiteId?: string;
  serves: number;
  renders: number;
  impressions: number;
  clicks: number;
  viewable: number;
  ctr: number | null;
  renderRate: number | null;
  renderPending?: number;
  lastRenderAt?: string;
  installationStatus?: string;
  lastEventAt?: string;
  lifecycleStatus?: string;
  verificationStatus?: string;
  day?: string;
  inventoryClass?: string;
};

type Report = {
  _scope?: string;
  readiness?: Readiness | null;
  subject?: Record<string, Record<string, unknown>>;
  summary: Row;
  items: Row[];
  series: Row[];
  inventory: Row[];
  page: number;
  total: number;
  limit: number;
  asOf: string;
  definitions: Record<string, string>;
};

const titles: Record<Kind, string> = {
  house: "House Ads Performance",
  creative: "Creative Performance on Promoter Websites",
  websites: "Website Delivery Performance",
  website: "Website Performance by Slot",
  slots: "Ad Slot Performance",
  slot: "Slot Performance by House Creative",
  promoter: "Promoter Website Performance",
};

export function reportEndpoint(kind: Kind, id?: string) {
  const suffix: Record<Kind, string> = {
    house: "house-creatives/analytics",
    creative: `house-creatives/${id}/analytics`,
    websites: "websites/analytics",
    website: `websites/${id}/analytics`,
    slots: "slots/analytics",
    slot: `slots/${id}/analytics`,
    promoter: `promoters/${id}/analytics`,
  };
  return `/api/v1/admin/ads/${suffix[kind]}`;
}

export function AdminPerformanceView({
  kind,
  id,
}: {
  kind: Kind;
  id?: string;
}) {
  const { locale } = useLanguage();
  const [storedData, setData] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const sequence = useRef(0);

  const data = storedData?._scope === `${kind}:${id || ""}` ? storedData : null;

  useEffect(() => {
    setQuery(window.location.search.slice(1));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const seq = ++sequence.current;
    setLoading(true);
    setError("");
    void (async () => {
      try {
        const res = await sessionFetch(`${reportEndpoint(kind, id)}?${query}`);
        if (!res.ok)
          throw Error(
            `Report unavailable (HTTP ${res.status}). Request: ${
              res.headers.get("x-request-id") || "unavailable"
            }`
          );
        const json = await res.json();
        if (!json.data || !Array.isArray(json.data.items) || !json.data.summary)
          throw Error("Unexpected report response");
        if (seq === sequence.current)
          setData({ ...json.data, _scope: `${kind}:${id || ""}` });
      } catch (e) {
        if (seq === sequence.current)
          setError(e instanceof Error ? e.message : "Report unavailable");
      } finally {
        if (seq === sequence.current) setLoading(false);
      }
    })();
  }, [ready, kind, id, query, refresh]);

  const [checkingInstall, setCheckingInstall] = useState(false);
  const [installResult, setInstallResult] = useState<{
    status: string;
    diagnostic?: string;
    serveCount?: number;
    renderBeaconCount?: number;
    lastServedAt?: string | null;
  } | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);

  async function handleStaffCheckInstallation(slotId: string) {
    setCheckingInstall(true);
    setInstallResult(null);
    setInstallError(null);
    try {
      const res = await sessionFetch(`/api/v1/admin/ads/slots/${slotId}/check-installation`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || `Check failed with HTTP ${res.status}`);
      }
      setInstallResult(json.data);
      setRefresh((v) => v + 1);
    } catch (err) {
      setInstallError(err instanceof Error ? err.message : "Failed to verify slot installation");
    } finally {
      setCheckingInstall(false);
    }
  }

  const qs = new URLSearchParams(query);
  function filter(name: string, value: string) {
    const next = new URLSearchParams(query);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
    window.history.pushState({}, "", `?${next}`);
    setQuery(next.toString());
  }

  function link(path: string) {
    const p = new URLSearchParams();
    for (const key of ["range", "from", "to", "format", "inventory"]) {
      const v = qs.get(key);
      if (v) p.set(key, v);
    }
    const creativeId = kind === "creative" ? id : qs.get("creativeId");
    if (creativeId) p.set("creativeId", creativeId);
    const q = p.toString();
    return q ? `${path}?${q}` : path;
  }

  const showRowActions = kind === "house" || kind === "websites" ||
    Boolean(data?.items.some(row => row.websiteId || row.promoterId));

  return (
    <section className={`cf-report-root tw:grid tw:min-w-0 tw:gap-[1.25rem] ${reflow.content}`} aria-label="Performance report">
      {/* Header & Breadcrumb Context */}
      <div className="tw:flex tw:flex-col tw:sm:flex-row tw:sm:items-center tw:sm:justify-between tw:gap-4 tw:pb-2 tw:border-b tw:border-[var(--border-subtle)]">
        <div>
          <nav aria-label="Report breadcrumb" className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:text-xs tw:text-[var(--text-secondary)] tw:mb-2">
            <Link href="/admin/house-ads" className="tw:text-[var(--color-crimson)] tw:underline tw:underline-offset-2">
              House Ads
            </Link>
            <ChevronRight size={12} aria-hidden="true" />
            <span>Reporting</span>
            {kind !== "house" && (
              <>
                <ChevronRight size={12} aria-hidden="true" />
                <span aria-current="page" className="tw:font-semibold tw:text-[var(--text-primary)]">{titles[kind]}</span>
              </>
            )}
          </nav>
          <h1 className="cf-page-title">
            {titles[kind]}
          </h1>
          <p className="tw:text-sm tw:text-[var(--text-secondary)] tw:mt-1">
            Standard delivery telemetry, viewability beacons, and placement attribution
          </p>
        </div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/click-audit">Click Audit</Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRefresh((v) => v + 1)}
            disabled={loading}
            className="tw:flex tw:items-center tw:gap-1.5"
          >
            <RefreshCw size={14} className={loading ? "tw:animate-spin" : ""} />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </Button>
        </div>
      </div>

      <nav aria-label="Performance report navigation" className="tw:flex tw:w-fit tw:max-w-full tw:flex-wrap tw:gap-[0.375rem] tw:rounded-lg tw:border tw:border-[var(--border-subtle)] tw:bg-[var(--bg-elevated)] tw:p-[0.375rem]">
        {[
          { label: "House Ads", path: "/admin/house-ads", active: kind === "creative" },
          { label: "Performance", path: "/admin/house-ads/performance", active: kind === "house" },
          { label: "Websites", path: "/admin/websites", active: kind === "websites" || kind === "website" || kind === "promoter" },
          { label: "Ad Slots", path: "/admin/ad-slots", active: kind === "slots" || kind === "slot" },
        ].map(({ label, path, active }) => (
          <Link
            key={path}
            href={link(path)}
            aria-current={active ? "location" : undefined}
            className={`tw:inline-flex tw:min-h-11 tw:items-center tw:rounded-md tw:px-[0.875rem] tw:text-sm tw:font-medium tw:no-underline ${
              active ? "tw:bg-[var(--color-crimson)] tw:text-white" : "tw:text-[var(--text-primary)] tw:hover:bg-[var(--bg-surface)]"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {/* Filter Toolbar */}
      <Card className="tw:border-[var(--border-subtle)]">
        <CardContent style={{ padding: "1rem" }}>
          <div className="tw:grid tw:grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] tw:gap-3 tw:items-end">
            <div>
              <label htmlFor="performance-range" className="tw:block tw:text-xs tw:font-medium tw:text-[var(--text-secondary)] tw:mb-[0.375rem]">
                Time range
              </label>
              <select id="performance-range"
                className="tw:w-full tw:min-w-0 tw:min-h-11 tw:rounded-md tw:border tw:border-[var(--border-subtle)] tw:bg-[var(--bg-surface)] tw:px-[0.75rem] tw:py-[0.375rem] tw:text-sm tw:text-[var(--text-primary)] tw:focus:outline-none tw:focus:ring-1 tw:focus:ring-[var(--color-crimson)]"
                value={qs.get("range") || "7d"}
                onChange={(e) => {
                  const next = new URLSearchParams(query);
                  next.delete("from");
                  next.delete("to");
                  next.set("range", e.target.value);
                  next.delete("page");
                  window.history.pushState({}, "", `?${next}`);
                  setQuery(next.toString());
                }}
              >
                <option value="24h">Last 24 hours</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
              </select>
            </div>

            {kind !== "house" && kind !== "creative" && (
              <div>
                <label htmlFor="performance-inventory" className="tw:block tw:text-xs tw:font-medium tw:text-[var(--text-secondary)] tw:mb-[0.375rem]">
                  Inventory
                </label>
                <select id="performance-inventory"
                  className="tw:w-full tw:min-w-0 tw:min-h-11 tw:rounded-md tw:border tw:border-[var(--border-subtle)] tw:bg-[var(--bg-surface)] tw:px-[0.75rem] tw:py-[0.375rem] tw:text-sm tw:text-[var(--text-primary)] tw:focus:outline-none tw:focus:ring-1 tw:focus:ring-[var(--color-crimson)]"
                  value={qs.get("inventory") || ""}
                  onChange={(e) => filter("inventory", e.target.value)}
                >
                  <option value="">All inventory</option>
                  {["house", "paid", "direct", "shadow", "simulated_paid"].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="performance-format" className="tw:block tw:text-xs tw:font-medium tw:text-[var(--text-secondary)] tw:mb-[0.375rem]">
                Slot format
              </label>
              <select id="performance-format"
                className="tw:w-full tw:min-w-0 tw:min-h-11 tw:rounded-md tw:border tw:border-[var(--border-subtle)] tw:bg-[var(--bg-surface)] tw:px-[0.75rem] tw:py-[0.375rem] tw:text-sm tw:text-[var(--text-primary)] tw:focus:outline-none tw:focus:ring-1 tw:focus:ring-[var(--color-crimson)]"
                value={qs.get("format") || ""}
                onChange={(e) => filter("format", e.target.value)}
              >
                <option value="">All formats</option>
                {[
                  "banner",
                  "card",
                  "video",
                  "interstitial",
                  "square",
                  "sidebar_sticky",
                  "in_content_mid",
                  "in_content_end",
                ].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="performance-from" className="tw:block tw:text-xs tw:font-medium tw:text-[var(--text-secondary)] tw:mb-[0.375rem]">
                From (UTC)
              </label>
              <input id="performance-from"
                type="datetime-local"
                className="tw:w-full tw:min-w-0 tw:min-h-11 tw:rounded-md tw:border tw:border-[var(--border-subtle)] tw:bg-[var(--bg-surface)] tw:px-[0.75rem] tw:py-[0.375rem] tw:text-xs tw:text-[var(--text-primary)] tw:focus:outline-none tw:focus:ring-1 tw:focus:ring-[var(--color-crimson)]"
                value={qs.get("from")?.slice(0, 16) || ""}
                onChange={(e) =>
                  filter(
                    "from",
                    e.target.value ? new Date(e.target.value + "Z").toISOString() : ""
                  )
                }
              />
            </div>

            <div>
              <label htmlFor="performance-to" className="tw:block tw:text-xs tw:font-medium tw:text-[var(--text-secondary)] tw:mb-[0.375rem]">
                To (UTC)
              </label>
              <input id="performance-to"
                type="datetime-local"
                className="tw:w-full tw:min-w-0 tw:min-h-11 tw:rounded-md tw:border tw:border-[var(--border-subtle)] tw:bg-[var(--bg-surface)] tw:px-[0.75rem] tw:py-[0.375rem] tw:text-xs tw:text-[var(--text-primary)] tw:focus:outline-none tw:focus:ring-1 tw:focus:ring-[var(--color-crimson)]"
                value={qs.get("to")?.slice(0, 16) || ""}
                onChange={(e) =>
                  filter(
                    "to",
                    e.target.value ? new Date(e.target.value + "Z").toISOString() : ""
                  )
                }
              />
            </div>
          </div>

          <div className="tw:flex tw:justify-end tw:gap-2 tw:mt-[1rem] tw:pt-[0.875rem] tw:border-t tw:border-[var(--border-subtle)]">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.history.pushState({}, "", window.location.pathname);
                setQuery("");
              }}
            >
              Reset filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Error state */}
      {error && (
        <div role="alert" className="tw:p-4 tw:rounded-lg tw:bg-red-50 tw:[[data-theme=dark]_&]:bg-red-950/30 tw:border tw:border-red-200 tw:[[data-theme=dark]_&]:border-red-900 tw:text-sm tw:text-red-800 tw:[[data-theme=dark]_&]:text-red-300 tw:flex tw:items-center tw:justify-between">
          <span>{error} {data && "· Previously loaded figures may be stale."}</span>
          <Button variant="outline" size="sm" onClick={() => setRefresh((v) => v + 1)}>
            Retry
          </Button>
        </div>
      )}

      {/* Loading state skeleton */}
      {loading && !data && (
        <div className="tw:py-8 tw:text-center tw:text-sm tw:text-[var(--text-secondary)]">
          <RefreshCw size={24} className="tw:animate-spin tw:mx-auto tw:mb-2 tw:text-[var(--color-crimson)]" />
          Loading performance telemetry...
        </div>
      )}

      {data && (
        <>
          {/* Reporting Context / Subject Chips */}
          {data.subject && Object.keys(data.subject).length > 0 && (
            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-[0.5rem] tw:p-[0.875rem] tw:bg-[var(--bg-elevated)] tw:border tw:border-[var(--border-subtle)] tw:rounded-lg tw:text-xs">
              <span className="tw:font-semibold tw:text-[var(--text-primary)] tw:flex tw:items-center tw:gap-1">
                <Filter size={13} /> Active Scope:
              </span>
              {Object.entries(data.subject).map(([key, value]) => (
                <Badge key={key} variant="outline" className="tw:font-normal tw:text-[var(--text-secondary)]">
                  {String(value.label || value.id)}
                  {value.policyStatus || value.lifecycleStatus || value.verificationStatus
                    ? ` · ${String(value.policyStatus || value.lifecycleStatus || value.verificationStatus)}`
                    : ""}
                  {value.installationStatus ? ` · Inst: ${value.installationStatus}` : ""}
                </Badge>
              ))}
            </div>
          )}

          {kind === "website" && id && !loading && !error && data.subject?.websiteId && (
            <WebsitePolicyReview key={id} websiteId={id} currentPolicy={String(data.subject.websiteId.policyStatus || "unknown")} onSaved={() => setRefresh(v => v + 1)} />
          )}

          {data.readiness && !loading && !error && <DeliveryReadinessPanel report={data.readiness} />}

          {kind === "slot" && id && (
            <Card className="tw:border-[var(--border-subtle)] tw:bg-[var(--bg-surface)]">
              <CardHeader className="tw:p-4 tw:pb-2 tw:border-b tw:border-[var(--border-subtle)]">
                <CardTitle className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
                  <span>Slot Installation & Delivery Status</span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={checkingInstall}
                    onClick={() => handleStaffCheckInstallation(id)}
                    className="tw:flex tw:items-center tw:gap-1.5"
                  >
                    <RefreshCw size={14} className={checkingInstall ? "tw:animate-spin" : ""} />
                    <span>{checkingInstall ? "Verifying..." : "Check Installation Evidence"}</span>
                  </Button>
                </CardTitle>
                <CardDescription className="tw:text-xs tw:text-[var(--text-secondary)]">
                  Inspects actual server-recorded telemetry (ad serves and render beacons) to certify slot embed on publisher site.
                </CardDescription>
              </CardHeader>
              <CardContent style={{ padding: "1rem" }} className="tw:grid tw:gap-[0.75rem]">
                <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:text-xs">
                  <span className="tw:text-[var(--text-secondary)]">Installation status:</span>
                  <Badge
                    variant={
                      data.subject?.slotId?.installationStatus === "verified"
                        ? "success"
                        : "outline"
                    }
                    className="tw:font-medium tw:uppercase tw:tracking-wider"
                  >
                    {String(data.subject?.slotId?.installationStatus || "UNCHECKED")}
                  </Badge>
                  {Boolean(data.subject?.slotId?.installationCheckedAt) && (
                    <span className="tw:text-[var(--text-secondary)]">
                      · Last evaluated <DateTime value={String(data.subject?.slotId?.installationCheckedAt)} time />
                    </span>
                  )}
                </div>

                {installResult && (
                  <div
                    className={`tw:p-[0.75rem] tw:rounded-md tw:text-xs tw:border ${
                      installResult.status === "verified"
                        ? "tw:bg-emerald-50/50 tw:border-emerald-200 tw:text-emerald-900 tw:[[data-theme=dark]_&]:bg-emerald-950/20 tw:[[data-theme=dark]_&]:border-emerald-800 tw:[[data-theme=dark]_&]:text-emerald-300"
                        : "tw:bg-amber-50/50 tw:border-amber-200 tw:text-amber-900 tw:[[data-theme=dark]_&]:bg-amber-950/20 tw:[[data-theme=dark]_&]:border-amber-800 tw:[[data-theme=dark]_&]:text-amber-300"
                    }`}
                  >
                    <div className="tw:flex tw:items-center tw:gap-1.5 tw:font-semibold tw:mb-[0.375rem]">
                      {installResult.status === "verified" ? (
                        <CheckCheck size={14} />
                      ) : (
                        <AlertCircle size={14} />
                      )}
                      <span>Result: {installResult.status.toUpperCase()}</span>
                    </div>
                    <p className="tw:mt-0.5">{installResult.diagnostic}</p>
                    <div className="tw:mt-2 tw:text-xs tw:opacity-80">
                      Serves (24h): {installResult.serveCount ?? 0} · Render/Impression beacons (24h):{" "}
                      {installResult.renderBeaconCount ?? 0}
                    </div>
                  </div>
                )}

                {installError && (
                  <div className="tw:p-[0.75rem] tw:bg-red-50/50 tw:border tw:border-red-200 tw:text-red-800 tw:[[data-theme=dark]_&]:bg-red-950/20 tw:[[data-theme=dark]_&]:border-red-800 tw:[[data-theme=dark]_&]:text-red-300 tw:rounded-md tw:text-xs">
                    <p className="tw:font-semibold">Check Failed</p>
                    <p className="tw:mt-0.5">{installError}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {kind === "websites" && <><StaffCampaignLookup /><ReadinessOperations /></>}
          {kind === "slot" && id && (
            <SlotLifecycleManagement
              slotId={id}
              currentLifecycle={String(data.subject?.slotId?.lifecycleStatus || "testing")}
              installationStatus={String(data.subject?.slotId?.installationStatus || "unchecked")}
              websitePolicy={String(data.subject?.websiteId?.policyStatus || data.readiness?.gates?.find((g: any) => g.gateCode === "WEBSITE_SUITABILITY")?.status === "eligible" ? "approved" : "testing")}
              websiteDomain={String(data.subject?.websiteId?.domain || "registered domain")}
              onUpdated={() => setRefresh(v => v + 1)}
            />
          )}

          {/* KPI Summary Cards */}
          <div className="tw:grid tw:grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] tw:gap-3">
            {[
              { key: "serves", label: "Serves", value: data.summary.serves.toLocaleString() },
              { key: "renders", label: "Renders", value: data.summary.renders.toLocaleString() },
              { key: "impressions", label: "Impressions", value: data.summary.impressions.toLocaleString() },
              { key: "viewable", label: "Viewable", value: data.summary.viewable.toLocaleString() },
              { key: "clicks", label: "Clicks", value: data.summary.clicks.toLocaleString() },
              {
                key: "ctr",
                label: "CTR",
                value: data.summary.ctr === null ? "Not measurable" : `${data.summary.ctr.toFixed(2)}%`,
              },
            ].map((kpi) => (
              <Card key={kpi.key} className="tw:border-[var(--border-subtle)] tw:bg-[var(--bg-surface)]">
                <CardContent style={{ padding: "1rem" }}>
                  <p className="tw:text-xs tw:font-medium tw:text-[var(--text-secondary)]">
                    {kpi.label}
                  </p>
                  <p className="tw:text-lg tw:sm:text-xl tw:font-semibold tw:tabular-nums tw:text-[var(--text-primary)] tw:mt-[0.25rem]">
                    {kpi.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Telemetry Metrics & Definitions Banner */}
          <div className="tw:grid tw:gap-[0.375rem] tw:p-[0.875rem] tw:bg-[var(--bg-elevated)] tw:border tw:border-[var(--border-subtle)] tw:rounded-lg tw:text-xs tw:text-[var(--text-secondary)]">
            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
              <span className="tw:font-semibold tw:text-[var(--text-primary)]">
                Render rate:{" "}
                {data.summary.renderRate == null ? "Not measurable" : `${data.summary.renderRate.toFixed(2)}%`}
              </span>
              <span>Issued serves awaiting render confirmation: {data.summary.renderPending ?? "Unknown"}</span>
              <span className="tw:text-[var(--text-secondary)]">
                Updated <DateTime value={data.asOf} time /> · Report days use UTC
              </span>
            </div>
            <p className="tw:text-[var(--text-secondary)]">{data.definitions.basis}</p>
            <p className="tw:text-[var(--text-secondary)]">{data.definitions.coverage}</p>
          </div>

          {kind === "slot" && typeof data.subject?.slotId?.slotTagId === "string" &&
            <SlotAuctionEvidence key={data.subject.slotId.slotTagId} slotTagId={data.subject.slotId.slotTagId} />}

          {/* Main Breakdown Table */}
          <Card className="tw:border-[var(--border-subtle)] tw:overflow-hidden">
            <CardHeader className="tw:p-4 tw:pb-2 tw:border-b tw:border-[var(--border-subtle)]">
              <CardTitle className="tw:text-base tw:font-semibold">
                {kind === "house"
                  ? "House Creatives Breakdown"
                  : kind === "website" || kind === "slots"
                  ? "Ad Slots Breakdown"
                  : kind === "slot"
                  ? "House Creatives on Slot"
                  : "Performance Breakdown"}
              </CardTitle>
            </CardHeader>
            <Table scrollLabel="Performance breakdown" style={{ minWidth: "46rem" }}>
              <TableHeader>
                <TableRow>
                  <TableHead>Target</TableHead>
                  <TableHead className="tw:text-right">Serves</TableHead>
                  <TableHead className="tw:text-right">Renders</TableHead>
                  <TableHead className="tw:text-right tw:whitespace-nowrap">Render %</TableHead>
                  <TableHead className="tw:text-right">Impressions</TableHead>
                  <TableHead className="tw:text-right">Viewable</TableHead>
                  <TableHead className="tw:text-right">Clicks</TableHead>
                  <TableHead className="tw:text-right">CTR</TableHead>
                  {showRowActions && <TableHead className="tw:text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((row) => (
                  <TableRow key={row.id || row.label}>
                    <TableCell className="tw:font-medium tw:wrap-anywhere">
                      <div>
                        <span>{row.label || row.id}</span>
                        {row.lastRenderAt && (
                          <p className="tw:text-xs tw:text-[var(--text-secondary)]">
                            Last render: <DateTime value={row.lastRenderAt} time />
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="tw:text-right">{row.serves.toLocaleString()}</TableCell>
                    <TableCell className="tw:text-right">{row.renders.toLocaleString()}</TableCell>
                    <TableCell className="tw:text-right">
                      {row.renderRate == null ? "—" : `${row.renderRate.toFixed(1)}%`}
                    </TableCell>
                    <TableCell className="tw:text-right">{row.impressions.toLocaleString()}</TableCell>
                    <TableCell className="tw:text-right">{row.viewable.toLocaleString()}</TableCell>
                    <TableCell className="tw:text-right">{row.clicks.toLocaleString()}</TableCell>
                    <TableCell className="tw:text-right tw:font-semibold">
                      {row.ctr === null ? "—" : `${row.ctr.toFixed(2)}%`}
                    </TableCell>
                    {showRowActions && <TableCell className="tw:text-right tw:space-x-1">
                      {kind === "house" && row.id && (
                        <Link
                          href={link(`/admin/house-ads/${row.id}/performance`)}
                          className="tw:text-xs tw:text-[var(--color-crimson)] tw:hover:underline tw:inline-flex tw:items-center tw:gap-0.5"
                        >
                          <span>Drilldown</span>
                          <ExternalLink size={11} />
                        </Link>
                      )}
                      {kind === "websites" && row.id && (
                        <Link
                          href={link(`/admin/websites/${row.id}/performance`)}
                          className="tw:text-xs tw:text-[var(--color-crimson)] tw:hover:underline tw:inline-flex tw:items-center tw:gap-0.5"
                        >
                          <span>Slots</span>
                          <ExternalLink size={11} />
                        </Link>
                      )}
                      {row.promoterId && (
                        <Link
                          href={link(`/admin/promoters/${row.promoterId}/performance`)}
                          className="tw:text-xs tw:text-[var(--text-secondary)] tw:hover:underline"
                        >
                          Promoter
                        </Link>
                      )}
                      {row.websiteId && (
                        <>
                          {row.promoterId && <span aria-hidden="true">·</span>}
                          <Link
                            href={link(`/admin/websites/${row.websiteId}/performance`)}
                            className="tw:text-xs tw:text-[var(--text-secondary)] tw:hover:underline"
                          >
                            Website
                          </Link>
                        </>
                      )}
                    </TableCell>}
                  </TableRow>
                ))}
                {data.items.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={showRowActions ? 9 : 8} className="tw:text-center tw:py-6 tw:text-sm tw:text-[var(--text-secondary)]">
                      No registered inventory matches this scope and time filter.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            {/* Pagination */}
            <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:p-3 tw:border-t tw:border-[var(--border-subtle)] tw:text-xs tw:text-[var(--text-secondary)]">
              <span>
                Page {data.page} · {data.total} records total
              </span>
              <div className={`tw:flex tw:items-center tw:gap-2 ${reflow.actions}`}>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() => filter("page", String(data.page - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page * data.limit >= data.total}
                  onClick={() => filter("page", String(data.page + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </Card>

          {/* Daily Trend Table */}
          <Card className="tw:border-[var(--border-subtle)]">
            <CardHeader className="tw:p-4 tw:pb-2 tw:border-b tw:border-[var(--border-subtle)]">
              <CardTitle className="tw:text-sm tw:font-semibold tw:flex tw:items-center tw:gap-1.5">
                <TrendingUp size={15} />
                Daily Delivery Trend (UTC)
              </CardTitle>
            </CardHeader>
            <Table scrollLabel="Daily delivery trend" style={{ minWidth: "22rem" }}>
              <TableHeader>
                <TableRow>
                  <TableHead>Day</TableHead>
                  <TableHead className="tw:text-right">Serves</TableHead>
                  <TableHead className="tw:text-right">Renders</TableHead>
                  <TableHead className="tw:text-right">Clicks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.series.map((row) => (
                  <TableRow key={row.day}>
                    <TableCell className="tw:font-mono tw:text-xs">{formatDay(row.day?.slice(0, 10) ?? '', locale)}</TableCell>
                    <TableCell className="tw:text-right">{row.serves.toLocaleString()}</TableCell>
                    <TableCell className="tw:text-right">{row.renders.toLocaleString()}</TableCell>
                    <TableCell className="tw:text-right">{row.clicks.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
                {data.series.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="tw:text-center tw:py-4 tw:text-xs tw:text-[var(--text-secondary)]">
                      No delivery activity in this period.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>

          {/* Inventory Breakdown */}
          {data.inventory && data.inventory.length > 0 && (
            <Card className="tw:border-[var(--border-subtle)]">
              <CardHeader className="tw:p-4 tw:pb-2 tw:border-b tw:border-[var(--border-subtle)]">
                <CardTitle className="tw:text-sm tw:font-semibold tw:flex tw:items-center tw:gap-1.5">
                  <Layers size={15} />
                  Inventory Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="tw:p-4 tw:pt-3 tw:space-y-2">
                {data.inventory.map((row) => (
                  <div key={row.inventoryClass} className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:text-sm tw:py-2 tw:border-b tw:border-[var(--border-subtle)] tw:last:border-0">
                    <span className="tw:font-medium tw:text-[var(--text-primary)] tw:capitalize">
                      {row.inventoryClass}
                    </span>
                    <span className="tw:text-[var(--text-secondary)]">
                      {row.serves.toLocaleString()} serves · {row.renders.toLocaleString()} renders · {row.clicks.toLocaleString()} clicks
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </section>
  );
}
