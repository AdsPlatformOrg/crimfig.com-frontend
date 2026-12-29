// Behavior of the search field. Size, contrast and real keyboard use are checked in a browser.
const assert = require('node:assert/strict');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');
// React checks once, while loading, which browser events exist.
const first = new JSDOM('');
Object.assign(global, { window: first.window, document: first.window.document });
const { createRoot } = require('react-dom/client');

const h = React.createElement;
const people = [{ value: 'id-ada', label: 'Ada Obi', detail: 'ada@example.test' }, { value: 'id-ben', label: 'Ben Eze', detail: 'ben@example.test' }];
let dom, root, old, changes, calls, answer;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test' });
  old = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot(document.getElementById('root')); changes = []; calls = [];
  answer = async text => people.filter(p => !text || p.value === text || p.label.toLowerCase().includes(text.toLowerCase()));
});
afterEach(async () => { await React.act(async () => root.unmount()); dom.window.close(); Object.assign(global, old); });

const wait = ms => React.act(async () => new Promise(done => setTimeout(done, ms)));
const input = () => document.querySelector('[role="combobox"]');
const rows = () => [...document.querySelectorAll('[role="option"]')].map(o => o.querySelector('span').textContent);
const key = name => React.act(async () => input().dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })));
const type = text => React.act(async () => input()[Object.keys(input()).find(name => name.startsWith('__reactProps'))].onChange({ target: { value: text } }));
async function show(initial = '') {
  const { Field } = require('./fixtures/ui-components.cjs');
  const { SearchSelect } = require('./fixtures/ui-components.cjs').loadSource('components/ui/search-select.tsx');
  function Form() {
    const [value, setValue] = React.useState(initial);
    return h('form', null, h(Field, { label: 'Person' }, h(SearchSelect, { name: 'person', value,
      onValueChange: next => { changes.push(next); setValue(next); }, onSearch: (text, signal) => { calls.push({ text, signal }); return answer(text); } })));
  }
  await React.act(async () => root.render(h(Form))); await wait(5);
}
const sent = () => new dom.window.FormData(document.querySelector('form')).get('person');

test('typing searches once, and the keyboard chooses a person by name', async () => {
  await show();
  assert.equal(document.querySelector('label').htmlFor, input().id);
  await type('b'); await type('be'); await wait(300);
  assert.deepEqual(calls.map(c => c.text), ['be'], 'one search after typing stops');
  assert.deepEqual(rows(), ['Ben Eze']);
  assert.equal(document.getElementById(input().getAttribute('aria-activedescendant')).textContent, 'Ben Ezeben@example.test');
  assert.equal(input().validity.customError, true, 'typed text alone is not a choice');
  await key('Enter');
  assert.deepEqual([input().value, sent(), input().getAttribute('aria-expanded')], ['Ben Eze', 'id-ben', 'false']);
  assert.equal(input().validity.customError, false);
  await key('ArrowDown'); await wait(5); await key('ArrowUp'); await key('Escape');
  assert.equal(sent(), 'id-ben', 'closing the list changes nothing');
  await type('Ben Ez'); assert.equal(sent(), '', 'editing the name drops the old choice');
  await React.act(async () => document.querySelector('[aria-label="Clear"]').click());
  assert.deepEqual([input().value, input().validity.customError], ['', false]);
});

test('a value from a link shows the name, never the ID', async () => {
  await show('id-ada'); assert.equal(input().value, 'Ada Obi'); assert.equal(sent(), 'id-ada');
});
test('an unknown value says so and is kept', async () => {
  await show('id-gone'); assert.equal(input().value, 'Name not available'); assert.equal(sent(), 'id-gone'); assert.deepEqual(changes, []);
});

test('slow, empty and failed searches are clear, and an old answer never replaces a new one', async () => {
  const slow = []; answer = text => new Promise((resolve, reject) => slow.push({ text, resolve, reject }));
  await show(); await type('a'); await wait(300); assert.match(document.body.textContent, /Searching/);
  await type('ad'); await wait(300); assert.equal(calls[0].signal.aborted, true);
  await React.act(async () => slow[1].resolve([people[0]])); await React.act(async () => slow[0].resolve([people[1]]));
  assert.deepEqual(rows(), ['Ada Obi']);
  await type('zz'); await wait(300); await React.act(async () => slow[2].resolve([])); assert.match(document.body.textContent, /No matches/);
  await type('zzz'); await wait(300); await React.act(async () => slow[3].reject(Error('raw')));
  assert.match(document.body.textContent, /search did not work/); assert.doesNotMatch(document.body.textContent, /raw/);
  await React.act(async () => [...document.querySelectorAll('button')].find(b => b.textContent === 'Try again').click()); await wait(300);
  await React.act(async () => slow[4].resolve([people[1]])); assert.deepEqual(rows(), ['Ben Eze']);
});
