// The shared code boxes: typing, pasting, moving, sending once and starting again after a wrong code.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
// React checks for a page when it loads. Without one it uses old browser workarounds that fail on focus.
const blank = new JSDOM(''); Object.assign(global, { window: blank.window, document: blank.window.document }); if (!globalThis.navigator) global.navigator = blank.window.navigator; // Node 20 has none.
const React = require('react');
const { createRoot } = require('react-dom/client');
const { loadSource } = require('../../../web/ads/test/fixtures/load-source.cjs');

const h = React.createElement;

/** Uses the real browser field, so the cursor and the submit event behave as they do on a page. */
async function open(props, run, check) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://auth.example.test/', pretendToBeVisual: true }), sent = [];
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const { CodeInput } = loadSource('../../../shared/ui/code-input/CodeInput.tsx');
  function Form() {
    const [code, setCode] = React.useState(''), [busy, setBusy] = React.useState(false), [error, setError] = React.useState('');
    const submit = async event => {
      event.preventDefault(); sent.push(code); setBusy(true); setError('');
      try { await check?.(code); } catch (problem) { setError(problem.message); setCode(''); } finally { setBusy(false); }
    };
    return h('form', { onSubmit: submit }, error && h('p', { id: 'problem', role: 'alert' }, error), h('label', { htmlFor: 'code' }, 'Sign-in code'),
      h(CodeInput, { id: 'code', value: code, onChange: setCode, disabled: busy, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? 'problem' : undefined, ...props }), h('button', { type: 'submit' }, 'Continue'));
  }
  const root = createRoot(document.getElementById('root')), field = () => document.querySelector('input');
  const settle = () => React.act(async () => { for (let i = 0; i < 5; i++) await new Promise(done => setTimeout(done, 1)); });
  const page = {
    dom, sent, field, settle, value: () => field().value, boxes: () => [...document.querySelector('[aria-hidden]').children],
    current: () => page.boxes().flatMap((box, index) => box.hasAttribute('data-current') ? [index] : []),
    async focus() { await React.act(async () => field().focus()); await settle(); },
    /** What a keyboard does: the key replaces whatever is selected. */
    async type(text) { for (const key of text) { await React.act(async () => {
      const input = field(), at = input.selectionStart, next = input.value.slice(0, at) + key + input.value.slice(input.selectionEnd);
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(input, next); input.setSelectionRange(at + 1, at + 1);
      input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    }); await settle(); } },
    async key(key) { await React.act(async () => field().dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))); await settle(); },
    async paste(text) { await React.act(async () => { const event = new dom.window.Event('paste', { bubbles: true, cancelable: true }); event.clipboardData = { getData: () => text }; field().dispatchEvent(event); }); await settle(); },
    /** What a phone suggestion or password manager does: the whole value at once. */
    async suggest(text) { await React.act(async () => { Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(field(), text); field().dispatchEvent(new dom.window.Event('input', { bubbles: true })); }); await settle(); },
  };
  try { await React.act(async () => root.render(h(React.StrictMode, null, h(Form)))); await run(page); }
  finally { await React.act(async () => root.unmount()); Object.assign(global, prior); dom.window.close(); }
}

test('there is one box per digit, and one labelled field for screen readers and phones', async () => {
  await open({}, async page => {
    assert.equal(page.boxes().length, 6); assert.equal(document.querySelectorAll('input').length, 1); assert.equal(document.querySelector('label').control, page.field());
    assert.equal(page.field().autocomplete, 'one-time-code'); assert.equal(page.field().inputMode, 'numeric');
  });
  await open({ length: 4, autoSubmit: true }, async page => { assert.equal(page.boxes().length, 4); await page.focus(); await page.type('0123'); assert.deepEqual(page.sent, ['0123']); });
});

test('typing moves on, ignores letters and sends once after the last digit', async () => open({ autoSubmit: true }, async page => {
  await page.focus(); assert.deepEqual(page.current(), [0]);
  await page.type('01a'); assert.equal(page.value(), '01'); assert.deepEqual(page.current(), [2]); assert.deepEqual(page.boxes().map(box => box.textContent), ['0', '1', '', '', '', '']);
  await page.type('234'); assert.deepEqual(page.sent, []);
  await page.type('5'); assert.deepEqual(page.sent, ['012345']);
  await page.type('9'); assert.equal(page.value(), '012345'); assert.deepEqual(page.sent, ['012345'], 'an extra digit changes and sends nothing');
}));

test('without autoSubmit a full code waits for the button', async () => open({}, async page => {
  await page.focus(); await page.type('123456'); assert.deepEqual(page.sent, []);
  await page.paste('654321'); assert.equal(page.value(), '654321'); assert.deepEqual(page.sent, []);
  await React.act(async () => document.querySelector('button').click()); assert.deepEqual(page.sent, ['654321']);
}));

test('pasting or a phone suggestion fills every box and sends once', async () => {
  for (const text of ['012345', ' 012 345 ', '012-345', 'Your CrimFig code is 012345.']) for (const fill of ['paste', 'suggest'])
    await open({ autoSubmit: true }, async page => { await page.focus(); await page[fill](text); assert.equal(page.value(), '012345', text); assert.deepEqual(page.sent, ['012345'], `${fill} ${text}`); });
});

test('pasting something else never becomes a wrong code', async () => open({ autoSubmit: true }, async page => {
  await page.focus(); await page.type('12');
  for (const text of ['12345A78', 'ABCD1234', '1234567', 'hello', '']) { await page.paste(text); assert.equal(page.value(), '12', text); }
  await page.paste('34'); assert.equal(page.value(), '1234'); assert.deepEqual(page.current(), [4]); assert.deepEqual(page.sent, []);
}));

test('Backspace and the arrow keys move between boxes, and a filled box can be replaced', async () => open({}, async page => {
  await page.focus(); await page.type('1234');
  await page.key('Backspace'); assert.equal(page.value(), '123'); assert.deepEqual(page.current(), [3]);
  await page.key('ArrowLeft'); await page.key('ArrowLeft'); assert.deepEqual(page.current(), [1]);
  await page.type('9'); assert.equal(page.value(), '193'); assert.deepEqual(page.current(), [2]);
  await page.key('ArrowRight'); assert.deepEqual(page.current(), [3]); await page.key('ArrowRight'); assert.deepEqual(page.current(), [3], 'it never skips an empty box');
  await page.key('Home'); assert.deepEqual(page.current(), [0]); await page.key('End'); assert.deepEqual(page.current(), [3]);
  for (let i = 0; i < 5; i++) await page.key('Backspace'); assert.equal(page.value(), ''); assert.deepEqual(page.current(), [0]);
}));

test('a wrong code is explained, cleared and never sent again by itself', async () => {
  let refuse; const answers = [];
  await open({ autoSubmit: true }, async page => {
    await page.focus(); await page.paste('111111'); assert.deepEqual(page.sent, ['111111']); assert.equal(page.field().disabled, true, 'the boxes are off while the code is checked');
    await React.act(async () => refuse(Error('That code is wrong'))); await page.settle();
    assert.deepEqual(page.sent, ['111111']); assert.equal(page.value(), ''); assert.equal(document.activeElement, page.field()); assert.deepEqual(page.current(), [0]);
    assert.equal(page.field().getAttribute('aria-invalid'), 'true'); assert.equal(document.getElementById(page.field().getAttribute('aria-describedby')).textContent, 'That code is wrong');
    await page.type('222222'); assert.deepEqual(page.sent, ['111111', '222222'], 'the next try is sent once');
    await React.act(async () => refuse(Error('That code is wrong')));
  }, code => { answers.push(code); return new Promise((_, no) => { refuse = no; }); });
});
