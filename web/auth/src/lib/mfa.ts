import { getApiUrl } from './config';
import { consentSession } from './consent';

export type MfaProblem = 'expired' | 'code' | 'password' | 'limited' | 'exists' | 'restart' | 'unavailable';
export class MfaError extends Error {
  constructor(readonly problem: MfaProblem) { super(problem); }
}
export interface MfaStatus { mfaEnabled: boolean; backupCodesRemaining: number; enrollmentAvailable: boolean; approvalsFrom: string | null }

const handoffKey = 'crimfig-mfa-challenge';
const validToken = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 4096;

/** The one-time sign-in token stays in this tab. It never appears in the address bar, history or server logs. */
export function saveMfaChallenge(token: unknown) {
  if (!validToken(token)) throw new Error('Sign-in could not be confirmed. Please try again.');
  window.sessionStorage.setItem(handoffKey, token);
}
export function readMfaChallenge(): string | null {
  try { const value = window.sessionStorage.getItem(handoffKey); return validToken(value) ? value : null; } catch { return null; }
}
export function clearMfaChallenge() { try { window.sessionStorage.removeItem(handoffKey); } catch { /* Already unavailable. */ } }

/** Keeps leading zeros, accepts pasted spaces, and accepts either kind of code. */
export function normaliseSignInCode(value: string) { return value.replace(/[\s-]/g, '').toUpperCase().slice(0, 8); }
export function validSignInCode(value: string) { return /^\d{6}$/.test(value) || /^[A-F0-9]{8}$/.test(value); }

async function result(response: Response): Promise<any> {
  let data: any; try { data = await response.json(); } catch { data = null; }
  if (response.ok) { if (!data || typeof data !== 'object') throw new MfaError('unavailable'); return data; }
  throw new MfaError(response.status === 401 ? 'expired' : response.status === 429 ? 'limited' : response.status === 409 ? 'exists'
    : response.status === 403 ? (data?.code === 'PASSWORD_REJECTED' ? 'password' : 'code') : response.status === 400 ? 'restart' : 'unavailable');
}
async function challengeRequest(path: string, body: object, fetcher: typeof fetch) {
  const token = readMfaChallenge(); if (!token) throw new MfaError('expired');
  let response: Response;
  try {
    response = await fetcher(getApiUrl(path), { method: 'POST', credentials: 'include', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  } catch { throw new MfaError('unavailable'); }
  return result(response);
}
export async function verifySignInCode(code: string, fetcher: typeof fetch = fetch): Promise<void> {
  if (!validSignInCode(code)) throw new MfaError('code');
  const data = await challengeRequest('/api/v1/mfa/verify', { code }, fetcher);
  if (typeof data.accessToken !== 'string' || !data.accessToken) throw new MfaError('unavailable');
  clearMfaChallenge();
}
export async function requestMfaReset(fetcher: typeof fetch = fetch): Promise<void> { await challengeRequest('/api/v1/mfa/reset-requests', {}, fetcher); }

async function signedIn(path: string, body?: object) {
  const session = consentSession();
  let response: Response;
  try {
    await session.bootstrap();
    response = await session.request(new URL(path, window.location.origin), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  } catch { throw new MfaError('unavailable'); }
  return result(response);
}
export async function loadMfaStatus(): Promise<MfaStatus> {
  const data = await signedIn('/api/v1/mfa/status');
  if (typeof data.mfaEnabled !== 'boolean' || typeof data.enrollmentAvailable !== 'boolean' || !Number.isSafeInteger(data.backupCodesRemaining)
    || (data.approvalsFrom !== null && !Number.isFinite(Date.parse(data.approvalsFrom)))) throw new MfaError('unavailable');
  return data;
}
export async function startMfaSetup(password: string): Promise<{ secret: string; qrCodeDataUrl: string }> {
  const data = await signedIn('/api/v1/mfa/totp/enroll', { password });
  if (typeof data.secret !== 'string' || !/^[A-Z2-7]{16,128}$/.test(data.secret) || typeof data.qrCodeDataUrl !== 'string' || !data.qrCodeDataUrl.startsWith('data:image/png;base64,')) throw new MfaError('unavailable');
  return { secret: data.secret, qrCodeDataUrl: data.qrCodeDataUrl };
}
export async function confirmMfaSetup(code: string): Promise<string[]> {
  const data = await signedIn('/api/v1/mfa/totp/confirm', { code });
  if (!Array.isArray(data.backupCodes) || data.backupCodes.length !== 8 || data.backupCodes.some((c: unknown) => typeof c !== 'string' || !/^[A-F0-9]{8}$/.test(c))) throw new MfaError('unavailable');
  return data.backupCodes;
}
export async function turnOffMfa(password: string, code: string): Promise<void> { await signedIn('/api/v1/mfa/totp/disable', { password, code }); }
