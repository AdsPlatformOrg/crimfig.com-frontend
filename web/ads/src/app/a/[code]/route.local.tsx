import { NextResponse, type NextRequest } from 'next/server';

/** The short partner link, /a/code. The server decides which approved page it opens. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const response = NextResponse.redirect(new URL(`/api/v1/partner-links/open/${encodeURIComponent(code)}`, request.nextUrl.origin), 302);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
