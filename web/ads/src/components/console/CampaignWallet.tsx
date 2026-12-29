"use client";
import { useEffect, useState } from "react";
import { ActionFeedback } from "@/components/ui/action-feedback";
import { Button } from "@/components/ui/button";
import { ecosystemOrigin } from "../../../../../shared/ui/origins";
import { fetchBillingOverview } from "../../lib/billing-api";
import { formatUsd } from "./billing/format";

/** The wallet balance beside the campaign budget, with a way to add money and come back. */
export function CampaignWallet({ budgetUsd, campaignId, returnTo, refresh, onAddMoney }: {
  budgetUsd: number; campaignId: string; returnTo: string; refresh: number; onAddMoney: (url: string) => void;
}) {
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof fetchBillingOverview>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    fetchBillingOverview()
      .then(value => { if (active) { setOverview(value); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [refresh, attempt]);

  const billing = new URL("/dashboard", ecosystemOrigin("billing", process.env.NEXT_PUBLIC_BILLING_WEB_URL));
  billing.search = new URLSearchParams({ funding_source: "ads", campaign: returnTo }).toString();
  const addMoney = <Button type="button" variant="outline" size="sm" onClick={() => onAddMoney(billing.href)}>Add money</Button>;

  if (failed) return <ActionFeedback variant="warning" title="Your wallet balance could not be loaded"
    action={<Button type="button" variant="outline" size="sm" onClick={() => setAttempt(value => value + 1)}>Try again</Button>} />;
  if (!overview) return <p role="status">Loading your wallet balance…</p>;
  // Money already reserved for this campaign counts towards its budget.
  const reserved = overview.escrows.find(escrow => escrow.campaignId === campaignId && escrow.status === "active")?.remainingUsd ?? 0;
  const missing = Math.round((budgetUsd - reserved - overview.wallet.availableUsd) * 100) / 100;
  if (Number.isFinite(missing) && missing > 0) return <ActionFeedback variant="warning"
    title={`Wallet balance: ${formatUsd(overview.wallet.availableUsd)}`} action={addMoney}>
    Add {formatUsd(missing)} or choose a smaller budget before you submit.
  </ActionFeedback>;
  return <p>Wallet balance: <strong>{formatUsd(overview.wallet.availableUsd)}</strong></p>;
}
