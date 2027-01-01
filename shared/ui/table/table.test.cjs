// The shared table, stats and status parts, and the size and colour rules they depend on (PLAN-0225).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const blank = new JSDOM(''); Object.assign(global, { window: blank.window, document: blank.window.document }); if (!globalThis.navigator) global.navigator = blank.window.navigator; // Node 20 has none.
const React = require('react');
const { createRoot } = require('react-dom/client');
const { loadSource } = require('../../../web/ads/test/fixtures/load-source.cjs');

const h = React.createElement;
const root = path.resolve(__dirname, '../../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const table = () => loadSource('../../../shared/ui/table/Table.tsx');

async function show(element, run) {
  const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const mounted = createRoot(document.getElementById('root'));
  try {
    await React.act(async () => mounted.render(element));
    await run(document);
  } finally {
    await React.act(async () => mounted.unmount());
    Object.assign(global, prior);
    dom.window.close();
  }
}

test('a phone row opens and closes with a named button, without firing the row click', async () => {
  const { Table, TableBody, TableRow, TableCell, RowToggle } = table();
  let rowClicks = 0;
  const row = (name, key) => h(TableRow, { key, phoneDetails: true, onClick: () => { rowClicks += 1; } },
    h(TableCell, null, name, h(RowToggle, { label: `Details for ${name}` })), h(TableCell, { 'data-label': 'Budget' }, '$5.00'));
  await show(h(Table, { phoneCards: true }, h(TableBody, null, row('One', 1), row('Two', 2))), async page => {
    const [first, second] = page.querySelectorAll('tr'), button = first.querySelector('button');
    assert.equal(button.getAttribute('aria-label'), 'Details for One');
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    assert.equal(first.dataset.phoneDetails, 'closed');
    await React.act(async () => button.click());
    assert.equal(button.getAttribute('aria-expanded'), 'true');
    assert.equal(first.dataset.phoneDetails, 'open');
    assert.equal(second.dataset.phoneDetails, 'closed', 'other rows stay closed');
    await React.act(async () => button.click());
    assert.equal(first.dataset.phoneDetails, 'closed');
    assert.equal(rowClicks, 0);
  });
});

test('an ordinary row has no toggle state, and a toggle outside an opening row shows nothing', async () => {
  const { Table, TableBody, TableRow, TableCell, RowToggle } = table();
  await show(h(Table, null, h(TableBody, null, h(TableRow, null, h(TableCell, null, 'Plain', h(RowToggle, { label: 'Details' }))))), page => {
    assert.equal(page.querySelector('tr').hasAttribute('data-phone-details'), false);
    assert.equal(page.querySelector('button'), null);
  });
});

test('the table keeps its scroll name, options, number columns and totals row', async () => {
  const { Table, TableHeader, TableBody, TableFooter, TableRow, TableHead, TableCell } = table();
  await show(h(Table, { scrollLabel: 'Results', density: 'compact', pinLast: true, phoneCards: true, className: 'extra' },
    h(TableHeader, null, h(TableRow, null, h(TableHead, { numeric: true, className: 'wide' }, 'Spend'))),
    h(TableBody, null, h(TableRow, null, h(TableCell, { numeric: true }, '$1.00'))),
    h(TableFooter, null, h(TableRow, null, h(TableCell, { numeric: true }, '$1.00')))), page => {
    const region = page.querySelector('[role="region"]');
    assert.equal(region.getAttribute('aria-label'), 'Results');
    assert.equal(region.tabIndex, 0);
    assert.equal(region.firstChild.className, 'cf-table cf-table--compact cf-table--pin-last cf-table--cards extra');
    assert.equal(page.querySelector('th').className, 'cf-table-number wide');
    for (const cell of page.querySelectorAll('td')) assert.equal(cell.className, 'cf-table-number');
    assert.ok(page.querySelector('tfoot'));
  });
});

test('stats pair each label with its value, and show a real zero', async () => {
  const { Stats } = loadSource('../../../shared/ui/stats/Stats.tsx');
  await show(h(Stats, { label: 'Results', items: [{ label: 'Ad spend', value: '₦124,850,300.00', note: 'of ₦200,000,000.00' }, { label: 'Clicks', value: 0 }] }), page => {
    assert.equal(page.querySelector('dl').getAttribute('aria-label'), 'Results');
    assert.deepEqual([...page.querySelectorAll('dl > div')].map(group => [...group.children].map(part => part.textContent)),
      [['Ad spend', '₦124,850,300.00', 'of ₦200,000,000.00'], ['Clicks', '0']]);
  });
});

test('a status always shows its word', async () => {
  const { Status } = loadSource('../../../shared/ui/stats/Status.tsx');
  await show(h(Status, { tone: 'problem' }, 'Rejected'), page => {
    assert.equal(page.querySelector('.cf-status--problem').textContent, 'Rejected');
  });
});

const tokens = read('shared/ui/styles/tokens.css');
const themeValues = text => Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(match => [match[1], match[2]]));
const [lightText, rest] = tokens.split('[data-theme="dark"]');
const [darkText, desktopText] = rest.split('@media (min-width: 768px)');
const light = themeValues(lightText), dark = { ...light, ...themeValues(darkText) }, desktop = themeValues(desktopText);
const luminance = hex => {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (one, two) => { const [high, low] = [luminance(one), luminance(two)].sort((a, b) => b - a); return (high + 0.05) / (low + 0.05); };

test('small text reaches 4.5:1 on every background, in light and dark', () => {
  for (const [name, theme] of [['light', light], ['dark', dark]]) {
    for (const text of ['--text-primary', '--text-secondary', '--text-good'])
      for (const back of ['--bg-page', '--bg-surface', '--bg-elevated'])
        assert.ok(contrast(theme[text], theme[back]) >= 4.5, `${name} ${text} on ${back}`);
    assert.ok(contrast(theme['--status-problem-text'], theme['--status-problem-bg']) >= 4.5, `${name} problem status`);
    assert.notEqual(theme['--border-row'], theme['--bg-elevated'], `${name} row lines can be seen on a card`);
  }
});

test('11px is the smallest size, used only by stats and tables, and phone form boxes stay at 16px', () => {
  const sizes = Object.entries({ ...light, ...desktop }).filter(([name, value]) => /^--(type|text)-/.test(name) && value.endsWith('rem'));
  for (const [name, value] of sizes) assert.ok(parseFloat(value) >= (name === '--type-table-small' ? 0.6875 : 0.75), name);
  assert.equal(light['--type-input'], '1rem');
  const users = fs.readdirSync(path.join(root, 'shared/ui/styles')).filter(file => read(`shared/ui/styles/${file}`).includes('var(--type-table-small)'));
  assert.deepEqual(users.sort(), ['stats.css', 'table.css']);
  for (const app of ['ads', 'billing', 'auth']) assert.match(read(`web/${app}/src/app/globals.css`), /font: 400 var\(--type-input\)\/1\.4/, app);
});

// Text set by hand below 12px. Lower these as pages move to the shared parts. Never raise them.
test('no page adds more hand-set text below 12px', () => {
  const most = { ads: 71, billing: 12, auth: 9 };
  const small = /fontSize: ?['"]?(?:\d|1[01])(?:\.\d+)?(?:px|['",} ])|font-size: ?(?:\d|1[01])(?:\.\d+)?px/g;
  const files = folder => fs.readdirSync(folder, { withFileTypes: true }).flatMap(item => item.isDirectory() ? files(path.join(folder, item.name)) : /\.(tsx|css)$/.test(item.name) ? [path.join(folder, item.name)] : []);
  for (const [app, limit] of Object.entries(most)) {
    const found = files(path.join(root, `web/${app}/src`)).reduce((total, file) => total + (fs.readFileSync(file, 'utf8').match(small) ?? []).length, 0);
    assert.ok(found <= limit, `${app}: ${found} places set text below 12px, and the limit is ${limit}`);
  }
});
