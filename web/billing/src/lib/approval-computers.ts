import type { ReviewerDevice } from './reviewer-device';
import { signComputerRequest } from './reviewer-device';
import { step } from './withdrawal-api';

export const KEY_ENDING = 8;
export type ComputerState = 'waiting' | 'approved' | 'registered' | 'refused' | 'cancelled' | 'expired' | 'failed' | 'removing' | 'removed';
const states: ComputerState[] = ['waiting', 'approved', 'registered', 'refused', 'cancelled', 'expired', 'failed', 'removing', 'removed'];
export interface OwnComputer { id: string; keyId: string; state: ComputerState; requestedAt: string; expiresAt: string; usableFrom: string | null }
export interface WaitingComputer { id: string; name: string | null; email: string; requestedAt: string; expiresAt: string; samePerson: boolean }
export interface RegisteredComputer { id: string; name: string | null; email: string; own: boolean; state: 'registered' | 'removing'; usableFrom: string | null }
export interface ComputerOverview {
  actorId: string; canRequest: boolean; registrationRunning: boolean; otherApprovers: number;
  authenticator: 'missing' | 'waiting' | 'ready'; authenticatorReadyFrom: string | null;
  own: OwnComputer[]; waiting: WaitingComputer[]; registered: RegisteredComputer[];
  /** When this account can approve, apart from its computer. `readyFrom` is null while something is missing. Older servers do not send it. */
  withdrawalAccess?: { given: boolean; readyFrom: string | null };
}
const path = '/api/v1/auth/platform-access/approval-computers', said = (message: string) => message;
const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const problems = { 400: said, 403: said, 409: said, 429: (message: string) => /asked|attempts/i.test(message) ? message : 'Too many tries. Wait a minute, then try again.', 503: said };
const date = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));

export async function loadComputers(): Promise<ComputerOverview> {
  const data = await step<ComputerOverview>(path, undefined, { 403: 'You need Platform Admin access to see approval computers.' });
  if (typeof data.actorId !== 'string' || [data.canRequest, data.registrationRunning].some(v => typeof v !== 'boolean') || !Number.isSafeInteger(data.otherApprovers) || !['missing', 'waiting', 'ready'].includes(data.authenticator)
    || ![data.own, data.waiting, data.registered].every(Array.isArray) || data.own.some(r => !states.includes(r?.state) || typeof r.keyId !== 'string') || data.waiting.some(r => typeof r?.email !== 'string' || !date(r.requestedAt) || !date(r.expiresAt))
    || data.registered.some(r => typeof r?.email !== 'string' || !['registered', 'removing'].includes(r.state))) throw new Error('Approval computers could not be loaded. Refresh to try again.');
  const access = data.withdrawalAccess;
  return { ...data, withdrawalAccess: typeof access?.given === 'boolean' ? { given: access.given, readyFrom: date(access.readyFrom) ? access.readyFrom : null } : undefined };
}
async function change(url: string, body: unknown, id: string, expected: ComputerState[]) {
  const data = await step<{ id: string; state: ComputerState }>(url, post(body), problems);
  if (data.id !== id || !expected.includes(data.state)) throw new Error('This could not be confirmed. Refresh to check.');
}
export async function requestComputer(device: ReviewerDevice, actorId: string) {
  const requestId = crypto.randomUUID();
  await change(path, { requestId, publicKey: device.publicKey, signature: await signComputerRequest(device, requestId, actorId) }, requestId, ['waiting']);
}
export const cancelComputer = (id: string) => change(`${path}/${id}/cancel`, {}, id, ['cancelled']);
export const approveComputer = (id: string, code: string, keyIdEnding: string) => change(`${path}/${id}/decision`, { decision: 'approve', code, keyIdEnding }, id, ['approved']);
export const refuseComputer = (id: string) => change(`${path}/${id}/decision`, { decision: 'refuse' }, id, ['refused']);
/** Your own computer needs no code. */
export const removeComputer = (id: string, code?: string) => change(`${path}/${id}/removal`, code ? { code } : {}, id, ['removing']);
