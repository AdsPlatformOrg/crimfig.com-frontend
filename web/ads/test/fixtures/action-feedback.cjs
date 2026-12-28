const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

function loadComponent(name, dependencies) {
  const exports = {};
  const source = readFileSync(join(__dirname, '../../src/components/ui', name + '.tsx'), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  runInNewContext(outputText, { exports, require: id => dependencies[id] ?? require(id) });
  return exports;
}

const alert = loadComponent('alert', { '@/lib/utils': { cn: (...classes) => classes.filter(Boolean).join(' ') } });
module.exports = loadComponent('action-feedback', { './alert': alert });
