/** Why a request did not show a paid ad, in plain words. The codes come from the ad server's decision records. */
const reasons: Record<string, string> = {
  PAID_ADS_OFF: 'Paid ads are switched off for the whole platform.',
  AUCTION_RULES_MISMATCH: 'Ads and Billing are using different auction rules.',
  BILLING_NOT_CONFIGURED: 'Ads is not connected to Billing.',
  BILLING_KEY_REJECTED: 'Billing did not accept the Ads service.',
  BILLING_UNREACHABLE: 'Billing could not be reached.',
  EVIDENCE_KEY_MISSING: 'The server could not sign the ad record.',
  BILLING_OUTCOME_UNCONFIRMED: 'Billing did not confirm the money for the ad in time.',
  BILLING_SUPPLY_INELIGIBLE: 'Billing refused this slot or website. This includes an owner advertising on their own website.',
  DELIVERY_DEADLINE_EXCEEDED: 'Choosing an ad took too long.',
  SLOT_INSTALLATION_PENDING: 'The slot is still waiting for its code to be found.',
  SLOT_TESTING_MODE: 'The slot is in testing, so only house ads show.',
  WEBSITE_POLICY_NOT_APPROVED: 'The website is not approved for paid ads.',
  TRAFFIC_CONTROL_RESTRICTION: 'Paid ads are limited here by a traffic rule.',
  NO_PAID_CANDIDATES: 'No paid ad was available.',
  AUCTION_NO_WINNER: 'Paid ads were available, but none could win.',
  TARGETING_CRITERIA_MISMATCH: 'No paid ad was aimed at this visitor.',
  CREATIVE_RENDITION_INCOMPATIBLE: 'No paid ad fits this slot size.',
  SLOT_FORMAT_MISMATCH: 'The ad does not fit this slot type.',
  COUNTRY_MISMATCH: 'The ad is for another country.',
  STATE_MISMATCH: 'The ad is for another state.',
  CITY_MISMATCH: 'The ad is for another city.',
  DEVICE_MISMATCH: 'The ad is for another type of device.',
  SCHEDULE_MISMATCH: 'The ad does not run at this time of day.',
  INVALID_SCHEDULE: 'The ad has a schedule we could not read.',
  FREQUENCY_CAP_REACHED: 'This visitor already saw the ad as often as allowed today.',
  HOURLY_PACING_EXHAUSTED: 'The campaign used its budget for this hour.',
  INSUFFICIENT_BUDGET: 'The campaign has too little budget left.',
  INSUFFICIENT_AVAILABLE_EXPOSURE: 'The rest of the campaign budget is already held for other ads.',
  BELOW_MODEL_BID_FLOOR: 'The bid was below the lowest price allowed.',
  INVALID_BID_VALUE: 'The campaign has a bid we could not use.',
  INVALID_PRICING_VERSION: 'The campaign uses an old price format.',
  CATEGORY_DISALLOWED: 'The website does not accept this kind of ad.',
  CAMPAIGN_NOT_STARTED: 'The campaign has not started yet.',
  CAMPAIGN_ENDED: 'The campaign has ended.',
  CAMPAIGN_NOT_SERVING_ELIGIBLE: 'The campaign is not on and approved.',
  SAME_BIDDER_SECONDARY_CREATIVE: 'Another ad from the same advertiser was chosen.',
  REQUEST_NOT_SERVED: 'The request failed before an ad was chosen.',
};

export function auctionReason(code?: string) {
  if (!code) return undefined;
  if (code.startsWith('TRAFFIC_RISK_')) return 'The visit looked suspicious, so paid ads were held back.';
  const words = code.toLowerCase().replaceAll('_', ' ');
  if (!reasons[code] && code.startsWith('BILLING_')) return `Billing refused the ad: ${words.slice(8)}.`;
  return reasons[code] ?? `Other reason: ${words}.`;
}

const kinds: Record<string, string> = {
  house: 'House ad', shadow: 'House ad (testing)', paid: 'Paid ad', bonus_promo: 'Paid ad (bonus credit)',
  direct: 'Sponsor ad', simulated_paid: 'Test paid ad', no_fill: 'No ad',
};

export function adKind(inventoryClass?: string) {
  return kinds[inventoryClass ?? ''] ?? 'Other';
}
