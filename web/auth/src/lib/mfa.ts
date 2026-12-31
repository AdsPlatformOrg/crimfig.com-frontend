import { getApiUrl } from './config';
import { consentSession } from './consent';

export type MfaProblem = 'expired' | 'code' | 'password' | 'limited' | 'exists' | 'restart' | 'unavailable' | 'emailCode' | 'emailWait' | 'emailLimit' | 'emailNotSent' | 'emailUnavailable';
export class MfaError extends Error {
  constructor(readonly problem: MfaProblem) { super(problem); }
}
export interface MfaStatus { mfaEnabled: boolean; backupCodesRemaining: number; enrollmentAvailable: boolean; approvalsFrom: string | null }

export interface SentEmailCode { sentTo: string; resendAt: number }

const handoffKey = 'crimfig-mfa-challenge', methodsKey = 'crimfig-mfa-methods', sentKey = 'crimfig-mfa-email-sent';
const validToken = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 4096;

/** The one-time sign-in token stays in this tab. It never appears in the address bar, history or server logs. */
export function saveMfaChallenge(token: unknown, methods?: unknown) {
  if (!validToken(token)) throw new Error('Sign-in could not be confirmed. Please try again.');
  clearMfaChallenge();
  window.sessionStorage.setItem(handoffKey, token);
  if (Array.isArray(methods) && methods.includes('email')) window.sessionStorage.setItem(methodsKey, methods.includes('app') ? 'app,email' : 'email');
}
/** Without a saved list, only the authenticator is offered, as before emailed codes existed. */
export function readSignInMethods(): { app: boolean; email: boolean } {
  let saved: string | null = null; try { saved = window.sessionStorage.getItem(methodsKey); } catch { /* Use the authenticator. */ }
  return { app: saved !== 'email', email: saved === 'email' || saved === 'app,email' };
}
/** Remembered in this tab, so refreshing the page does not send another email. */
export function readSentEmailCode(): SentEmailCode | null {
  try { const value = JSON.parse(window.sessionStorage.getItem(sentKey) ?? 'null'); return value && typeof value.sentTo === 'string' && Number.isFinite(value.resendAt) ? value : null; } catch { return null; }
}
export function readMfaChallenge(): string | null {
  try { const value = window.sessionStorage.getItem(handoffKey); return validToken(value) ? value : null; } catch { return null; }
}
export function clearMfaChallenge() { try { for (const key of [handoffKey, methodsKey, sentKey]) window.sessionStorage.removeItem(key); } catch { /* Already unavailable. */ } }

/** Keeps leading zeros, accepts pasted spaces, and accepts either kind of code. */
export function normaliseSignInCode(value: string) { return value.replace(/[\s-]/g, '').toUpperCase().slice(0, 8); }
export function normaliseEmailCode(value: string) { return value.replace(/\D/g, '').slice(0, 6); }
export function validBackupCode(value: string) { return /^[A-F0-9]{8}$/.test(value); }
export function validSignInCode(value: string) { return /^\d{6}$/.test(value) || validBackupCode(value); }

async function result(response: Response): Promise<any> {
  let data: any; try { data = await response.json(); } catch { data = null; }
  if (response.ok) { if (!data || typeof data !== 'object') throw new MfaError('unavailable'); return data; }
  const emailProblems: Record<string, MfaProblem> = { EMAIL_CODE_WAIT: 'emailWait', EMAIL_CODE_LIMIT: 'emailLimit', EMAIL_CODE_NOT_SENT: 'emailNotSent', EMAIL_CODE_UNAVAILABLE: 'emailUnavailable' };
  if (typeof data?.code === 'string' && Object.hasOwn(emailProblems, data.code)) throw new MfaError(emailProblems[data.code]);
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
export async function sendEmailCode(fetcher: typeof fetch = fetch): Promise<SentEmailCode> {
  const data = await challengeRequest('/api/v1/mfa/email-code', {}, fetcher);
  if (typeof data.sentTo !== 'string' || !Number.isFinite(data.resendInSeconds)) throw new MfaError('unavailable');
  const sent = { sentTo: data.sentTo, resendAt: Date.now() + data.resendInSeconds * 1000 };
  try { window.sessionStorage.setItem(sentKey, JSON.stringify(sent)); } catch { /* Only a refresh needs it. */ }
  return sent;
}
export async function verifyEmailCode(code: string, fetcher: typeof fetch = fetch): Promise<void> {
  if (!/^\d{6}$/.test(code)) throw new MfaError('emailCode');
  let data: any;
  try { data = await challengeRequest('/api/v1/mfa/email-code/verify', { code }, fetcher); }
  catch (problem) { throw problem instanceof MfaError && problem.problem === 'code' ? new MfaError('emailCode') : problem; }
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
