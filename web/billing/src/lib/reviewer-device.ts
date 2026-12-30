import type { FinancialProof } from './withdrawal-api';

/**
 * The reviewer's signing key is made in this browser and cannot be exported. CrimFig only ever receives the public
 * half, which another admin approves. Clearing this site's data deletes the key.
 */
export interface ReviewerDevice { keyId: string; publicKey: string; privateKey: CryptoKey }
export interface DeviceStore { read(): Promise<ReviewerDevice | null>; write(device: ReviewerDevice): Promise<void>; replace(device: ReviewerDevice): Promise<void> }
export type AdminAction = 'acknowledge' | 'freeze' | 'unfreeze' | 'resolve';
export interface AdminActionProof { keyId: string; actorId: string; personId: string; action: AdminAction; resource: string; requestId: string; issuedAt: number; expiresAt: number; signature: string }

// Lifting a stop needs a second person, who has 30 minutes. The gateway refuses longer ones.
const ACTION_LIFETIME_MS = 4 * 60 * 1000, SHARED_LIFETIME_MS = 30 * 60 * 1000, CLOCK_ALLOWANCE_MS = 15_000;
const base64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const base64url = (bytes: ArrayBuffer) => base64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function browserStore(): DeviceStore {
  const run = <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((done, fail) => {
    const open = indexedDB.open('crimfig-reviewer', 1);
    open.onupgradeneeded = () => { open.result.createObjectStore('device'); };
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('device', mode), request = work(tx.objectStore('device'));
      tx.oncomplete = () => { db.close(); done(request.result); };
      tx.onerror = tx.onabort = () => { db.close(); fail(tx.error); };
    };
  });
  return {
    read: async () => (await run<ReviewerDevice | undefined>('readonly', store => store.get('current'))) ?? null,
    // `add` refuses to replace a key that already exists.
    write: async device => { await run('readwrite', store => store.add(device, 'current')); },
    replace: async device => { await run('readwrite', store => store.put(device, 'current')); },
  };
}
export async function reviewerDevice(store: DeviceStore = browserStore()): Promise<ReviewerDevice | null> {
  try { return await store.read(); } catch { throw new Error('This browser did not allow saved reviewer keys. Use a normal window, not a private one.'); }
}
export async function createReviewerDevice(store: DeviceStore = browserStore()): Promise<ReviewerDevice> {
  return await reviewerDevice(store) ?? makeDevice(device => store.write(device));
}
/** Only for a key that was removed. A removed key can never be registered again. */
export const replaceReviewerDevice = (store: DeviceStore = browserStore()) => makeDevice(device => store.replace(device));
async function makeDevice(save: (device: ReviewerDevice) => Promise<void>): Promise<ReviewerDevice> {
  let device: ReviewerDevice;
  try {
    const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, false, ['sign', 'verify']) as CryptoKeyPair;
    const spki = await crypto.subtle.exportKey('spki', pair.publicKey), hash = new Uint8Array(await crypto.subtle.digest('SHA-256', spki));
    device = { keyId: `device-${Array.from(hash, b => b.toString(16).padStart(2, '0')).join('').slice(0, 32)}`, publicKey: base64(spki), privateKey: pair.privateKey };
  } catch { throw new Error('This browser cannot make a reviewer key. Update it, or use a current version of Chrome, Edge, Firefox or Safari.'); }
  try { await save(device); } catch { throw new Error('The reviewer key could not be saved. Use a normal window, not a private one.'); }
  return device;
}
async function sign(device: ReviewerDevice, fields: unknown[]) {
  return base64url(await crypto.subtle.sign({ name: 'Ed25519' }, device.privateKey, new TextEncoder().encode(JSON.stringify(fields))));
}
/** Proves that this browser holds the key it asks to register. */
export const signComputerRequest = (device: ReviewerDevice, requestId: string, actorId: string) => sign(device, ['approval-computer-request-v1', requestId, actorId, device.keyId]);
/** One authenticator code covers the selection. This computer signs each withdrawal on its own. */
export async function signReview(device: ReviewerDevice, stepUp: FinancialProof, digest: string): Promise<FinancialProof> {
  if (stepUp.purpose !== 'independent_review' || stepUp.method !== 'totp' || !/^[a-f0-9]{64}$/.test(digest)) throw new Error('Confirm with your authenticator app first.');
  const proof: FinancialProof = { ...stepUp, method: 'device', digest, keyId: device.keyId, nonce: crypto.randomUUID() };
  proof.signature = await sign(device, ['financial-proof-v2', proof.version, proof.keyId, proof.purpose, proof.method, proof.audience, proof.environment,
    proof.digest, proof.actorId, proof.personId, proof.nonce, proof.issuedAt, proof.expiresAt]);
  return proof;
}
export async function signAdminAction(device: ReviewerDevice, input: { actorId: string; personId: string; action: AdminAction; resource: string; requestId?: string }, now = Date.now()): Promise<AdminActionProof> {
  const issuedAt = now - CLOCK_ALLOWANCE_MS, proof: AdminActionProof = { keyId: device.keyId, actorId: input.actorId, personId: input.personId, action: input.action,
    resource: input.resource, requestId: input.requestId ?? crypto.randomUUID(), issuedAt, expiresAt: issuedAt + (['unfreeze', 'resolve'].includes(input.action) ? SHARED_LIFETIME_MS : ACTION_LIFETIME_MS), signature: '' };
  proof.signature = await sign(device, ['financial-admin-action-v1', proof.keyId, proof.actorId, proof.personId, proof.action, proof.resource, proof.requestId, proof.issuedAt, proof.expiresAt]);
  return proof;
}
