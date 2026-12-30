// A page in jsdom for one test file: open a component, find controls by label, click and type.
const React = require('react');
const { JSDOM } = require('jsdom');
const { loadSource } = require('./ui-components.cjs');

exports.page = function page(url) {
  const dom = new JSDOM('<div id="root"></div>', { url, pretendToBeVisual: true }), { window } = dom;
  window.HTMLElement.prototype.scrollIntoView = () => {};
  const values = {
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    Event: window.Event, CustomEvent: window.CustomEvent, NodeFilter: window.NodeFilter, MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  // Node 20 has no navigator of its own, and React needs one while it loads.
  if (!('navigator' in global)) global.navigator = window.navigator;
  let root = require('react-dom/client').createRoot(window.document.getElementById('root'));
  const settle = () => React.act(async () => { await new Promise(done => setTimeout(done, 5)); });
  const text = item => item.textContent.trim();
  const view = {
    window, settle, text: () => window.document.body.textContent,
    async open(file, name, props, stubs, globals) {
      const Component = loadSource(file, stubs, globals)[name];
      await React.act(async () => root.render(React.createElement(React.Suspense, null, React.createElement(Component, props))));
      await settle();
    },
    async reopen() { await React.act(async () => root.unmount()); root = require('react-dom/client').createRoot(window.document.getElementById('root')); },
    named: name => [...window.document.querySelectorAll('input, select, textarea')]
      .find(item => [item.getAttribute('aria-label'), ...[...item.labels ?? []].map(text)].some(label => label?.startsWith(name))),
    button: name => [...window.document.querySelectorAll('button')].find(item => text(item) === name),
    link: name => [...window.document.querySelectorAll('a')].find(item => text(item).includes(name)),
    async click(element) { await React.act(async () => element.click()); await settle(); },
    async set(element, value) {
      await React.act(async () => {
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set.call(element, value);
        element.dispatchEvent(new window.Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      });
    },
    async close() {
      await React.act(async () => root.unmount());
      window.close();
      for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
    },
  };
  return view;
};
exports.source = loadSource;
exports.link = { __esModule: true, default: ({ children, ...rest }) => React.createElement('a', rest, children) };
