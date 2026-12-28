export interface AccountStatus { isSuspended: boolean; suspensionReason: string | null }
export function parseAccountStatus(value: unknown): AccountStatus {
  const data = value as AccountStatus | null;
  if (!data || typeof data.isSuspended !== 'boolean' || !(data.suspensionReason === null || typeof data.suspensionReason === 'string')) {
    throw new Error('Account status is unavailable. Please retry.');
  }
  return { isSuspended: data.isSuspended, suspensionReason: data.suspensionReason };
}
