const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const postcss = require('postcss');
const tailwind = require('@tailwindcss/postcss');

test('admin performance report uses generated layout and keyboard-scrollable tables', async () => {
  const adsRoot = path.resolve(__dirname, '..');
  const report = fs.readFileSync(path.join(adsRoot, 'src/components/console/AdminPerformanceView.tsx'), 'utf8');
  const stylesheet = path.join(adsRoot, 'src/app/globals.css');
  const { root } = await postcss([tailwind({ base: adsRoot, optimize: false })])
    .process(fs.readFileSync(stylesheet, 'utf8'), { from: stylesheet });

  for (const minimum of ['12rem', '8rem']) {
    const columns = `repeat(auto-fit,minmax(min(100%,${minimum}),1fr))`;
    assert.ok(report.includes(`tw:grid-cols-[${columns}]`));
    let compiled = false;
    root.walkDecls('grid-template-columns', declaration => {
      if (declaration.value.replace(/\s/g, '') === columns) compiled = true;
    });
    assert.ok(compiled, `compiled responsive grid with a ${minimum} minimum`);
  }

  for (const [property, value] of [['gap', '1.25rem'], ['padding', '0.875rem'], ['padding-inline', '0.75rem']]) {
    let compiled = false;
    root.walkDecls(property, declaration => {
      if (declaration.value === value) compiled = true;
    });
    assert.ok(compiled, `compiled report spacing: ${property} ${value}`);
  }

  assert.match(report, /installationStatus === "verified"\s*\? "success"/);
  assert.match(report, /installResult.status === "verified"\s*\? "tw:bg-emerald/);

  for (const field of ['range', 'inventory', 'format', 'from', 'to']) {
    assert.match(report, new RegExp(`<label htmlFor="performance-${field}"`));
    assert.match(report, new RegExp(`<(select|input) id="performance-${field}"`));
  }
  assert.match(report, /<Table scrollLabel="Performance breakdown"/);
  assert.match(report, /<Table scrollLabel="Daily delivery trend"/);
});
