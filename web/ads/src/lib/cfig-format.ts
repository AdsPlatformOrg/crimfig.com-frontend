/** Virtual units only. Never format as USD or funded fig. */
export function formatCfig(value: string | undefined): string {
  if (value === undefined || !/^\d+$/.test(value)) return "Unavailable";
  const amount = BigInt(value),
    whole = amount / 1_000_000n,
    fraction = (amount % 1_000_000n)
      .toString()
      .padStart(6, "0")
      .replace(/0+$/, "");
  return `${whole.toLocaleString("en-US")}${fraction ? "." + fraction : ""} $cfig`;
}

export function houseRewardEligibility(
  site: {
    verificationStatus?: string;
    verificationExpiresAt?: string;
    policyStatus?: string;
    isSuspended?: boolean;
    isActive?: boolean;
  },
  now = Date.now(),
): string {
  if (
    site.isSuspended ||
    site.isActive === false ||
    site.policyStatus === "suspended"
  )
    return site.isSuspended || site.policyStatus === "suspended"
      ? "This website is suspended and currently earns no $cfig."
      : "This website is inactive and currently earns no $cfig.";
  const expiry = Date.parse(site.verificationExpiresAt ?? "");
  if (
    site.verificationStatus !== "verified" ||
    !Number.isFinite(expiry) ||
    expiry <= now
  )
    return Number.isFinite(expiry) && expiry <= now
      ? "Website ownership expired. Verify again to restore eligibility for ads and promo rewards."
      : "Verify website ownership to qualify for promo ad rewards.";
  if (site.policyStatus === "approved")
    return "Website approved. When the rewards program is on, eligible promo ad views and clicks can earn $cfig after we check them.";
  if (site.policyStatus === "testing")
    return "This website is in testing and earns no $cfig.";
  if (site.policyStatus === "pending_approval")
    return "Your website is waiting for review. It earns no $cfig while you wait.";
  return "Your website needs approval before it can earn $cfig.";
}

/** Decimal promotional units to exact micro-cfig; never round user input. */
export function parseCfig(value: string): string | null {
  if (!/^(0|[1-9][0-9]{0,11})(\.[0-9]{1,6})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const units = BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, "0"));
  return units > 0n ? units.toString() : null;
}
