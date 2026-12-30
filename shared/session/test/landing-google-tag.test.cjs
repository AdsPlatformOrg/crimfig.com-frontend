const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const adsRoot = path.resolve(__dirname, '../../../web/ads');
const { JSDOM } = Module.createRequire(path.join(adsRoot, 'package.json'))('jsdom');

function open(url) {
  // Scripts run, but nothing is fetched from Google.
  const dom = new JSDOM('<!doctype html><html><head><title>x</title></head><body><a id="out" href="/dashboard"><b>Go</b></a><a id="hash" href="/#partners">Down</a><a id="tab" href="/docs" target="_blank">Docs</a></body></html>', { url, runScripts: 'dangerously' });
  const code = ts.transpileModule(fs.readFileSync(path.join(adsRoot, 'src/lib/google-tag.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const tag = dom.window.eval(`(function(){const exports={};${code};return exports;})()`);
  const googleScripts = () => [...dom.window.document.querySelectorAll('script[src*="googletagmanager"]')];
  return { dom, tag, googleScripts };
}

test('the Google tag stays off staging, local and lookalike addresses', () => {
  for (const url of ['https://staging-ads.crimfig.com/', 'http://localhost:3005/', 'https://auth.crimfig.com/', 'https://ads.crimfig.com.example.test/']) {
    const { dom, tag, googleScripts } = open(url);
    tag.loadGoogleTag();
    assert.equal(googleScripts().length, 0, url);
    assert.equal(dom.window.dataLayer, undefined, url);
    assert.equal(tag.googleTagLoaded(), false, url);
    dom.window.close();
  }
});

test('the live landing page gets one Google tag, first in the head, however often it is asked for', () => {
  const { dom, tag, googleScripts } = open('https://ads.crimfig.com/');
  tag.loadGoogleTag();
  tag.loadGoogleTag();
  assert.deepEqual(googleScripts().map((s) => s.src), ['https://www.googletagmanager.com/gtm.js?id=AW-972886982']);
  assert.equal(dom.window.document.head.firstElementChild, googleScripts()[0]);
  assert.equal(googleScripts()[0].async, true);
  assert.equal(dom.window.dataLayer.length, 1);
  assert.equal(dom.window.dataLayer[0][0], 'js');
  dom.window.close();
});

test('only plain links to another page are turned into full page loads, and only once the tag is present', () => {
  const { dom, tag } = open('https://ads.crimfig.com/');
  const { document, MouseEvent } = dom.window;
  const click = (selector, init = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    let taken;
    const last = (e) => { taken = e.defaultPrevented; e.preventDefault(); };
    document.addEventListener('click', last, { once: true });
    document.querySelector(selector).dispatchEvent(event);
    return taken;
  };
  const stop = tag.dropGoogleTagOnLeave();
  assert.equal(click('#out b'), false);
  tag.loadGoogleTag();
  assert.equal(click('#hash'), false);
  assert.equal(click('#tab'), false);
  assert.equal(click('#out', { ctrlKey: true }), false);
  assert.equal(click('#out b'), true);
  stop();
  assert.equal(click('#out b'), false);
  dom.window.close();
});

test('the landing page is the only file that loads the tag', () => {
  const users = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.tsx?$/.test(entry.name) && /loadGoogleTag\(|googletagmanager/.test(fs.readFileSync(file, 'utf8'))) users.push(path.relative(adsRoot, file).replaceAll('\\', '/'));
    }
  };
  walk(path.join(adsRoot, 'src'));
  assert.deepEqual(users.sort(), ['src/app/page.tsx', 'src/lib/google-tag.ts']);
});
