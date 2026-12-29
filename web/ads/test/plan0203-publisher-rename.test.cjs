// PLAN-0203: people see "Publisher". Old Promoter addresses still open the right page.
const assert = require('node:assert/strict');
const { readdirSync, readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

const root = join(__dirname, '../../..');
const sources = ['web/ads/src', 'web/auth/src', 'web/billing/src', 'shared/ui'].flatMap(dir =>
  readdirSync(join(root, dir), { recursive: true }).filter(name => /\.tsx?$/.test(name) && !/node_modules|[\\/]?test[\\/]/.test(name)).map(name => join(root, dir, name)));

test('no page text says Promoter, except the legal notice of the old name', () => {
  const found = [];
  for (const file of sources) {
    const text = readFileSync(file, 'utf8');
    if (!/promoter/i.test(text)) continue;
    const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    (function visit(node) {
      const words = ts.isJsxText(node) || ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node))
        && (/\s/.test(node.text.trim()) || /^Promoters?$/.test(node.text)));
      if (words && /(^|[^\w/.#-])promoters?(?![\w/-])/i.test(node.text) && !/previously called Promoters/.test(node.text) && node.text !== 'CrimFig Promoter') found.push(`${file}: ${node.text.trim().slice(0, 80)}`);
      ts.forEachChild(node, visit);
    })(tree);
  }
  assert.deepEqual(found, []);
});

test('old Promoter addresses redirect, and the pages exist at the new ones', () => {
  const config = readFileSync(join(root, 'web/ads/next.config.ts'), 'utf8');
  assert.match(config, /source: '\/promoter\/:path\*', destination: '\/publisher\/:path\*', permanent: false/);
  assert.ok(existsSync(join(root, 'web/ads/src/app/(workspace)/publisher/websites/[websiteId]/page.tsx')));
  assert.ok(!existsSync(join(root, 'web/ads/src/app/(workspace)/promoter')));
});
