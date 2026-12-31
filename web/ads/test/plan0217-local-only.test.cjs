const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const ads = path.join(__dirname, '..');
const load = (file) => {
  const loaded = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path.join(ads, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('module', 'exports', 'require', code)(loaded, loaded.exports, (id) => id.endsWith('local-only')
    ? { localPageExtensions: () => ['tsx'] } : { backendOrigin: () => '', billingBackends: () => ({}) });
  return loaded.exports;
};
const { localPageExtensions } = load('local-only.ts');
const files = (folder) => fs.readdirSync(folder, { recursive: true, encoding: 'utf8' })
  .map((file) => path.join(folder, file)).filter((file) => fs.statSync(file).isFile());
const local = { NODE_ENV: 'development', LOCAL_PARTNER_LINKS: 'true' };

test('local pages exist only for the development server on this computer', () => {
  assert.ok(localPageExtensions(local).includes('local.tsx'));
  for (const env of [
    {}, { NODE_ENV: 'development' }, { ...local, NODE_ENV: 'production' }, { ...local, NODE_ENV: undefined },
    { ...local, LOCAL_PARTNER_LINKS: '1' }, { ...local, RAILWAY_ENVIRONMENT_NAME: 'staging' },
    { ...local, RAILWAY_ENVIRONMENT_NAME: 'production' }, { ...local, RAILWAY_PROJECT_ID: '' },
  ]) assert.deepEqual(localPageExtensions(env), ['tsx', 'ts', 'jsx', 'js'], JSON.stringify(env));
});

test('no released file mentions affiliate or partner links, and old addresses go to the publisher home', async () => {
  const released = [...files(path.join(ads, 'src')), ...files(path.join(ads, 'public'))]
    .filter((file) => /\.(tsx?|json|js|css)$/.test(file) && !/\.local\.(tsx?|module\.css)$/.test(file));
  assert.ok(released.length > 100);
  assert.deepEqual(released.filter((file) => /affiliate|partner.?links|publisher\/individuals/i.test(fs.readFileSync(file, 'utf8'))), []);
  const redirects = await load('next.config.ts').default.redirects();
  for (const source of ['/individuals', '/publisher/individuals'])
    assert.equal(redirects.find((item) => item.source === source).destination, '/publisher');
});

test('locked files are used only by other locked files', () => {
  const locked = files(path.join(ads, 'src')).filter((file) => /\.local\.(tsx?|module\.css)$/.test(file));
  assert.ok(locked.length >= 4);
  const released = files(path.join(ads, 'src')).filter((file) => /\.tsx?$/.test(file) && !locked.includes(file));
  assert.deepEqual(released.filter((file) => /from\s+['"][^'"]*\.local(\.module\.css)?['"]|import\(['"][^'"]*\.local/.test(fs.readFileSync(file, 'utf8'))), []);
});

test('commission is whole cents', () => {
  const { centsFrom } = load('src/app/(workspace)/partner-links/partner-links.local.ts');
  assert.deepEqual(['5', '5.5', '0.29', ' 19.99 ', '9999.99'].map(centsFrom), [500, 550, 29, 1999, 999999]);
  assert.deepEqual(['', '0', '0.00', '-1', '1.234', '1,000', '1e3', 'abc', '10000'].map(centsFrom), Array(9).fill(null));
});
