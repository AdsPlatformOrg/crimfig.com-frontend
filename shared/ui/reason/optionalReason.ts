export const NO_REASON = 'No reason given';

/** The server keeps a reason of at least 3 characters for every recorded action, so an empty or very short one is filled in. */
export function optionalReason(text: string) {
  const reason = text.trim();
  return !reason ? NO_REASON : reason.length < 3 ? `Note: ${reason}` : reason;
}
