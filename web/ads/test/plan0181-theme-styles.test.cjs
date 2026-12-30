// Source-level guard for the PLAN-0181 Phase 1 rules. Rendered contrast, wrapping and
// icon visibility are checked separately in a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const postcss = require('postcss');

const src = path.resolve(__dirname, '../src');
const parse = file => postcss.parse(fs.readFileSync(path.join(src, file), 'utf8'));
const globals = parse('app/globals.css');
const tokens = parse('../../../shared/ui/styles/tokens.css');
const reflow = parse('components/console/WorkspaceReflow.module.css');
const variants = ['info', 'success', 'warning', 'destructive'];

const customProperties = selector => {
  const values = {};
  for (const sheet of [tokens, globals]) sheet.walkRules(rule => {
    if (rule.selector === selector) rule.each(node => { if (node.prop?.startsWith('--')) values[node.prop] = node.value; });
  });
  return values;
};
const light = customProperties(':root');
const dark = { ...light, ...customProperties('[data-theme="dark"]') };

// Later declarations win. The dark alert selectors all have equal specificity, above the base ones.
function alertColors(variant, theme) {
  const colors = {};
  for (const wantDark of theme === dark ? [false, true] : [false]) {
    globals.walkRules(rule => {
      if (!new RegExp(`\\.cf-alert--${variant}(?![\\w-])`).test(rule.selector)) return;
      if (rule.selector.includes('[data-theme="dark"]') !== wantDark) return;
      rule.each(node => { if (node.prop === 'color' || node.prop === 'background') colors[node.prop] = node.value; });
    });
  }
  const resolve = value => value.replace(/^var\((--[\w-]+)\)$/, (_, name) => theme[name]);
  return { text: resolve(colors.color), background: resolve(colors.background) };
}

function contrast(first, second) {
  const luminance = hex => {
    const [r, g, b] = hex.match(/^#(..)(..)(..)$/).slice(1)
      .map(part => parseInt(part, 16) / 255)
      .map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

test('no alert variant falls below 4.5:1 in either theme', () => {
  for (const [name, theme] of [['dark', dark], ['light', light]]) {
    for (const variant of variants) {
      const { text, background } = alertColors(variant, theme);
      const ratio = contrast(text, background);
      assert.ok(ratio >= 4.5, `${name} ${variant}: ${text} on ${background} is ${ratio.toFixed(2)}:1`);
    }
  }
});

test('the workspace module does not keep a second copy of the alert colors', () => {
  reflow.walkRules(rule => assert.doesNotMatch(rule.selector, /cf-alert/));
});

test('table headers opt out of the workspace break-anywhere rule', () => {
  const wrapping = {};
  reflow.walkDecls('overflow-wrap', node => { wrapping[node.parent.selector] = node.value; });
  assert.equal(wrapping['.content'], 'anywhere', 'long IDs and URLs still wrap');
  assert.equal(wrapping['.content th'], 'normal');
});

test('dark date and time fields use dark native controls without changing the whole page', () => {
  const rules = [];
  globals.walkDecls('color-scheme', node => rules.push([node.parent.selector, node.value]));
  assert.equal(rules.length, 2);
  for (const [selector, value] of rules) {
    assert.equal(value, 'dark');
    assert.match(selector, /^\[data-theme="dark"\] (input:is\(|\.cf-select$)/);
  }
  const [selector] = rules.find(([name]) => name.includes('input:is('));
  for (const type of ['date', 'datetime-local', 'time']) assert.ok(selector.includes(`[type="${type}"]`), type);
});
