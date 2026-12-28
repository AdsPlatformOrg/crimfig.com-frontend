import { createHash } from 'node:crypto';
import { refreshLockHostScript } from '@crimfig/session';

// Every signed-in app opens this page in a hidden frame before renewing a session,
// so it is a bare document: no app layout, styles, fonts or framework scripts.
export const dynamic = 'force-static';

const localPorts = [3005, 3006, 3007, 3105, 3106, 3107];
const frameAncestors = [
  "'self'",
  'https://ads.crimfig.com', 'https://billing.crimfig.com',
  'https://staging-ads.crimfig.com', 'https://staging-billing.crimfig.com',
  ...['localhost', '127.0.0.1'].flatMap(host => localPorts.map(port => `http://${host}:${port}`)),
].join(' ');

export function GET() {
  const script = refreshLockHostScript();
  const hash = createHash('sha256').update(script).digest('base64');
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Session coordination</title></head><body><script>${script}</script></body></html>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': `default-src 'none'; script-src 'sha256-${hash}'; base-uri 'none'; form-action 'none'; frame-ancestors ${frameAncestors}`,
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    },
  );
}
