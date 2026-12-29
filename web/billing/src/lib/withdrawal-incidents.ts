import { billingData } from './billing-api';
import type { AdminAction, AdminActionProof } from './reviewer-device';

export interface IncidentOverview {
  actorId: string; personId: string;
  holds: { scope: string; created_at: string }[];
  incidents: { id: string; severity: 'RED' | 'HIGH'; state: string; kind: string; created_at: string }[];
  pending: { request_id: string; action: AdminAction; resource: string; expires_at: string; signatures: number }[];
}
const text = (v: unknown) => typeof v === 'string' && v.length > 0;
export async function loadIncidents(): Promise<IncidentOverview> {
  const data = await billingData<IncidentOverview>('/api/v1/admin/security/incidents');
  if (!data || !text(data.actorId) || !text(data.personId) || ![data.holds, data.incidents, data.pending].every(Array.isArray)
    || data.holds.some(h => !text(h.scope)) || data.incidents.some(i => !text(i.id) || !text(i.state)) || data.pending.some(p => !text(p.request_id) || !text(p.resource) || !text(p.action)))
    throw new Error('Security status could not be confirmed.');
  return data;
}
export async function sendIncidentAction(proof: AdminActionProof): Promise<'recorded' | 'applied'> {
  const data = await billingData<{ state: 'recorded' | 'applied' }>('/api/v1/admin/security/incidents/actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proof }) });
  if (!['recorded', 'applied'].includes(data?.state)) throw new Error('The action could not be confirmed. Refresh to check.');
  return data.state;
}
/** Joining a request someone else already signed counts as the second approval. */
export function sharedRequest(overview: IncidentOverview, action: AdminAction, resource: string) {
  return overview.pending.find(p => p.action === action && p.resource === resource)?.request_id;
}
