export const DRAFT_PREFIX = "crimfig:campaign-draft:v1:";
export const DRAFT_LIFE_MS = 7 * 86400000;
export function bidEstimate(
  budget: number,
  bidCents: number,
  model: "cpm" | "cpc",
) {
  if (
    !Number.isFinite(budget) ||
    !Number.isFinite(bidCents) ||
    budget <= 0 ||
    bidCents <= 0
  )
    return null;
  return Math.floor(((budget * 100) / bidCents) * (model === "cpm" ? 1000 : 1));
}
export function readDraft(storage: Pick<Storage, "getItem">, userId: string) {
  const raw = storage.getItem(DRAFT_PREFIX + userId);
  if (!raw) return null;
  if (raw.length > 1000000) throw Error("Saved draft is too large.");
  const value = JSON.parse(raw);
  if (
    value.version !== 1 ||
    Date.now() - value.savedAt > DRAFT_LIFE_MS ||
    !Array.isArray(value.stacks) ||
    value.stacks.length > 20 ||
    value.stacks.some((s: any) => !Array.isArray(s.ads) || s.ads.length > 100)
  )
    return null;
  return value;
}
const draftKeys = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(
    (key): key is string => !!key?.startsWith(DRAFT_PREFIX),
  );
export function clearCampaignDrafts(storage: Storage) {
  for (const key of draftKeys(storage)) storage.removeItem(key);
}
/** Drafts outlive an expired session, so anything old, damaged or from another account goes as soon as we know who this is. */
export function tidyCampaignDrafts(storage: Storage, userId: string) {
  for (const key of draftKeys(storage)) {
    const owner = key.slice(DRAFT_PREFIX.length);
    let keep = owner === userId || owner.startsWith(userId + ":");
    try {
      keep = keep && readDraft(storage, owner) !== null;
    } catch {
      keep = false;
    }
    if (!keep) storage.removeItem(key);
  }
}
/** The form saves itself as soon as it opens. Drafts from before `changed` was saved count once they have a title. */
const worthKeeping = (draft: any) =>
  !!draft && (draft.changed ?? !!draft.title?.trim());
/** The new campaign this person started and did not finish, if there is one. */
export function unfinishedCampaign(storage: Storage, userId: string) {
  const draft = readDraft(storage, userId);
  if (!worthKeeping(draft)) return null;
  const keptUntil = new Date(draft.savedAt + DRAFT_LIFE_MS);
  return {
    title: String(draft.title ?? "").trim(),
    keptUntil: keptUntil.toISOString(),
  };
}
/** What to say before a sign-out that would erase someone's work. */
export function signOutWarning() {
  try {
    const unfinished = draftKeys(localStorage).some((key) =>
      worthKeeping(readDraft(localStorage, key.slice(DRAFT_PREFIX.length))),
    );
    return unfinished
      ? "You have an unfinished campaign on this device. Signing out erases it."
      : null;
  } catch {
    return null;
  }
}
