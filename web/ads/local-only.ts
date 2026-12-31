/**
 * Unreleased pages end in `.local.tsx` (PLAN-0217). Next.js sees them only under `next dev` on a developer's own
 * computer with the switch on. `next build` always runs as production, so no deployed site contains them.
 */
const RELEASED = ['tsx', 'ts', 'jsx', 'js'];

export function localPageExtensions(env: Record<string, string | undefined> = process.env): string[] {
  const local = env.LOCAL_PARTNER_LINKS === 'true' && env.NODE_ENV === 'development' &&
    !Object.keys(env).some(key => /^RAILWAY_/i.test(key));
  return local ? ['local.tsx', ...RELEASED] : RELEASED;
}
