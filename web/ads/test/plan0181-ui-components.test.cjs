// Behavior of the shared form components. Rendered contrast, sizes and real keyboard use
// are checked in a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { JSDOM } = require('jsdom');

const h = React.createElement;
const ui = () => require('./fixtures/ui-components.cjs');
let dom, root, old;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test' });
  old = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  Object.assign(global, old);
});
const render = element => React.act(async () => root.render(element));
const $ = selector => document.querySelector(selector);
const described = element => (element.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean)
  .map(id => document.getElementById(id)?.textContent);

test('Field links an invalid control to its error, hint and label, and clears them when fixed', async () => {
  const { Field, Input } = ui();
  const view = error => h(Field, { label: 'Destination URL', hint: 'Use HTTPS.', error },
    h(Input, { name: 'url', 'aria-describedby': 'policy' }));
  await render(h('div', null, h('p', { id: 'policy' }, 'Policy'), view('Enter a full URL.')));
  const input = $('input');
  assert.equal($('label').htmlFor, input.id);
  assert.ok(input.id);
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  assert.deepEqual(described(input), ['Policy', 'Use HTTPS.', 'Enter a full URL.']);

  await render(h('div', null, h('p', { id: 'policy' }, 'Policy'), view(undefined)));
  assert.equal($('input'), input, 'the control keeps focus and value when the error clears');
  assert.equal(input.hasAttribute('aria-invalid'), false);
  assert.deepEqual(described(input), ['Policy', 'Use HTTPS.']);
});

test('Field keeps a control id, never adds native validation, and gives repeated fields unique ids', async () => {
  const { Field, Input, Select } = ui();
  await render(h('form', null,
    h(Field, { label: 'Budget', required: true }, h(Input, { id: 'budget' })),
    h(Field, { label: 'Name' }, h(Input, { required: true })),
    h(Field, { label: 'Period' }, h(Select, null, h('option', null, '7 days')))));
  const [budget, name] = document.querySelectorAll('input');
  assert.equal(budget.id, 'budget');
  assert.equal(budget.required, false, 'the required mark must not change form validation');
  assert.equal(budget.getAttribute('aria-required'), 'true');
  assert.equal(name.required, true);
  assert.equal(document.querySelectorAll('.cf-field-required').length, 2);
  const ids = [...document.querySelectorAll('input, select')].map(control => control.id);
  assert.equal(new Set(ids).size, 3);
});

test('Select submits native values, keeps a disabled option disabled, and forwards its ref', async () => {
  const { Select } = ui();
  const ref = React.createRef();
  let value;
  await render(h('form', null, h(Select, { ref, name: 'range', defaultValue: '7d', className: 'extra', onChange: event => { value = event.target.value; } },
    h('option', { value: '7d' }, 'Last 7 days'), h('option', { value: '30d' }, 'Last 30 days'), h('option', { value: 'all', disabled: true }, 'All'))));
  const select = $('select');
  assert.equal(ref.current, select);
  assert.equal(select.className, 'cf-input cf-select extra');
  assert.equal(new dom.window.FormData($('form')).get('range'), '7d');
  await React.act(async () => {
    select.value = '30d';
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  assert.equal(value, '30d');
  assert.equal(select.options[2].disabled, true);
});

test('Checkbox toggles from its label, submits natively, and ignores clicks while disabled', async () => {
  const { Checkbox } = ui();
  let changes = 0;
  const view = disabled => h('form', null, h(Checkbox, {
    name: 'terms', value: 'yes', label: 'I agree', hint: 'Required to publish.', error: 'Accept to continue.', disabled, onChange: () => { changes += 1; },
  }));
  await render(view(true));
  await React.act(async () => $('label').click());
  assert.equal(changes, 0);
  await render(view(false));
  await React.act(async () => $('label').click());
  assert.equal(changes, 1);
  assert.equal(new dom.window.FormData($('form')).get('terms'), 'yes');
  assert.equal($('input').getAttribute('aria-invalid'), 'true');
  assert.deepEqual(described($('input')), ['Required to publish.', 'Accept to continue.']);
});

test('Switch is announced as a switch and blocks a second change while saving', async () => {
  const { Switch } = ui();
  const changes = [];
  const view = loading => h(Switch, { label: 'Pause delivery', checked: false, loading, onChange: event => changes.push(event.target.checked) });
  await render(view(true));
  assert.equal($('input').getAttribute('role'), 'switch');
  assert.equal($('input').getAttribute('aria-busy'), 'true');
  await React.act(async () => $('label').click());
  assert.deepEqual(changes, []);
  await render(view(false));
  await React.act(async () => $('label').click());
  assert.deepEqual(changes, [true]);
  assert.equal($('input').checked, false, 'the saved value stays in charge until the parent updates it');
});

test('RadioGroup is one named group with a legend, linked error and exact values', async () => {
  const { RadioGroup } = ui();
  let value;
  const props = { legend: 'Schedule', name: 'schedule', value: 'always', error: 'Choose a schedule.', required: true,
    onValueChange: next => { value = next; },
    options: [{ value: 'always', label: 'Always on' }, { value: 'hours', label: 'Set hours', hint: 'Local time' }, { value: 'x', label: 'Unavailable', disabled: true }] };
  await render(h(RadioGroup, props));
  const group = $('fieldset');
  const radios = [...document.querySelectorAll('input[type="radio"]')];
  assert.equal(group.getAttribute('role'), 'radiogroup');
  const legend = document.getElementById(group.getAttribute('aria-labelledby'));
  assert.equal(legend.firstChild.textContent, 'Schedule');
  assert.equal(legend.querySelector('.cf-field-required').getAttribute('aria-hidden'), 'true');
  assert.equal(group.getAttribute('aria-invalid'), 'true');
  assert.deepEqual(described(group), ['Choose a schedule.']);
  assert.deepEqual(described(radios[1]), ['Local time']);
  assert.deepEqual([...new Set(radios.map(radio => radio.name))], ['schedule']);
  assert.deepEqual(radios.map(radio => radio.checked), [true, false, false]);
  await React.act(async () => radios[2].click());
  assert.equal(value, undefined);
  await React.act(async () => radios[1].click());
  assert.equal(value, 'hours');
  await render(h(RadioGroup, { ...props, disabled: true }));
  assert.equal($('fieldset').disabled, true);
});

test('a loading Button blocks a second submit, keeps its name, and leaves link buttons with one child', async () => {
  const { Button } = ui();
  let submits = 0;
  const form = loading => h('form', { onSubmit: event => { event.preventDefault(); submits += 1; } }, h(Button, { type: 'submit', loading }, 'Save'));
  await render(form(true));
  const button = $('button');
  await React.act(async () => button.click());
  assert.equal(submits, 0);
  assert.equal(button.disabled, true);
  assert.equal(button.getAttribute('aria-busy'), 'true');
  assert.equal(button.textContent, 'Save');
  assert.ok(button.classList.contains('cf-button--loading'));
  await render(form(false));
  assert.equal($('button').classList.contains('cf-button--loading'), false);
  await React.act(async () => $('button').click());
  assert.equal(submits, 1);
  await render(h(Button, { asChild: true, variant: 'outline' }, h('a', { href: '/x' }, 'Open')));
  assert.equal($('a').className, 'cf-button cf-button--outline cf-button--default');
});

test('new controls come from the shared index and add no package', () => {
  const ads = path.resolve(__dirname, '..');
  const index = fs.readFileSync(path.join(ads, 'src/components/ui/index.ts'), 'utf8');
  for (const name of ['field', 'select', 'checkbox', 'radio-group', 'switch']) {
    assert.ok(index.includes(`'./${name}'`), name);
    assert.doesNotMatch(fs.readFileSync(path.join(ads, 'src/components/ui', name + '.tsx'), 'utf8'), /@radix-ui/);
  }
});
