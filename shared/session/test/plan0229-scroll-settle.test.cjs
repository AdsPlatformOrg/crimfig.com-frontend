const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const file = path.resolve(__dirname, '../../../web/ads/src/components/landing/scroll-settle.ts');
const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

/** A phone page 3000px tall with a 69px menu and sections settling at 0, 600 and 1350. The clock moves only by hand. */
function phonePage({ wide = false, reduced = false, menuOpen = false } = {}) {
  const listeners = {};
  let now = 0;
  let id = 0;
  const due = new Map();
  const later = (run, at) => { due.set(++id, { run, at }); return id; };
  const window = {
    scrollY: 0,
    innerHeight: 667,
    matchMedia: (query) => ({ matches: query.includes('reduce') ? reduced : !wide }),
    setTimeout: (run, ms) => later(run, now + ms),
    clearTimeout: (key) => due.delete(key),
    requestAnimationFrame: (run) => later(() => run(now), now + 16),
    cancelAnimationFrame: (key) => due.delete(key),
    addEventListener: (type, run) => { (listeners[type] ??= new Set()).add(run); },
    removeEventListener: (type, run) => listeners[type]?.delete(run),
    scrollTo: ({ top }) => scroll(top),
  };
  const fire = (type, event = {}) => [...(listeners[type] ?? [])].forEach((run) => run(event));
  const scroll = (y) => { window.scrollY = y; fire('scroll'); };
  const document = {
    documentElement: { scrollHeight: 3000 },
    querySelector: (selector) => (selector.includes('aria-expanded') ? (menuOpen ? {} : null) : { offsetHeight: 69 }),
  };
  const main = { querySelectorAll: () => [0, 600, 1350].map((start) => ({ getBoundingClientRect: () => ({ top: start + 69 - window.scrollY }) })) };
  const module = { exports: {} };
  new Function('module', 'exports', 'window', 'document', code)(module, module.exports, window, document);
  const off = module.exports.startScrollSettle(main);
  const pass = (ms) => {
    const until = now + ms;
    for (;;) {
      const next = [...due].filter(([, job]) => job.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      due.delete(next[0]);
      now = next[1].at;
      next[1].run();
    }
    now = until;
  };
  const swipe = (from, to) => {
    window.scrollY = from;
    fire('touchstart', { touches: [{}] });
    fire('touchmove', { touches: [{}] });
    if (to !== from) scroll(to);
    fire('touchend', { touches: [] });
  };
  return { window, listeners, fire, pass, swipe, off };
}

test('a swipe that stops just before a section glides the rest of the way', () => {
  const page = phonePage();
  page.swipe(300, 520);
  page.pass(100);
  assert.equal(page.window.scrollY, 520, 'waits until the page is still');
  page.pass(500);
  assert.ok(page.window.scrollY > 520 && page.window.scrollY < 600, 'is still gliding');
  page.pass(1000);
  assert.equal(page.window.scrollY, 600);
});

test('a swipe up settles upwards, and neither direction is ever pulled back', () => {
  const up = phonePage();
  up.swipe(900, 680);
  up.pass(2000);
  assert.equal(up.window.scrollY, 600);

  const pastGoingDown = phonePage();
  pastGoingDown.swipe(500, 640);
  pastGoingDown.pass(2000);
  assert.equal(pastGoingDown.window.scrollY, 640);

  const pastGoingUp = phonePage();
  pastGoingUp.swipe(700, 560);
  pastGoingUp.pass(2000);
  assert.equal(pastGoingUp.window.scrollY, 560);
});

test('the middle of a section and the end of the page stay where the visitor stopped', () => {
  for (const [from, to] of [[700, 1000], [2000, 2333]]) {
    const page = phonePage();
    page.swipe(from, to);
    page.pass(2000);
    assert.equal(page.window.scrollY, to);
  }
});

test('a touch, wheel or key stops the glide, and it does not start again', () => {
  for (const [type, event] of [['touchstart', { touches: [{}] }], ['wheel', {}], ['keydown', {}]]) {
    const page = phonePage();
    page.swipe(300, 520);
    page.pass(600);
    const stopped = page.window.scrollY;
    page.fire(type, event);
    if (type === 'touchstart') page.fire('touchend', { touches: [] });
    page.pass(3000);
    assert.equal(page.window.scrollY, stopped, type);
  }
});

test('nothing moves on wide screens, with reduced motion, with the menu open, or without a page swipe', () => {
  for (const options of [{ wide: true }, { reduced: true }, { menuOpen: true }]) {
    const page = phonePage(options);
    page.swipe(300, 520);
    page.pass(2000);
    assert.equal(page.window.scrollY, 520, JSON.stringify(options));
  }
  const popup = phonePage();
  popup.swipe(520, 520);
  popup.pass(2000);
  assert.equal(popup.window.scrollY, 520, 'a swipe inside the popup');

  const link = phonePage();
  link.window.scrollTo({ top: 520 });
  link.pass(2000);
  assert.equal(link.window.scrollY, 520, 'a link');
});

test('leaving the page turns everything off', () => {
  const page = phonePage();
  page.swipe(300, 520);
  page.off();
  page.pass(2000);
  assert.equal(page.window.scrollY, 520);
  assert.equal(Object.values(page.listeners).reduce((total, set) => total + set.size, 0), 0);
});
