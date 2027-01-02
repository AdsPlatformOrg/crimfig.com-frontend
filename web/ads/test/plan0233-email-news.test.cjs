const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const React = require('react');
const { createRoot } = require('react-dom/client');
const ts = require('typescript');

const web = path.resolve(__dirname, '../..');
function compile(file, dependencies, globals = {}) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(web, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, URL, AbortSignal, ...globals, require: (name) => {
    if (name in dependencies) return dependencies[name];
    throw new Error(`Unexpected import ${name}`);
  } });
  return exports;
}
const react = { react: React, 'react/jsx-runtime': require('react/jsx-runtime') };
const plain = (tag) => ({ children, ...props }) => React.createElement(tag, props, children);

async function mount(element, check) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://auth.crimfig.com/signup' });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.getElementById('root');
  const root = createRoot(container);
  try {
    await React.act(async () => root.render(element(dom.window)));
    await check(container, dom.window);
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const key of ['window', 'document', 'IS_REACT_ACT_ENVIRONMENT']) delete global[key];
  }
}

const copyModule = compile('auth/src/lib/auth-copy.ts', new Proxy({}, { get: () => ({}), has: () => true }));

test('sign-up asks for news with nothing chosen, in three languages, and sends the answer', async () => {
  for (const [locale, yes, no] of [['en', 'Yes', 'No'], ['fr', 'Oui', 'Non'], ['es', 'Sí', 'No']]) {
    const copy = copyModule.getAuthEntryCopy(locale);
    assert.match(copy.news.question, /CRIMFIG/);
    assert.match(copy.news.note, /Mailchimp/);
    assert.deepEqual([copy.news.yes, copy.news.no], [yes, no]);
    assert.ok(copy.news.missing);
  }
  const source = fs.readFileSync(path.join(web, 'auth/src/components/AuthEntryForm.tsx'), 'utf8');
  assert.match(source, /useState<boolean\|null>\(null\)/);
  assert.match(source, /signup&&news===null\)errors\.news/);
  assert.match(source, /signup\?\{emailNews:news\}:\{\}/);
});

function setting(client) {
  return () => React.createElement(compile('ads/src/components/console/settings/EmailNewsSetting.tsx', {
    ...react, 'lucide-react': { Mail: plain('svg') }, '../../../lib/session': { dashboardSession: () => client },
    '@/components/ui/button': { Button: ({ variant, ...props }) => plain('button')(props) },
    '@/components/ui/switch': { Switch: ({ label, hint, error, loading, ...props }) => React.createElement('label', {},
      React.createElement('input', { type: 'checkbox', role: 'switch', disabled: loading, ...props }), label, React.createElement('p', {}, hint), error && React.createElement('p', { role: 'alert' }, error)) },
  }).EmailNewsSetting);
}
const click = (element) => React.act(async () => element.click());

test('the Settings switch shows the saved choice and moves only after it is saved', async () => {
  let fail = false; const sent = [];
  await mount(setting({
    getEmailNews: async () => ({ wants: false, emailConfirmed: false }),
    updateEmailNews: async (wants) => { sent.push(wants); if (fail) throw new Error('down'); return { wants, emailConfirmed: false }; },
  }), async (page) => {
    const box = () => page.querySelector('[role=switch]');
    assert.equal(box().checked, false);
    assert.doesNotMatch(page.textContent, /Starts after you confirm/);
    await click(box());
    assert.equal(box().checked, true);
    assert.match(page.textContent, /Starts after you confirm your email\./);
    fail = true; await click(box());
    assert.equal(box().checked, true);
    assert.match(page.querySelector('[role=alert]').textContent, /could not save/);
    assert.deepEqual(sent, [true, false]);
  });
});

test('when the choice cannot be read, no switch is shown and it can be tried again', async () => {
  let tries = 0;
  await mount(setting({ getEmailNews: async () => { tries += 1; if (tries === 1) throw new Error('down'); return { wants: true, emailConfirmed: true }; } }), async (page) => {
    assert.equal(page.querySelector('[role=switch]'), null);
    await click(page.querySelector('button'));
    assert.equal(page.querySelector('[role=switch]').checked, true);
  });
});

test('a failed Mailchimp removal has words for staff', () => {
  const source = fs.readFileSync(path.join(web, 'auth/src/lib/account-deletion.ts'), 'utf8');
  for (const word of ['newsletter:', 'MAILCHIMP_NOT_CONFIRMED:', 'MAILCHIMP_NOT_SET:']) assert.ok(source.includes(word));
});
