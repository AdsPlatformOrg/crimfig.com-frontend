/** The next page learns only which CrimFig site someone came from, never the page. API answers keep their own rules. */
export async function referrerPolicyHeaders() {
  return [{ source: '/((?!api/).*)', headers: [{ key: 'Referrer-Policy', value: 'strict-origin' }] }];
}
