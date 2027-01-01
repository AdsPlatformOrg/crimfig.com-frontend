const rate = (value: unknown): value is number => Number.isFinite(value) && Number(value) > 0;
/** The naira value is empty when there is no CrimFig rate yet. The dollars are always shown. */
export function walletView(data: any) {
  const usd = data?.usd, fx = data?.ngnEquivalent ?? null;
  if (![usd?.availableCents, usd?.lockedCents, usd?.totalCents].every(value => Number.isSafeInteger(value) && value >= 0) ||
      usd.totalCents !== usd.availableCents + usd.lockedCents || (fx !== null && !rate(fx.exchangeRate)) || (data.buyRate != null && !rate(data.buyRate)) ||
      !Number.isFinite(new Date(data?.updatedAt).getTime())) {
    throw new Error('Invalid wallet response');
  }
  return {
    availableUsd: usd.availableCents / 100, lockedUsd: usd.lockedCents / 100, totalUsd: usd.totalCents / 100,
    /** Naira for $1 when withdrawing. */
    rate: fx === null ? null : fx.exchangeRate as number,
    /** Naira for $1 when adding money. An older Billing API sends one rate for both. */
    payRate: (data.buyRate === undefined ? fx?.exchangeRate ?? null : data.buyRate) as number | null,
  };
}
