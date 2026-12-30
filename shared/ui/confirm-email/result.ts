export type ConfirmEmailResult = 'sent' | 'confirmed' | 'wait' | 'limit' | 'signin' | 'error';

/** What Auth said when a new confirmation link was asked for. */
export async function confirmEmailResult(response: Response): Promise<ConfirmEmailResult> {
  if (response.ok) return 'sent';
  const body = await response.json().catch(() => null) as { code?: unknown } | null;
  if (body?.code === 'EMAIL_ALREADY_CONFIRMED') return 'confirmed';
  if (body?.code === 'CONFIRM_EMAIL_LIMIT') return 'limit';
  if (response.status === 429) return 'wait';
  return response.status === 401 ? 'signin' : 'error';
}
