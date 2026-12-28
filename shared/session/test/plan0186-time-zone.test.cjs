const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createSessionClient } = require('../dist');

test('time zone saves use the signed-in account and reject failed or mismatched answers', async () => {
  const calls = [];
  let answer = () => new Response(null, { status: 503 });
  const client = createSessionClient({ authOrigin: 'https://auth.crimfig.com', apiOrigins: [], fetch: async (url, init) => {
    if (url.endsWith('/refresh')) return Response.json({ accessToken: 'fixture', expiresIn: 900 });
    calls.push({ url, init });
    return answer();
  } });
  try {
    await assert.rejects(client.updateTimeZone('UTC'), /could not be saved/);
    answer = () => Response.json({ timeZone: 'Africa/Lagos' });
    await assert.rejects(client.updateTimeZone('UTC'), /Invalid time zone/);
    answer = () => Response.json({});
    await assert.rejects(client.updateTimeZone(null), /Invalid time zone/);
    for (const zone of ['UTC', null]) {
      answer = () => Response.json({ timeZone: zone });
      await client.updateTimeZone(zone);
      const { url, init } = calls.at(-1);
      assert.equal(url, 'https://auth.crimfig.com/api/v1/auth/profile/time-zone');
      assert.equal(init.method, 'PATCH');
      assert.deepEqual(JSON.parse(init.body), { timeZone: zone });
      assert.equal(init.headers.Authorization, 'Bearer fixture');
    }
  } finally { client.dispose(); }
});
