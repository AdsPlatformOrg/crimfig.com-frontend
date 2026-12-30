// Loads real source files for tests, following their imports. `stubs` replaces modules by import path.
const { existsSync, readFileSync } = require('node:fs');
const { dirname, join } = require('node:path');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

const src = join(__dirname, '../../src');

function loader(stubs = {}, globals = {}) {
  const cache = new Map();
  return function load(file) {
    if (cache.has(file)) return cache.get(file);
    const exports = {};
    cache.set(file, exports);
    const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
    });
    const requireSource = id => {
      const base = id.startsWith('@/') ? join(src, id.slice(2)) : id.startsWith('.') ? join(dirname(file), id) : null;
      const stub = Object.keys(stubs).find(name => id === name || id.endsWith('/' + name) || base === join(src, name));
      if (stub) return stubs[stub];
      if (id.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_, key) => key }) };
      if (id.endsWith('.json')) return require(base);
      const match = base && [base + '.tsx', base + '.ts', join(base, 'index.ts')].find(existsSync);
      return match ? load(match) : require(id);
    };
    const { window, document, crypto } = global;
    runInNewContext(outputText.replaceAll('import.meta.url', '""'), {
      exports, require: requireSource, window, document, crypto, process, navigator: window?.navigator, console,
      AbortController, URLSearchParams, FormData, URL, File, DOMException, Error, createImageBitmap: global.createImageBitmap,
      fetch: async () => ({ ok: false }), setTimeout, clearTimeout, setInterval, clearInterval, get localStorage() { return window?.localStorage; }, HTMLElement: window?.HTMLElement, Event: window?.Event, ...globals,
    });
    return exports;
  };
}

const load = loader();
module.exports = Object.assign({}, ...['button', 'input', 'textarea', 'field', 'select', 'checkbox', 'radio-group', 'switch']
  .map(name => load(join(src, 'components/ui', name + '.tsx'))));
module.exports.loadSource = (file, stubs, globals) => loader(stubs, globals)(join(src, file));
